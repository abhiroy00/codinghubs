import { defineConfig } from '@playwright/test'

// Deliberately local: test forms must never submit to the production website.
export default defineConfig({
  testDir: './e2e',
  testMatch: [
    'website-audit.spec.ts', 'home.spec.ts', 'header.spec.ts', 'account-menu.spec.ts',
    'enrollment.spec.ts', 'google-login.spec.ts', 'course-showcase.spec.ts', 'course-brochure.spec.ts',
    'campus-team-banners.spec.ts', 'student-placements.spec.ts', 'home-projects.spec.ts',
    'home-reference.spec.ts', 'notes.spec.ts', 'redesign.spec.ts', 'performance.spec.ts', 'student-payments.spec.ts', 'inner-pages.spec.ts',
  ],
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: '../artifacts/website-audit/browser-report', open: 'never' }]],
  outputDir: '../artifacts/website-audit/browser-results',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    channel: process.env.CI ? undefined : 'chrome',
    headless: true,
    viewport: { width: 1440, height: 1000 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node scripts/serve-audit-build.mjs',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
  },
})
