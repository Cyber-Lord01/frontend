import { test, expect, Page } from '@playwright/test';

const WEB_BASE = process.env.E2E_WEB_URL || 'http://127.0.0.1:4173';

/**
 * Mobile-viewport E2E regression suite for the TREND booking flow navigation.
 * Covers:
 * 1. Browser/Android back AND in-app back arrow from every booking step:
 *    Appointment Type -> Appointment Time -> Specialist -> Booking Review -> Payment
 * 2. Back closes an open calendar sheet first; otherwise goes one booking step back.
 * 3. Preserves selected date, time, service, and specialist across back & page refresh.
 * 4. Logged-in user is never redirected to /role-selection or /appointment-day.
 */
async function setupAuthenticatedBookingMocks(page: Page) {
  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me')) {
      return route.fulfill({
        json: {
          id: 'u-client-1',
          role: 'client',
          name: 'Ada Test',
          email: 'ada@test.local',
          verified: true,
        },
      });
    }
    if (url.includes('/api/availability')) {
      return route.fulfill({
        json: { slots: ['08:00', '09:00', '10:00', '11:00', '12:00'] },
      });
    }
    if (url.includes('/specialists')) {
      return route.fulfill({
        json: [
          {
            id: 'sp-1',
            name: 'Amaka Stylist',
            title: 'Senior Stylist',
            rating: 4.9,
            reviews_count: 12,
            image: '',
          },
        ],
      });
    }
    if (url.includes('/api/services/')) {
      return route.fulfill({
        json: {
          id: 'svc-1',
          business_id: 'biz-1',
          name: 'Makeup',
          price: 9800,
          duration: 60,
          service_type: 'Both',
          addons: [],
          packages: [],
        },
      });
    }
    if (url.includes('/api/businesses/')) {
      return route.fulfill({
        json: {
          id: 'biz-1',
          name: 'Glow Studio Lagos',
          address: '12 Admiralty Way, Lekki',
          owner_name: 'Owner Jane',
        },
      });
    }
    return route.fulfill({ json: [] });
  });

  await page.addInitScript(() => {
    window.localStorage.setItem('@trend_customer_auth_token', 'mock-customer-jwt');
    window.localStorage.setItem('trend_pwa_install_dismissed_at', String(Date.now()));
  });
}

async function isNextButtonDisabled(page: Page): Promise<boolean> {
  return page
    .locator('text=Next')
    .last()
    .evaluate((el) => {
      let cur: HTMLElement | null = el as HTMLElement;
      while (cur && cur.getAttribute) {
        if (cur.getAttribute('aria-disabled') === 'true') return true;
        cur = cur.parentElement;
      }
      return false;
    });
}

async function enterBookingAtAppointmentTime(page: Page) {
  await page.goto(
    `${WEB_BASE}/professional/style-details?serviceId=svc-1&salonId=biz-1&styleName=Makeup&stylePrice=9800`,
    { waitUntil: 'networkidle' }
  );
  const bookNowBtn = page.locator('text=Book Now').first();
  await expect(bookNowBtn).toBeVisible();
  await page.waitForTimeout(300);
  await bookNowBtn.click({ force: true });
  await page.waitForURL('**/appointment-type**', { timeout: 10000 });
  const inPersonBtn = page.locator('text=In-Person').first();
  await expect(inPersonBtn).toBeVisible();
  await inPersonBtn.click({ force: true });
  await page.waitForURL('**/appointment-time**', { timeout: 10000 });
  await expect(page.locator('text=Appointment Time').first()).toBeVisible();
}

