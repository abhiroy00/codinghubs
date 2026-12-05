import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

test.beforeEach(async ({ page, baseURL }) => {
  expect(['localhost', '127.0.0.1', '::1']).toContain(new URL(baseURL!).hostname)
  await page.route(/^https?:\/\//, route => {
    if (['localhost', '127.0.0.1', '::1'].includes(new URL(route.request().url()).hostname)) return route.continue()
    return route.abort()
  })
})

test('BUG-001: named footer courses reach the existing course details', async ({ page }) => {
  await page.goto('/')
  const footer = page.getByRole('navigation', { name: 'Courses and programs' })
  for (const [name, slug] of [
    ['Generative AI', 'generative-ai'], ['Agentic AI', 'agentic-ai'], ['AI Engineering', 'ai-engineering'],
    ['Vibe Coding', 'vibe-coding'], ['Cyber Security + Gen AI', 'cyber-security-gen-ai'],
    ['Java Full Stack + Gen AI', 'java-full-stack-developer-gen-ai'], ['MERN Stack + Gen AI', 'mern-stack-gen-ai'],
  ]) {
    const link = footer.getByRole('link', { name, exact: true })
    await expect(link).toHaveAttribute('href', `/courses/${slug}/`)
    const response = await page.request.get(`/courses/${slug}/`)
    expect(response.status()).toBe(200)
    expect(await response.text()).toContain(`<link rel="canonical" href="https://codinghubs.in/courses/${slug}/"`)
  }
})

test('BUG-002: institution LinkedIn destinations have honest link names', async ({ page }) => {
  await page.goto('/')
  const team = page.getByRole('region', { name: 'Meet Our Teams' })
  const institute = team.getByRole('link', { name: 'Coding Hubs on LinkedIn', exact: true })
  await expect(institute).toHaveCount(3)
  for (const link of await institute.all()) await expect(link).toHaveAttribute('href', /linkedin\.com\/in\/codinghub-school-of-ai/)
  await expect(team.getByRole('link', { name: 'Connect on LinkedIn with Anshika Garg' })).toHaveAttribute('href', /anshika-garg/)
})

test('BUG-003: logo motion can be paused persistently using a keyboard', async ({ page }) => {
  await page.goto('/')
  const wall = page.getByRole('region', { name: 'Learn on the tools the industry uses' })
  await wall.scrollIntoViewIfNeeded()
  const pause = wall.getByRole('button', { name: 'Pause tool scrolling' })
  await expect(pause).toBeVisible()
  await pause.focus()
  await page.keyboard.press('Enter')
  await expect(wall.getByRole('button', { name: 'Resume tool scrolling' })).toHaveAttribute('aria-pressed', 'true')
  await page.mouse.move(0, 0)
  await page.keyboard.press('Tab')
  for (const track of await wall.locator('.lw-track').all()) await expect(track).toHaveCSS('animation-play-state', 'paused')
  await wall.getByRole('button', { name: 'Resume tool scrolling' }).click()
  await page.locator('h1').focus()
  await page.mouse.move(0, 0)
  await expect(wall.locator('.lw-track').first()).toHaveCSS('animation-play-state', 'running')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(wall.locator('.lw-track').first()).toHaveCSS('animation-name', 'none')
})

test('BUG-004: static course cards distinguish the roadmap from batch duration', async ({ page }) => {
  await page.goto('/courses/')
  const first = page.locator('.csx-card').filter({ has: page.getByRole('link', { name: 'Generative AI', exact: true }) })
  await expect(first.getByText('30-day roadmap', { exact: true })).toBeVisible()
  await expect(first.getByText('30 days', { exact: true })).toHaveCount(0)
})

