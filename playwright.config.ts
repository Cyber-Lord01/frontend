import { defineConfig } from '@playwright/test';

/**
 * TREND Frontend E2E Test Configuration (Mocked Local Environment)
 *
 * IMPORTANT:
 * - These tests run strictly against local static builds (Customer/Provider web export + Admin Vite dist)
 *   with network-level mocked API fixtures (page.route on /api/* endpoints).
 * - They NEVER mutate live production data (https://trend.org.ng or https://backend.trend-api.workers.dev).
 * - Once a dedicated staging backend is provisioned, add a separate playwright.staging.config.ts
 *   for real backend integration E2E runs.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    headless: true,
    viewport: { width: 412, height: 915 },
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || '/usr/bin/google-chrome',
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    },
  },
});