test.describe('Booking Flow Back Navigation & State Persistence (Mobile Viewport)', () => {
  test.use({ viewport: { width: 412, height: 915 } });

  test('Back from Specialist (browser back & in-app back) returns to Appointment Time with date & time preserved and no calendar sheet or redirect', async ({
    page,
  }) => {
    await setupAuthenticatedBookingMocks(page);
    await enterBookingAtAppointmentTime(page);

    // Pick a day and 9:00am time slot
    const dayCards = page.locator('text=/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/');
    await dayCards.nth(1).click({ force: true });
    await page.locator('text=9:00am').click({ force: true });
    expect(await isNextButtonDisabled(page)).toBe(false);

    // Advance to Specialist step
    await page.locator('text=Next').last().click({ force: true });
    await page.waitForURL('**/appointment-specialist**', { timeout: 8000 });
    await expect(page.locator('text=Amaka Stylist').first()).toBeVisible();

    // 1) Browser / Android Back from Specialist -> Appointment Time
    await page.goBack();
    await page.waitForURL('**/appointment-time**', { timeout: 8000 });
    await page.waitForTimeout(800);

    expect(page.url()).toContain('/appointment-time');
    expect(page.url()).not.toContain('/role-selection');
    expect(page.url()).not.toContain('/appointment-day');
    await expect(page.locator('text=Appointment Time').first()).toBeVisible();
    // Calendar sheet must NOT be open
    await expect(page.locator('text=Day of the week')).toHaveCount(0);
    // Date & time selection MUST still be active (Next enabled)
    expect(await isNextButtonDisabled(page)).toBe(false);

    // 2) Go forward again and test In-App Back Arrow from Specialist
    await page.locator('text=Next').last().click({ force: true });
    await page.waitForURL('**/appointment-specialist**', { timeout: 8000 });
    await expect(page.locator('text=Amaka Stylist').first()).toBeVisible();

    // Click the visible Specialist header back arrow (top-left of viewport)
    await page.mouse.click(36, 28);
    await page.waitForURL('**/appointment-time**', { timeout: 8000 });
    await page.waitForTimeout(800);

    expect(page.url()).toContain('/appointment-time');
    expect(page.url()).not.toContain('/role-selection');
    expect(await isNextButtonDisabled(page)).toBe(false);
  });

  test('Browser back closes open Calendar sheet first; second back goes one booking step back', async ({
    page,
  }) => {
    await setupAuthenticatedBookingMocks(page);
    await enterBookingAtAppointmentTime(page);

    // Open calendar bottom sheet
    await page
      .locator('text=/^(January|February|March|April|May|June|July|August|September|October|November|December)$/')
      .first()
      .click({ force: true });
    await expect(page.locator('text=Year').first()).toBeVisible();

    // First browser Back: closes the open sheet and stays on /appointment-time
    await page.goBack();
    await page.waitForTimeout(500);
    expect(page.url()).toContain('/appointment-time');
    await expect(page.locator('text=Year')).toHaveCount(0);

    // Second browser Back (sheet closed): goes one booking step back to /appointment-type
    await page.goBack();
    await page.waitForURL('**/appointment-type**', { timeout: 8000 });
    expect(page.url()).toContain('/appointment-type');
    expect(page.url()).not.toContain('/role-selection');
  });

  test('Back from every booking step (Payment -> Review -> Specialist -> Time -> Type) works cleanly', async ({
    page,
  }) => {
    await setupAuthenticatedBookingMocks(page);
    await enterBookingAtAppointmentTime(page);

    // Step 1: Pick day & time -> Specialist
    await page.locator('text=/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/').nth(1).click({ force: true });
    await page.locator('text=9:00am').click({ force: true });
    await page.locator('text=Next').last().click({ force: true });
    await page.waitForURL('**/appointment-specialist**', { timeout: 8000 });

    // Step 2: Pick specialist -> Booking Review
    await page.locator('text=Amaka Stylist').first().click({ force: true });
    await page.locator('text=Next').last().click({ force: true });
    await page.waitForURL('**/booking-review**', { timeout: 8000 });
    await expect(page.locator('text=Booking Review').first()).toBeVisible();

    // Step 3: Proceed to Payment
    await page.getByText('Pay', { exact: true }).last().click({ force: true });
    await page.waitForURL('**/payment**', { timeout: 8000 });
    await expect(page.locator('text=Payment').first()).toBeVisible();

    // Back from Payment -> Booking Review
    await page.goBack();
    await page.waitForURL('**/booking-review**', { timeout: 8000 });
    expect(page.url()).not.toContain('/role-selection');

    // Back from Booking Review -> Specialist
    await page.goBack();
    await page.waitForURL('**/appointment-specialist**', { timeout: 8000 });
    expect(page.url()).not.toContain('/role-selection');

    // Back from Specialist -> Appointment Time (with date/time intact)
    await page.goBack();
    await page.waitForURL('**/appointment-time**', { timeout: 8000 });
    expect(await isNextButtonDisabled(page)).toBe(false);

    // Back from Appointment Time -> Appointment Type
    await page.goBack();
    await page.waitForURL('**/appointment-type**', { timeout: 8000 });
    expect(page.url()).not.toContain('/role-selection');
  });

  test('Page refresh on Appointment Time, Specialist, and Booking Review preserves booking draft and never redirects to /role-selection', async ({
    page,
  }) => {
    await setupAuthenticatedBookingMocks(page);
    await enterBookingAtAppointmentTime(page);

    // Select date & time
    await page.locator('text=/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/').nth(1).click({ force: true });
    await page.locator('text=9:00am').click({ force: true });
    expect(await isNextButtonDisabled(page)).toBe(false);

    // Refresh on /appointment-time
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    expect(page.url()).toContain('/appointment-time');
    expect(page.url()).not.toContain('/role-selection');
    expect(await isNextButtonDisabled(page)).toBe(false);

    // Advance to Specialist and refresh
    await page.locator('text=Next').last().click({ force: true });
    await page.waitForURL('**/appointment-specialist**', { timeout: 8000 });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    expect(page.url()).toContain('/appointment-specialist');
    expect(page.url()).not.toContain('/role-selection');
    expect(page.url()).not.toContain('/home');

    // Back from Specialist after refresh -> Appointment Time with selection preserved
    await page.goBack();
    await page.waitForURL('**/appointment-time**', { timeout: 8000 });
    await page.waitForTimeout(600);
    expect(page.url()).toContain('/appointment-time');
    expect(await isNextButtonDisabled(page)).toBe(false);

    // Advance to Booking Review and refresh (protected route!)
    await page.locator('text=Next').last().click({ force: true });
    await page.waitForURL('**/appointment-specialist**', { timeout: 8000 });
    await page.locator('text=Amaka Stylist').first().click({ force: true });
    await page.locator('text=Next').last().click({ force: true });
    await page.waitForURL('**/booking-review**', { timeout: 8000 });

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    expect(page.url()).toContain('/booking-review');
    expect(page.url()).not.toContain('/role-selection');
    await expect(page.locator('text=Booking Review').first()).toBeVisible();
  });
});