test('demo requests default to tomorrow in India and retain the learner preferred date/time', async ({ page }) => {
  // India is already December 1 while the UTC/browser date is still November 30.
  await page.clock.setFixedTime(new Date('2026-11-30T20:00:00Z'))
  let payload: Record<string, unknown> = {}
  await page.route('**/api/leads/', route => {
    payload = route.request().postDataJSON()
    return route.fulfill({ status: 201, json: { id: 1 } })
  })
  await page.goto('/')
  await page.locator('.site-header').getByRole('button', { name: 'Book Free Demo', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Preferred demo date')).toHaveValue('2026-12-02')
  await expect(dialog.getByLabel('Preferred demo date')).toHaveAttribute('min', '2026-12-02')
  await dialog.getByLabel('Preferred demo date').fill('2026-12-05')
  await dialog.getByLabel('Preferred time (IST, optional)').fill('18:30')
  await dialog.getByRole('textbox', { name: /Full Name/ }).fill('Test Learner')
  await dialog.getByRole('textbox', { name: /Mobile Number/ }).fill('9876543210')
  await dialog.getByRole('textbox', { name: /Email Address/ }).fill('learner@example.com')
  await dialog.getByRole('combobox', { name: /Select Your Interested Course/ }).selectOption('Generative AI')
  await dialog.getByRole('button', { name: 'Reserve My Free Seat', exact: true }).click()
  await expect(dialog.getByRole('heading', { name: "You're registered!" })).toBeVisible()
  expect(payload).toMatchObject({ mode: 'demo', demo_date: '2026-12-05', demo_time: '18:30' })
  await expect(dialog.getByText('Preferred demo: 5 December 2026 at 18:30 IST')).toBeVisible()
  await expect(dialog.getByText(/Our team will confirm your requested slot/)).toBeVisible()
})

test('robot animation uses a smaller modern source with the original GIF fallback', async ({ page }) => {
  const requested: string[] = []
  page.on('request', request => requested.push(request.url()))
  await page.goto('/')
  const robot = page.getByRole('img', { name: 'Animated Coding Hubs AI robot' })
  await robot.scrollIntoViewIfNeeded()
  await expect.poll(() => robot.evaluate((image: HTMLImageElement) => image.currentSrc)).toMatch(/coding-hubs-ai-courses\.webp$/)
  await expect(robot).toHaveAttribute('src', '/assets/coding-hubs-ai-courses.gif')
  await expect.poll(() => robot.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth === 760 && image.naturalHeight === 800)).toBe(true)
  expect(requested.some(url => url.endsWith('coding-hubs-ai-courses.gif'))).toBe(false)
  const animated = await page.request.get('/assets/coding-hubs-ai-courses.webp')
  expect(animated.ok()).toBe(true)
  expect((await animated.body()).length).toBeLessThanOrEqual(1_600_000)
  const still = await page.request.get('/assets/coding-hubs-ai-courses-still.webp')
  expect(still.ok()).toBe(true)
  expect((await still.body()).length).toBeLessThanOrEqual(40_000)
  await page.getByRole('button', { name: 'Pause robot animation' }).click()
  await expect.poll(() => robot.evaluate((image: HTMLImageElement) => image.currentSrc)).toMatch(/coding-hubs-ai-courses-still\.webp$/)
  await page.getByRole('button', { name: 'Resume robot animation' }).click()
  await expect.poll(() => robot.evaluate((image: HTMLImageElement) => image.currentSrc)).toMatch(/coding-hubs-ai-courses\.webp$/)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(() => robot.evaluate((image: HTMLImageElement) => image.currentSrc)).toMatch(/coding-hubs-ai-courses-still\.webp$/)
})

test('offscreen homepage robot waits until it is near the viewport before loading its animation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const animations: string[] = []
  page.on('request', request => {
    if (request.url().endsWith('/coding-hubs-ai-courses.webp')) animations.push(request.url())
  })
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  const robot = page.getByRole('img', { name: 'Animated Coding Hubs AI robot' })
  expect((await robot.boundingBox())!.y).toBeGreaterThan(944)
  expect(animations).toEqual([])
  await robot.scrollIntoViewIfNeeded()
  await expect.poll(() => animations.length).toBe(1)
  await expect.poll(() => robot.evaluate((image: HTMLImageElement) => image.currentSrc)).toMatch(/coding-hubs-ai-courses\.webp$/)
})

test('inner-page decorative robots use modern images and a working pause control', async ({ page }) => {
  await page.goto('/interview/')
  const hero = page.locator('.hv-host').filter({ has: page.locator('.hv-light') }).first()
  const background = () => hero.evaluate(element => getComputedStyle(element, '::after').backgroundImage)
  await expect.poll(background).toContain('coding-hubs-ai-courses.webp')
  await hero.getByRole('button', { name: 'Pause banner animation' }).click()
  await expect.poll(background).toContain('coding-hubs-ai-courses-still.webp')
  await hero.getByRole('button', { name: 'Resume banner animation' }).click()
  await expect.poll(background).toContain('coding-hubs-ai-courses.webp')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(background).toContain('coding-hubs-ai-courses-still.webp')
})

for (const path of ['/', '/courses/', '/courses/generative-ai/', '/interview/', '/locations/ai-course-in-pitampura-delhi/', '/login', '/register', '/newsletter/', '/brochures/', '/faq']) {
  test(`WCAG automated baseline: ${path}`, async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(() => localStorage.setItem('ch_registered', '1'))
    await page.goto(path)
    await expect(page.locator('main h1').first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    const output = testInfo.outputPath('accessibility.json')
    await writeFile(output, JSON.stringify(result.violations, null, 2))
    await testInfo.attach('accessibility-results', { path: output, contentType: 'application/json' })
    expect(result.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.map(n => n.target) }))).toEqual([])
  })
}
