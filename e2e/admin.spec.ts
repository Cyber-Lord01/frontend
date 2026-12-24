import { test, expect, Page } from '@playwright/test';

const ADMIN_BASE = process.env.E2E_ADMIN_URL || 'http://127.0.0.1:4174';

/**
 * MOCKED FRONTEND E2E SUITE — Admin Console Journeys (against real Vite `admin/dist`)
 * All `/api/admin/**` calls are intercepted locally with isolated test fixtures.
 */
async function installAdminApiMocks(page: Page) {
  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/api/admin/auth/login') && method === 'POST') {
      return route.fulfill({
        json: {
          token: 'mock-admin-jwt',
          user: { id: 'adm-1', role: 'admin', name: 'Test Admin', email: 'admin@test.local' },
        },
      });
    }
    if (url.includes('/api/admin/auth/me')) {
      return route.fulfill({
        json: { user: { id: 'adm-1', role: 'admin', name: 'Test Admin', email: 'admin@test.local' } },
      });
    }
    if (url.includes('/api/admin/overview')) {
      return route.fulfill({
        json: {
          kpis: {
            total_users: 120,
            total_clients: 95,
            total_businesses: 25,
            total_staff: 40,
            total_bookings: 310,
            completed_bookings: 240,
            gmv: 4500000,
            commission_earned: 450000,
          },
          daily_series: [],
        },
      });
    }
    if (url.includes('/api/admin/users')) {
      return route.fulfill({
        json: {
          users: [
            { id: 'u-1', name: 'Ada Test', email: 'ada@test.local', role: 'client', verified: 1, created_at: '2026-12-20' },
          ],
          total: 1,
        },
      });
    }
    if (url.includes('/api/admin/directory')) {
      return route.fulfill({
        json: {
          salons: [
            { id: 'biz-1', name: 'Glow Studio Lagos', city: 'Lagos', status: 'active', services_count: 5 },
          ],
          total: 1,
        },
      });
    }
    if (url.includes('/api/admin/moderation')) {
      return route.fulfill({
        json: { reports: [], reviews: [], portfolio: [], media: [], ai_agent_enabled: true },
      });
    }
    return route.fulfill({ json: {} });
  });
}

test.describe('Admin Console E2E Journeys (Mocked API)', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('Admin login screen authenticates and loads Overview, Users, Salons, and Moderation', async ({ page }) => {
    await installAdminApiMocks(page);
    await page.goto(ADMIN_BASE, { waitUntil: 'domcontentloaded' });

    // Fill login form
    const emailInput = page.locator('input[type="email"], input[placeholder*="email" i]').first();
    const passInput = page.locator('input[type="password"]').first();
    await expect(emailInput).toBeVisible();
    await emailInput.fill('admin@test.local');
    await passInput.fill('AdminPass123!');
    await page.locator('button[type="submit"]').click();

    // Dashboard shell appears
    await expect(page.locator('body')).toContainText(/Overview|Users|Salons|Moderation/i);

    // Navigate hash routes cleanly
    for (const hash of ['#/users', '#/salons', '#/moderation']) {
      await page.goto(`${ADMIN_BASE}/${hash}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#root')).toBeVisible();
    }
  });
});
