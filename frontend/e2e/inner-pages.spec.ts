import { expect, test } from '@playwright/test'

const gradient = 'linear-gradient(135deg, rgb(248, 250, 252), rgb(238, 244, 255))'
// Notes has its own roadmap and reader layout (covered by notes.spec.ts) rather than the shared banner.
const routes = ['/courses/', '/book-a-tutor/', '/latest-jobs/', '/ai-tools', '/blog', '/case-studies', '/brochures/', '/interview/', '/learn/', '/locations/']

for (const width of [320, 768, 1440]) {
  test(`public inner-page banners share the Courses theme at ${width}px`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width, height: 950 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(() => localStorage.setItem('ch_registered', '1'))
    for (const route of routes) {
      await page.goto(route)
      const heading = page.locator('main h1').first()
      await expect(heading, route).toBeVisible()
      await expect(heading).toHaveCSS('font-size', '31.068px')
      await expect(heading).toHaveCSS('font-weight', '700')
      await expect(heading).toHaveCSS('font-family', /Poppins/)
      await expect(heading).toHaveCSS('color', 'rgb(11, 31, 58)')
      const hero = page.locator('main .hv-host, main .hub-head, main .bl-head').first()
      await expect(hero, route).toHaveCSS('background-image', gradient)
      for (const accent of await heading.locator('span, em').all()) {
        await expect(accent).toHaveCSS('font-style', 'normal')
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route).toBe(true)
    }
  })
}

for (const route of ['/courses/', '/internship/', '/book-a-tutor/', '/latest-jobs/']) {
  test(`decorative robot has no pause controls: ${route}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(route)
    await expect(page.getByRole('button', { name: /\b(?:pause|resume)\b/i })).toHaveCount(0)
    await expect(page.locator('main .robot-frame img, main .hv-host').first()).toBeVisible()
  })
}
