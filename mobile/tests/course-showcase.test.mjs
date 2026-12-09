import assert from 'node:assert/strict'
import test from 'node:test'
import { courseSlot, courseTheme, wrapCourse } from '../src/course-showcase-model.ts'

test('course navigation wraps in both directions and handles a changing or empty catalog', () => {
  assert.equal(wrapCourse(-1, 5), 4)
  assert.equal(wrapCourse(5, 5), 0)
  assert.equal(wrapCourse(17, 3), 2)
  assert.equal(wrapCourse(-7, 1), 0)
  assert.equal(wrapCourse(2, 0), 0)
})

test('course illustrations follow subject matter rather than catalog order', () => {
  const theme = title => courseTheme({ title, category: '', skills: [] }).art
  assert.equal(theme('Machine Learning with Python'), 0)
  assert.equal(theme('Python Full Stack Development'), 1)
  assert.equal(theme('Data Analytics with Python'), 2)
  assert.equal(theme('AWS Cloud and DevOps'), 3)
  assert.equal(theme('Cyber Security'), 4)
  assert.equal(theme('Communication'), 0)
  assert.equal(courseTheme({ title: 'Foundations', category: 'Cloud', skills: [] }).art, 3)
})

test('the center artwork stays centered and larger, with symmetric side previews', () => {
  for (const width of [280, 350, 728]) {
    const center = courseSlot(0, width)
    const left = courseSlot(-1, width)
    const right = courseSlot(1, width)
    assert.equal(center.left + center.size / 2, width / 2)
    assert.ok(center.size > left.size)
    assert.ok(left.top > center.top)
    assert.equal(left.size, right.size)
    assert.ok(Math.abs(left.left + left.size / 2 + right.left + right.size / 2 - width) < 0.0001)
  }
})
