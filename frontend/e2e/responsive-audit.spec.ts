import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page, baseURL }) => {
  expect(['localhost', '127.0.0.1', '::1']).toContain(new URL(baseURL!).hostname)
  await page.route(/^https?:\/\//, route => ['localhost', '127.0.0.1', '::1'].includes(new URL(route.request().url()).hostname) ? route.continue() : route.abort())
  await page.addInitScript(() => localStorage.setItem('ch_registered', '1'))
})

for (const path of ['/', '/courses/', '/courses/generative-ai/', '/interview/', '/locations/ai-course-in-pitampura-delhi/', '/notes/python/', '/newsletter/']) {
  test(`public page fits device and renders without application errors: ${path}`, async ({ page }, testInfo) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => {
      if (message.type() !== 'error') return
      const text = message.text()
      // Reproduced in a blank <video controls> with the app removed: this macOS
      // WebKit runtime cannot load its native placard icons. Keep app errors fatal.
      const nativeVideoIcon = testInfo.project.name === 'iphone-webkit' && /^Button failed to load, iconName = (invalid|pip|airplay)-placard, layoutTraits = \[MacOSLayoutTraits Inline\], src = blob:http:\/\/127\.0\.0\.1:4173\//.test(text)
      if (!nativeVideoIcon && !text.includes('Failed to load resource: net::ERR_FAILED')) errors.push(text)
    })
    await page.goto(path)
    await expect(page.locator('main h1')).toHaveCount(1)
    await expect(page.locator('main h1')).toBeVisible()
    await expect(page.locator('.site-header')).toBeVisible()
    // Prerendered text alone can pass even when the application script never boots.
    const header = page.locator('.site-header')
    const mobile = header.getByRole('button', { name: 'Open menu', exact: true })
    if (await mobile.isVisible()) await mobile.click()
    const courses = header.getByRole('button', { name: 'Courses', exact: true })
    await courses.click()
    await expect(courses).toHaveAttribute('aria-expanded', 'true')
    await expect(header.getByRole('link', { name: 'All Courses', exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(courses).toHaveAttribute('aria-expanded', 'false')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    expect(errors).toEqual([])
  })
}
