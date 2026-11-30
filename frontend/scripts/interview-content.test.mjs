import assert from 'node:assert/strict'
import { test } from 'node:test'
import { publicEnrichment, validContentDate, publicUnits, teachingText, enrichmentStatus } from './interview-content.mjs'

test('unpublished, private and draft content cannot qualify for public indexing', () => {
  const live = { publication_status: 'published', is_public: true }
  assert.equal(publicEnrichment(live), true)
  for (const change of [{ publication_status: 'draft' }, { is_public: false }, { _status: 'needs review' }]) {
    assert.equal(publicEnrichment({ ...live, ...change }), false)
    assert.equal(enrichmentStatus({}, { ...live, ...change }), 'PLACEHOLDER')
  }
})

test('hiding an earlier topic preserves later question-bank positions',()=>{
  const units=[{slug:'first'},{slug:'second'},{slug:'third',_status:'draft'}]
  const available=publicUnits(units,{first:{publication_status:'draft',is_public:true}})
  assert.deepEqual(available,[{unit:units[1],topic:1}])
})

test('counting repeated answers cannot turn a short lesson into complete content', () => {
  const answer = 'A repeated explanation must only contribute teaching content once.'
  const unit = { concept: answer, angles: Array.from({ length: 10 }, () => ({ question: 'Why?', answer })) }
  const e = { mode: 'supplement', publication_status: 'published', is_public: true }
  assert.equal(teachingText(unit, e).split(/\s+/).length, answer.split(/\s+/).length)
  assert.equal(enrichmentStatus(unit, e), 'THIN')
  assert.equal(enrichmentStatus(unit, { ...e, duplicate_of: '/other/' }), 'THIN')
})

test('content dates reject non-sitemap formats and future dates',()=>{
  assert.equal(validContentDate('2026-01-01T12:00:00+05:30'),true)
  assert.equal(validContentDate('January 1, 2026'),false)
  assert.equal(validContentDate('2999-01-01'),false)
  assert.equal(validContentDate('2026-02-30'),false)
})
