import { expect, test } from '@playwright/test'

test('library, topic grid, search and reader work together with shareable selections', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/notes/')
  await expect(page.getByRole('heading', { level: 1, name: 'Free Programming & AI Notes Library' })).toBeVisible()
  await expect(page.locator('.nt-card')).toHaveCount(7)
  await expect(page.getByText('1,078 learning notes', { exact: true })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search notebooks' }).fill('Python')
  await expect(page.locator('#subject-python')).toBeVisible()
  await page.locator('#subject-python').click()
  await expect(page).toHaveURL(/\/notes\/python\/$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Python Notes' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Explore Python Topics' })).toBeVisible()
  await expect(page.locator('.nt-topic-card')).toHaveCount(15)

  // Grid filter with its empty state.
  await page.getByRole('searchbox', { name: 'Search topics' }).fill('no-such-topic')
  await expect(page.getByRole('heading', { name: 'No topics match “no-such-topic”.' })).toBeVisible()
  await page.getByRole('button', { name: 'Clear search', exact: true }).click()
  await expect(page.locator('.nt-topic-card')).toHaveCount(15)

  // Hero search opens the best match with Enter.
  const search = page.getByRole('combobox', { name: 'Search Python topics' })
  await search.fill('history')
  await expect(page.getByRole('option')).toHaveCount(1)
  await search.press('Enter')
  await expect(page).toHaveURL(/\/notes\/python\/history-of-python\/$/)
  await expect(page.getByRole('heading', { level: 1, name: 'History of Python' })).toBeVisible()
  await expect(page.locator('.nt-article-body')).toContainText('Guido van Rossum')
  await expect(page.locator('.nt-article-body table')).toBeVisible()
  await page.reload()
  await expect(page.locator('.nt-article-body')).toContainText('Guido van Rossum')

  // Sidebar search and navigation.
  const nav = page.locator('.nt-doc-nav')
  await nav.getByRole('searchbox', { name: 'Search topics' }).fill('no-such-topic')
  await expect(nav.getByText('No topics found.', { exact: true })).toBeVisible()
  await nav.getByRole('button', { name: 'Clear search', exact: true }).click()
  await expect(nav.locator('.nt-nav-list a')).toHaveCount(15)
  await nav.getByRole('link', { name: /Functions in Python/ }).click()
  await expect(nav.getByRole('link', { name: /Functions in Python/ })).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('.nt-article-body .nt-code pre')).not.toHaveCount(0)
  await expect(page.locator('.nt-article-body .nt-code-lang').first()).toHaveText('Python')
  await expect(page.locator('.nt-article-body .tk-keyword', { hasText: 'def' }).first()).toBeVisible()

  // The table of contents jumps to a section and marks it.
  const section = page.locator('.nt-doc-toc .nt-toc-list a').nth(2)
  await section.click()
  await expect(section).toHaveAttribute('aria-current', 'location')
  await expect(page).toHaveURL(/\/notes\/python\/functions-in-python\/#/)

  // Copy code.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  const copy = page.locator('.nt-code-copy').first()
  await copy.click()
  await expect(copy).toHaveText('Copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('def ')

  // Next note, then back to the grid through the breadcrumb.
  await page.getByRole('link', { name: /Next.*List in Python/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'List in Python' })).toBeVisible()
  await page.locator('.nt-doc-main .nt-crumbs').getByRole('link', { name: 'Python', exact: true }).click()
  await expect(page).toHaveURL(/\/notes\/python\/$/)
  await expect(page.locator('.nt-topic-card')).toHaveCount(15)
  expect(errors).toEqual([])
})

test('library search finds topics across every notebook from the keyboard', async ({ page }) => {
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

test('all seven notebooks list their topics and open their articles', async ({ page }) => {
  for (const [slug, count] of [['python', 15], ['sql', 37], ['machine-learning', 239], ['dl', 490], ['agentic-ai', 20], ['html', 124], ['generative-ai', 153]] as const) {
    await page.goto(`/notes/${slug}/`)
    if (count > 24) {
      await expect(page.locator('.nt-topic-card')).toHaveCount(24)
      await page.getByRole('button', { name: `Show all ${count} topics` }).click()
    }
    await expect(page.locator('.nt-topic-card')).toHaveCount(count)
    await page.locator('.nt-topic-card').first().click()
    await expect(page.locator('.nt-doc-nav .nt-nav-list a')).toHaveCount(count)
    await expect(page.locator('.nt-article-body')).toBeVisible()
    expect((await page.locator('.nt-article-body').innerText()).length).toBeGreaterThan(40)
  }
})

test('reader recovers from a failed content request and handles an unknown topic', async ({ page }) => {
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
  await expect(page).toHaveTitle('Functions in Python | Python Notes | Coding Hubs')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://codinghubs.in/notes/python/functions-in-python/')
  await page.getByRole('button', { name: 'Copy link' }).click()
  await expect(page.getByText('Link copied')).toBeVisible()

  // Links inside notes use note URLs and stay in the app; unpublished targets fall back to their notebook.
  await page.goto('/notes/sql/')
  await page.locator('.nt-topic-card').first().click()
  const internal = page.locator('.nt-article-body a[href^="/notes/"]')
  expect(await internal.evaluateAll(links => links.filter(link => link.getAttribute('href')!.includes('?topic=')).length)).toBe(0)
})

test('notes and the redesigned demo fit mobile, tablet and desktop', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const width of [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 })
    await page.goto('/notes/')
    await expect(page.locator('.nt-card')).toHaveCount(7)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.goto('/notes/python/')
    await expect(page.locator('.nt-topic-card')).toHaveCount(15)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.goto('/notes/python/history-of-python/')
    await expect(page.locator('.nt-article-body')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (width < 1024) {
      await expect(page.locator('.nt-doc-nav')).toBeHidden()
      await page.getByRole('button', { name: 'Topics' }).click()
      const drawer = page.getByRole('dialog', { name: 'Python topics' })
      await drawer.getByRole('link', { name: /Loops in Python/ }).click()
      await expect(drawer).toBeHidden()
      await expect(page.getByRole('heading', { level: 1, name: 'Loops in Python' })).toBeVisible()
    } else {
      await expect(page.locator('.nt-doc-nav')).toBeVisible()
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
