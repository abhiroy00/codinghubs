import { expect, test } from '@playwright/test'
import authored from '../src/notes/authored.json' with { type: 'json' }
import imported from '../src/notes/catalog.json' with { type: 'json' }

const notebookCount = imported.length + authored.length

test('library opens a course roadmap with chapters, filters and list or grid layouts', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/notes/')
  await expect(page.getByRole('heading', { level: 1, name: 'Free Programming & AI Notes Library' })).toBeVisible()
  await expect(page.locator('.nt-subject')).toHaveCount(notebookCount)
  for (const slug of ['mcp', 'playwright']) {
    await expect(page.locator(`#subject-${slug}`)).toHaveAttribute('href', `/notes/${slug}/`)
  }
  const covers = page.locator('.nt-subject img')
  await expect(covers).toHaveCount(notebookCount)
  await covers.evaluateAll(images => Promise.all(images.map(image => {
    const cover = image as HTMLImageElement
    cover.loading = 'eager'
    return cover.decode()
  })))
  await page.getByRole('searchbox', { name: 'Search notebooks' }).fill('Python')
  await page.locator('#subject-python').click()
  await expect(page).toHaveURL(/\/notes\/python\/$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Python Notes' })).toBeVisible()
  await expect(page.locator('.nt-topic')).toHaveCount(22)
  await expect(page.locator('.nt-topic .nt-card-art--thumb img.nt-card-thumb[alt]')).toHaveCount(22)
  expect(await page.locator('.nt-card-thumb').evaluateAll(images => images.filter(image => !(image as HTMLImageElement).complete || !(image as HTMLImageElement).naturalWidth).length)).toBe(0)
  await expect(page.getByRole('link', { name: /Start with.*Introduction to Python/ })).toBeVisible()

  const filter = page.locator('.nt-roadmap').getByRole('searchbox', { name: 'Search topics' })
  await filter.fill('no-such-topic')
  await expect(page.getByRole('heading', { name: 'No topics match “no-such-topic”.' })).toBeVisible()
  await page.getByRole('button', { name: 'Clear search', exact: true }).click()
  await filter.fill('recursion')
  await expect(page.locator('.nt-topic')).toHaveCount(1)
  await filter.fill('')

  await page.getByRole('button', { name: 'List' }).click()
  await expect(page.getByRole('button', { name: 'List' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.nt-row')).toHaveCount(22)
  await page.reload()
  await expect(page.locator('.nt-row')).toHaveCount(22)
  await page.getByRole('button', { name: 'Grid' }).click()
  await expect(page.locator('.nt-topic')).toHaveCount(22)

  // Chapters come from the source notebook.
  await page.goto('/notes/sql/')
  await expect(page.locator('.nt-chapter')).toHaveCount(4)
  await expect(page.getByRole('heading', { level: 2, name: /SQL Joins/ })).toBeVisible()
  await page.getByRole('combobox', { name: 'Chapter' }).selectOption({ label: '03. SQL Joins' })
  await expect(page.locator('.nt-chapter')).toHaveCount(1)
  await expect(page.locator('.nt-topic')).toHaveCount(10)
  expect(errors).toEqual([])
})

test('reading a note: outline, code, completion and resuming from the roadmap', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/notes/python/')
  await page.locator('.nt-topic', { hasText: 'Functions in Python' }).click()
  await expect(page).toHaveURL(/\/notes\/python\/functions-in-python\/$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Functions in Python' })).toBeVisible()
  await expect(page.locator('.nt-cover img')).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'What this note covers' }).getByRole('link')).not.toHaveCount(0)
  await expect(page.locator('.nt-article-body .nb .nb-kernel').first()).toContainText('Python')
  await expect(page.locator('.nt-article-body .tk-keyword', { hasText: 'def' }).first()).toBeVisible()
  await expect(page.locator('.nt-toc-head')).toContainText(/min left|Done reading/)

  // The sidebar shows this note's chapter with the note marked current.
  const side = page.locator('.nt-side')
  await expect(side.getByRole('link', { name: 'Functions in Python' })).toHaveAttribute('aria-current', 'page')
  await side.getByRole('searchbox', { name: 'Search topics' }).fill('no-such-topic')
  await expect(side.getByText('No topics found.', { exact: true })).toBeVisible()
  await side.getByRole('button', { name: 'Clear search', exact: true }).first().click()

  const section = page.locator('.nt-doc-toc .nt-toc-list a').nth(2)
  await section.click()
  await expect(section).toHaveAttribute('aria-current', 'location')
  await expect(page).toHaveURL(/\/functions-in-python\/#/)

  const copy = page.locator('.nt-code-copy').first()
  await copy.click()
  await expect(copy).toHaveText('Copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('def ')

  const done = page.getByRole('button', { name: /Mark complete/ })
  await done.click()
  await expect(page.getByRole('button', { name: /Completed/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(side.getByText('1/22 completed')).toBeVisible()

  await page.getByRole('link', { name: 'Next: Comprehensions, Lambda and Higher-Order Functions' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Comprehensions, Lambda and Higher-Order Functions' })).toBeVisible()
  await page.locator('.nt-doc-main .nt-crumbs').getByRole('link', { name: 'Python', exact: true }).click()
  await expect(page).toHaveURL(/\/notes\/python\/$/)
  await expect(page.getByRole('link', { name: /Continue where you left off.*Comprehensions, Lambda and Higher-Order Functions/ })).toBeVisible()
  await expect(page.getByText('1 of 22 notes done')).toBeVisible()
  await expect(page.locator('.nt-topic.is-done')).toHaveCount(1)
  await page.reload()
  await expect(page.locator('.nt-topic.is-done', { hasText: 'Functions in Python' })).toBeVisible()
  expect(errors).toEqual([])
})

test('library search finds notes across every notebook from the keyboard', async ({ page }) => {
  await page.goto('/notes/')
  const search = page.getByRole('combobox', { name: 'Search all notes' })
  await expect(search).toBeVisible()
  await page.keyboard.press('/')
  await expect(search).toBeFocused()
  await search.fill('full outer join')
  await expect(page.getByRole('option').first()).toContainText('SQL notes')
  await search.press('Escape')
  await expect(page.getByRole('listbox', { name: 'Matching topics' })).toBeHidden()
  await search.press('ArrowDown')
  await search.press('Enter')
  await expect(page).toHaveURL(/\/notes\/sql\/full-outer-join\/$/)
  await expect(page.locator('.nt-article-body .nt-code-lang').first()).toHaveText('SQL')
})

test('all notebooks list every note and open it', async ({ page }) => {
  for (const [slug, count] of [['python', 22], ['sql', 45], ['machine-learning', 239], ['dl', 490], ['agentic-ai', 20], ['html', 124], ['generative-ai', 153], ['system-design', 86], ['generative-ai-masters', 7], ['python-full-stack', 233], ['mcp', 20], ['playwright', 20]] as const) {
    await page.goto(`/notes/${slug}/`)
    await expect(page.locator('.nt-topic')).toHaveCount(count)
    await page.locator('.nt-topic').first().click()
    await expect(page.locator('.nt-article-body')).toBeVisible()
    expect((await page.locator('.nt-article-body').innerText()).length).toBeGreaterThan(40)
  }
})

test('reader recovers from a failed content request and unknown notes are a 404', async ({ page }) => {
  let unavailable = true
  await page.route('**/notes-content/python/history-of-python.json', async route => {
    if (unavailable) await route.fulfill({ status: 503, json: {} })
    else await route.continue()
  })
  await page.goto('/notes/python/history-of-python/')
  await expect(page.getByRole('heading', { name: 'This note couldn’t be loaded.' })).toBeVisible()
  unavailable = false
  await page.getByRole('button', { name: 'Try again', exact: true }).click()
  await expect(page.locator('.nt-article-body')).toContainText('Guido van Rossum')
  await page.goto('/notes/python/missing-note/')
  await expect(page.getByRole('heading', { level: 1, name: 'We could not find that page' })).toBeVisible()
})

test('every note has its own URL, metadata, and old ?topic= links still arrive', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/notes/python/?topic=functions-in-python#parameters-and-arguments')
  await expect(page).toHaveURL(/\/notes\/python\/functions-in-python\/#parameters-and-arguments$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Functions in Python' })).toBeVisible()
  await expect(page).toHaveTitle('Functions in Python – Python Notes | Coding Hubs')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://codinghubs.in/notes/python/functions-in-python/')
  await page.getByRole('button', { name: 'Copy link' }).click()
  await expect(page.getByText('Link copied')).toBeVisible()

  // Links inside notes use note URLs; unpublished targets fall back to their notebook.
  await page.goto('/notes/sql/')
  await page.locator('.nt-topic').first().click()
  const internal = page.locator('.nt-article-body a[href^="/notes/"]')
  expect(await internal.evaluateAll(links => links.filter(link => link.getAttribute('href')!.includes('?topic=')).length)).toBe(0)
})

test('notes and the redesigned demo fit mobile, tablet and desktop', async ({ page }) => {
  // Nine viewports, each loading three pages and the demo dialog.
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const width of [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 })
    await page.goto('/notes/')
    await expect(page.locator('.nt-subject')).toHaveCount(notebookCount)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.goto('/notes/python/')
    await expect(page.locator('.nt-topic')).toHaveCount(22)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.goto('/notes/python/history-of-python/')
    await expect(page.locator('.nt-article-body')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (width < 1024) {
      await expect(page.locator('.nt-side')).toBeHidden()
      await page.getByRole('button', { name: 'Topics' }).click()
      const drawer = page.getByRole('dialog', { name: 'Python topics' })
      await drawer.getByRole('link', { name: 'Loops in Python' }).click()
      await expect(drawer).toBeHidden()
      await expect(page.getByRole('heading', { level: 1, name: 'Loops in Python' })).toBeVisible()
    } else {
      await expect(page.locator('.nt-side')).toBeVisible()
      await page.getByRole('button', { name: 'Hide chapters' }).click()
      await expect(page.locator('.nt-side .nt-nav')).toHaveCount(0)
      await page.getByRole('button', { name: 'Show chapters' }).click()
      await expect(page.locator('.nt-side .nt-nav')).toBeVisible()
    }
    await expect(page.locator('.nt-doc-toc')).toBeVisible({ visible: width >= 1280 })
    await page.locator('.site-header').getByRole('button', { name: 'Book Free Demo', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Free demo registration' })
    await expect(dialog).toHaveClass(/rp-consultation/)
    await expect(dialog.getByRole('textbox', { name: /Full Name/ })).toBeFocused()
    expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
    await dialog.getByRole('button', { name: 'Close', exact: true }).focus()
    await page.keyboard.press('Shift+Tab')
    await expect(dialog.getByRole('link', { name: 'Privacy Policy' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()
    await expect(page.locator('.site-header').getByRole('button', { name: 'Book Free Demo', exact: true })).toBeFocused()
  }
})

test('redesigned demo validates and submits through the existing lead API', async ({ page }) => {
  let payload: Record<string, unknown> | null = null
  await page.route('**/api/leads/', route => {
    payload = route.request().postDataJSON()
    return route.fulfill({ status: 201, json: { id: 7 } })
  })
  await page.goto('/notes/')
  await expect(page.getByRole('dialog', { name: 'Free demo registration' })).toHaveCount(0)
  await page.locator('.site-header').getByRole('button', { name: 'Book Free Demo', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Free demo registration' })
  await dialog.getByRole('button', { name: 'Reserve My Free Seat', exact: true }).click()
  await expect(dialog.getByText('Please correct the highlighted fields.')).toBeVisible()
  expect(payload).toBeNull()
  await dialog.getByRole('textbox', { name: /Full Name/ }).fill('Test Learner')
  await dialog.getByRole('textbox', { name: /Mobile Number/ }).fill('9876543210')
  await dialog.getByRole('textbox', { name: /Email Address/ }).fill('learner@example.com')
  await dialog.getByRole('combobox', { name: /Select Your Interested Course/ }).selectOption('Generative AI')
  await dialog.getByRole('button', { name: 'Reserve My Free Seat', exact: true }).click()
  await expect(dialog.getByRole('heading', { name: "You're registered!" })).toBeVisible()
  expect(payload).toMatchObject({ name: 'Test Learner', phone: '+919876543210', email: 'learner@example.com', course: 'Generative AI', mode: 'demo', source_page: '/notes/', whatsapp_consent: false })
})
