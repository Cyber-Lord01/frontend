import { test, expect, Page } from '@playwright/test';

const WEB_BASE = process.env.E2E_WEB_URL || 'http://127.0.0.1:4173';

/**
 * MOCKED FRONTEND E2E SUITE — Provider / Business Owner Journeys
 * All `/api/**` calls are intercepted locally with isolated test fixtures.
 */
async function installProviderApiMocks(page: Page) {
  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/api/auth/login') && method === 'POST') {
      return route.fulfill({
        json: { token: 'mock-biz-jwt', user: { id: 'biz-u-1', role: 'business', name: 'Glow Owner' } },
      });
    }
    if (url.includes('/api/business/me')) {
      return route.fulfill({
        json: { id: 'biz-1', name: 'Glow Studio Lagos', city: 'Lagos', address: '12 Admiralty Way', is_open: true },
      });
    }
    if (url.includes('/api/business/services')) {
      return route.fulfill({
        json: [{ id: 'svc-1', name: 'Luxury Silk Press', price: 15000, duration: 60, active: 1, images: [] }],
      });
    }
    if (url.includes('/api/bookings')) {
      return route.fulfill({
        json: [
          {
            id: 'bk-1',
            service_name: 'Luxury Silk Press',
            client_name: 'Ada Test',
            date: '2026-12-30',
            start_time: '10:00',
            end_time: '11:00',
            price: 15000,
            status: 'pending',
          },
        ],
      });
    }
    if (url.includes('/api/uploads') && method === 'POST') {
      return route.fulfill({
        status: 201,
        json: { url: 'https://res.cloudinary.com/demo/image/upload/v1/trend/profile.jpg', public_id: 'trend/profile' },
      });
    }
    return route.fulfill({ json: [] });
  });
}

test.describe('Provider E2E Journeys (Mocked API)', () => {
  test('Trend Business onboarding exposes Guest preview, Sign in, and Create business account', async ({ page }) => {
    await installProviderApiMocks(page);
    await page.goto(`${WEB_BASE}/partner`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toContainText(/Trend Business/i);
    await expect(page.locator('body')).toContainText(/Guest/i);
    await expect(page.locator('body')).toContainText(/Sign in/i);
    await expect(page.locator('body')).toContainText(/Create business account/i);
  });

  test('Provider login, dashboard, services, and appointments routes load without crash', async ({ page }) => {
    await installProviderApiMocks(page);
    await page.addInitScript(() => {
      window.localStorage.setItem('@trend_provider_auth_token', 'mock-biz-jwt');
    });

    for (const routePath of ['/partner/dashboard', '/partner/services', '/partner/appointments', '/partner/profile']) {
      await page.goto(`${WEB_BASE}${routePath}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#root')).toBeVisible();
    }
  });
});
