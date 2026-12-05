import { defineConfig, devices } from '@playwright/test'

const chrome = { browserName: 'chromium' as const, channel: process.env.CI ? undefined : 'chrome' }
export default defineConfig({
  testDir: './e2e',
  testMatch: 'responsive-audit.spec.ts',
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: 'list',
  outputDir: '../artifacts/website-audit/device-results',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop-chrome', use: { ...chrome, viewport: { width: 1440, height: 1000 } } },
    { name: 'tablet-chrome', use: { ...devices['iPad Mini'], ...chrome } },
    { name: 'android-chrome', use: { ...devices['Pixel 7'], ...chrome } },
    { name: 'iphone-webkit', use: { ...devices['iPhone 13'], browserName: 'webkit' } },
  ],
  webServer: {
    command: 'node scripts/serve-audit-build.mjs',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
  },
})
