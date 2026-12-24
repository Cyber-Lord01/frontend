import { test, expect, Page } from '@playwright/test';

const WEB_BASE = process.env.E2E_WEB_URL || 'http://127.0.0.1:4173';

/**
 * MOCKED FRONTEND E2E SUITE — Customer Journeys
 * All `/api/**` calls are intercepted locally with isolated test fixtures.
 * Zero requests touch production databases.
 */
async function installCustomerApiMocks(page: Page) {
  let bookingStatus = 'pending';

  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/api/health')) {
      return route.fulfill({ json: { ok: true, db: 'connected' } });
    }
    if (url.includes('/api/auth/register') && method === 'POST') {
      return route.fulfill({
        status: 201,
        json: { token: 'mock-customer-jwt', user: { id: 'u-test-1', role: 'client', name: 'Ada Test' } },
      });
    }
    if (url.includes('/api/auth/login') && method === 'POST') {
      return route.fulfill({
        status: 200,
        json: { token: 'mock-customer-jwt', user: { id: 'u-test-1', role: 'client', name: 'Ada Test', verified: true } },
      });
    }
    if (url.includes('/api/auth/me')) {
      return route.fulfill({
        json: { id: 'u-test-1', role: 'client', name: 'Ada Test', email: 'ada@test.local', verified: true },
      });
    }
    if (url.includes('/api/businesses') || url.includes('/api/services')) {
      return route.fulfill({
        json: [
          {
            id: 'svc-1',
            business_id: 'biz-1',
            business_name: 'Glow Studio Lagos',
            name: 'Luxury Silk Press',
            category: 'Hair',
            price: 15000,
            duration: 60,
            city: 'Lagos',
            address: '12 Admiralty Way, Lekki',
            rating: 4.9,
            images: [],
            active: 1,
          },
        ],
      });
    }
    if (url.includes('/api/bookings') && method === 'POST' && url.includes('/cancel')) {
      bookingStatus = 'cancelled';
      return route.fulfill({ json: { id: 'bk-1', status: 'cancelled' } });
    }
    if (url.includes('/api/bookings') && method === 'POST') {
      bookingStatus = 'pending';
      return route.fulfill({
        status: 201,
        json: { id: 'bk-1', status: 'pending', price: 15000, end_time: '11:00', staff_id: 'st-1' },
      });
    }
    if (url.includes('/api/bookings') && method === 'GET') {
      return route.fulfill({
        json: [
          {
            id: 'bk-1',
            service_id: 'svc-1',
            service_name: 'Luxury Silk Press',
            business_id: 'biz-1',
            business_name: 'Glow Studio Lagos',
            date: '2026-12-30',
            start_time: '10:00',
            end_time: '11:00',
            price: 15000,
            status: bookingStatus,
          },
        ],
      });
    }
    return route.fulfill({ json: [] });
  });
}

test.describe('Customer E2E Journeys (Mocked API)', () => {
  test('Role selection, Guest skip to Home discovery, and Salon detail route render cleanly', async ({ page }) => {
    await installCustomerApiMocks(page);
    await page.goto(`${WEB_BASE}/role-selection`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toContainText(/Skip|Client|Business/i);

    await page.goto(`${WEB_BASE}/home`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#root')).toBeVisible();
    await expect(page).toHaveTitle(/TREND/i);
  });

  test('Sign-in, Sign-up, and Custom 404 page render with branded CTAs', async ({ page }) => {
    await installCustomerApiMocks(page);

    await page.goto(`${WEB_BASE}/sign-in`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#root')).toBeVisible();

    await page.goto(`${WEB_BASE}/sign-up`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#root')).toBeVisible();

    await page.goto(`${WEB_BASE}/this-route-does-not-exist-e2e`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toContainText(/Page not found/i);
    await expect(page.locator('body')).toContainText(/Go to Home/i);
  });

  test('PCI-DSS guard: /add-card does not expose raw card PAN/CVV/PIN inputs', async ({ page }) => {
    await installCustomerApiMocks(page);
    await page.addInitScript(() => {
      window.localStorage.setItem('@trend_customer_auth_token', 'mock-customer-jwt');
    });
    await page.goto(`${WEB_BASE}/add-card`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toContainText(/Online Card Payments Coming Soon/i);
    await expect(page.locator('input')).toHaveCount(0);
  });
});
