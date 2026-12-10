import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/leads/campaigns/active/**', route => route.fulfill({ json: { campaign: null } }))
})

test('placement section presents the recruitment steps, animated certificates and career support', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Your free pass to a 2-hour live class')).toHaveCount(0)

  const section = page.locator('#career-support')
  await section.scrollIntoViewIfNeeded()
  await expect(section.getByRole('heading', { name: 'Recruitment Process' })).toBeVisible()
  await expect(section.locator('.placement-steps > ol > li')).toHaveCount(3)
  await expect(section.locator('.placement-support > ul > li')).toHaveCount(6)
  const images = section.locator('.placement-stage img')
  await expect(images).toHaveCount(4)

  for (let index = 1; index <= 4; index++) {
    const response = await page.request.get(`/assets/placement-certificates/placement-${index}.jpeg`)
    expect(response.ok()).toBe(true)
    expect(response.headers()['content-type']).toMatch(/^image\//)
  }

  const thirdDot = section.getByRole('button', { name: 'Show placement certificate 3' })
  await thirdDot.click()
  await expect(thirdDot).toHaveAttribute('aria-pressed', 'true')
  await expect(section.locator('.placement-story-active img')).toHaveAttribute('src', '/assets/placement-certificates/placement-3.jpeg')

  const activeBefore = await section.locator('.placement-story-active img').getAttribute('src')
  await expect.poll(async () => section.locator('.placement-story-active img').getAttribute('src'), { timeout: 5000 }).not.toBe(activeBefore)
})

test('reduced motion stops automatic certificate changes while dots stay usable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const section = page.locator('#career-support')
  await section.scrollIntoViewIfNeeded()
  const activeBefore = await section.locator('.placement-story-active img').getAttribute('src')
  await expect(section.locator('.placement-story').first()).toHaveCSS('transition-duration', '0s')
  await page.waitForTimeout(3200)
  await expect(section.locator('.placement-story-active img')).toHaveAttribute('src', activeBefore!)
  const secondDot = section.getByRole('button', { name: 'Show placement certificate 2' })
  await secondDot.click()
  await expect(secondDot).toHaveAttribute('aria-pressed', 'true')
})

for (const width of [320, 768, 1024, 1440]) {
  test(`placement content stays clear at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const section = page.locator('#career-support')
    await section.scrollIntoViewIfNeeded()
    await expect(section.getByRole('heading', { name: 'Recruitment Process' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)

    const steps = (await section.locator('.placement-steps').boundingBox())!
    const showcase = (await section.locator('.placement-showcase').boundingBox())!
    const support = (await section.locator('.placement-support').boundingBox())!
    if (width <= 700) {
      expect(steps.y).toBeLessThan(showcase.y)
      expect(showcase.y).toBeLessThan(support.y)
    } else if (width <= 1100) {
      expect(steps.y).toBeLessThan(showcase.y)
      expect(support.y).toBeLessThan(showcase.y)
    } else {
      expect(steps.x + steps.width).toBeLessThanOrEqual(showcase.x + 20)
      expect(showcase.x + showcase.width).toBeLessThanOrEqual(support.x + 20)
    }

    await page.screenshot({ path: `../artifacts/student-placements/placements-${width}.png` })
  })
}
