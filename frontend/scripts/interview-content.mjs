// Build-time evidence for the same anonymous material rendered in GenAILearning.
export const publicEnrichment = e => !!e && !e._status && e.publication_status === 'published' && e.is_public === true
export function validContentDate(value) {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value))return false
  const [year,month,day]=value.slice(0,10).split('-').map(Number)
  if(new Date(Date.UTC(year,month-1,day)).toISOString().slice(0,10)!==value.slice(0,10))return false
  return Number.isFinite(Date.parse(value))&&Date.parse(value)<=Date.now()
}
export const publicUnits = (units, enrichment) => units.map((unit, topic) => ({unit,topic}))
  .filter(({unit}) => !unit._status && (!enrichment[unit.slug] || publicEnrichment(enrichment[unit.slug])))

const strings = value => typeof value === 'string' ? [value] : Array.isArray(value)
  ? value.flatMap(strings) : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : []

export function teachingText(unit, e) {
  const base = e?.mode === 'replacement' ? [] : [unit.concept, unit.mechanism, unit.boundary, unit.example, unit.application, unit.code, ...(unit.angles ?? []).map(a => a.answer)]
  const added = e ? [e.intro, e.sections, e.code, e.walkthrough, e.common_mistakes, e.interview, e.faqs, e.takeaways] : []
  // Deduplicate repeated sentences from source answers; never count metadata or navigation as teaching.
  return [...new Set(strings([...base, ...added]).flatMap(s => s.split(/(?<=[.!?])\s+/)).map(s => s.trim().toLowerCase()).filter(Boolean))].join(' ')
}

export function enrichmentStatus(unit, e, duplicate = false) {
  if (e && !publicEnrichment(e) || unit._status) return 'PLACEHOLDER'
  if (duplicate || e?.duplicate_of) return 'THIN'
  const questions = e?.mode === 'replacement' ? e.interview : unit.angles
  const answered = (questions ?? []).filter(q => q.question?.trim() && q.answer?.trim()).length
  return teachingText(unit, e).split(/\s+/).filter(Boolean).length >= 600 && answered >= 5 ? 'COMPLETE' : 'THIN'
}

export function shingles(text) {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  return new Set(words.slice(7).map((_, i) => words.slice(i, i + 8).join(' ')))
}

export function containment(left, right) {
  if (!left.size) return 0
  let common = 0
  for (const phrase of left) if (right.has(phrase)) common++
  return common / left.size
}
