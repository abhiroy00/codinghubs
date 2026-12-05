import { describe, expect, it } from 'vitest'
import { formatDemoPreference, nextDemoDate, validDemoDate } from './demoSchedule'

describe('demo preferences use the India calendar', () => {
  it('advances at midnight in India rather than UTC or device midnight', () => {
    expect(nextDemoDate(new Date('2026-11-30T18:29:59Z'))).toBe('2026-12-01')
    expect(nextDemoDate(new Date('2026-11-30T18:30:00Z'))).toBe('2026-12-02')
  })
  it('handles year and leap-day boundaries', () => {
    expect(nextDemoDate(new Date('2026-12-31T08:00:00Z'))).toBe('2027-01-01')
    expect(nextDemoDate(new Date('2028-02-28T08:00:00Z'))).toBe('2028-02-29')
  })
  it('accepts tomorrow or a later preference and rejects past/invalid dates', () => {
    const now = new Date('2026-11-30T08:00:00Z')
    for (const day of ['2026-12-01', '2026-12-05']) expect(validDemoDate(day, now)).toBe(true)
    for (const day of ['', '2026-11-30', '2026-12-32', '2027-02-30', '2026-2-1']) expect(validDemoDate(day, now)).toBe(false)
  })
  it('describes a preference without inventing a confirmed time', () => {
    expect(formatDemoPreference('2026-12-05', '18:30')).toBe('5 December 2026 at 18:30 IST')
    expect(formatDemoPreference('2026-12-05', '')).toBe('5 December 2026 (time to be arranged)')
  })
})
