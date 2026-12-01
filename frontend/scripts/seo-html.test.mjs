import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { excludesIndexing, inspectSeoHtml, matchesRobotsPath } from './seo-html.mjs'

test('a second robots tag or googlebot directive can exclude an otherwise indexable page', () => {
  for (const tag of ["<meta name='robots' content='noindex, follow'>", '<META CONTENT="NOINDEX" NAME="Googlebot">', '<meta name=googlebot content=none>']) {
    const result = inspectSeoHtml(`<head><meta name="robots" content="index, follow">${tag}</head>`)
    assert.equal(result.robots.length, 2)
    assert.equal(result.noindex, true)
  }
})
test('ignores comments and body text, preserves all canonical tags', () => {
  const result = inspectSeoHtml('<head><!-- <meta name="robots" content="noindex"> --><link href="https://codinghubs.in/interview/" rel="canonical"><link rel="canonical" href="https://codinghubs.in/"></head><body>noindex</body>')
  assert.equal(result.noindex, false)
  assert.deepEqual(result.canonicals, ['https://codinghubs.in/interview/', 'https://codinghubs.in/'])
})
test('recognizes restrictive HTTP directives, including scoped Googlebot headers', () => {
  assert.equal(excludesIndexing('googlebot: noindex, follow'), true)
  assert.equal(excludesIndexing('none'), true)
  assert.equal(excludesIndexing('index, follow, max-image-preview:large'), false)
})

test('robots path rules match wildcard lesson blocks and end anchors', () => {
  assert.equal(matchesRobotsPath('/interview/course/levels/1/articles/topic/', '/interview/*/levels/'), true)
  assert.equal(matchesRobotsPath('/blog/article', '/interview/*/levels/'), false)
  assert.equal(matchesRobotsPath('/blog/', '/blog/*'), true)
  assert.equal(matchesRobotsPath('/page', '/page$'), true)
  assert.equal(matchesRobotsPath('/page/child', '/page$'), false)
  assert.equal(matchesRobotsPath('/page?x=1', '/page$'), false)
  assert.equal(matchesRobotsPath('/anything', ''), false)
  assert.equal(matchesRobotsPath('/fileXhtml', '/file.html'), false)
})

test('public robots file permits blogs and lesson crawling while restricting admin and API paths', () => {
  const robots = readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8')
  const disallows = [...robots.matchAll(/^Disallow:\s*(\S+)/gim)].map(match => match[1])
  for (const pathname of ['/blog', '/blog/ai-agent-autonomy-levels', '/interview/generative-ai/levels/1/articles/topic/', '/interview/course/levels/4/days/30/']) {
    assert.equal(disallows.some(pattern => matchesRobotsPath(pathname, pattern)), false, pathname)
  }
  for (const pathname of ['/admin/', '/api/courses/']) {
    assert.equal(disallows.some(pattern => matchesRobotsPath(pathname, pattern)), true, pathname)
  }
})
