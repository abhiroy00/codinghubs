export type CertificateRequest = {
  full_name: string; course_name: string; batch: string; completed_on: string; phone: string; note: string
}
export type CertificateApplicationRecord = {
  id: number; course_name: string; full_name?: string; completed_on?: string; created_at?: string; reviewed_at?: string | null
  status: 'pending' | 'approved' | 'rejected'; staff_note: string
}
export type InstituteCertificateRecord = {
  code: string; course_name: string; issued_on?: string; status: 'valid' | 'revoked' | 'replaced'
}
export type InstituteRecords = { applications: CertificateApplicationRecord[]; certificates: InstituteCertificateRecord[] }

export function indiaToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const value = (type: string) => parts.find(part => part.type === type)?.value
  return `${value('year')}-${value('month')}-${value('day')}`
}

const courseKey = (value: string) => value.trim().toLocaleLowerCase('en-IN')
const nameKey = (value: string) => value.trim().replace(/\s+/g, ' ')

export function certificateRequest(input: CertificateRequest, today: string): CertificateRequest {
  const value = { ...input, full_name: nameKey(input.full_name), course_name: input.course_name.trim(), batch: input.batch.trim(), phone: input.phone.trim(), note: input.note.trim() }
  if (value.full_name.length < 3 || value.full_name.length > 80) throw new Error('Enter your full name (3–80 characters).')
  if (!value.course_name || value.course_name.length > 120) throw new Error('Enter the completed course name.')
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value.completed_on) ? new Date(`${value.completed_on}T00:00:00Z`) : new Date(NaN)
  const minimum = new Date(`${today}T00:00:00Z`).getTime() - 365 * 15 * 86400000
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value.completed_on) throw new Error('Enter a valid completion date as YYYY-MM-DD.')
  if (value.completed_on > today || date.getTime() < minimum) throw new Error('Check the completion date; it must be within the past 15 years.')
  const digits = value.phone.replace(/\D/g, '')
  if (value.phone && (digits.length < 10 || digits.length > 13 || value.phone.length > 20)) throw new Error('Enter a valid phone number, or leave it blank.')
  if (value.batch.length > 80 || value.note.length > 500) throw new Error('Shorten the batch or note before submitting.')
  return value
}

/** Existing staff review/issuance decides entitlement; completion statistics do not auto-approve an application. */
export function certificateRequestBlock(records: InstituteRecords, course: string) {
  if (records.certificates.some(record => courseKey(record.course_name) === courseKey(course) && record.status === 'valid')) return 'A certificate for this course is already in your account.'
  if (records.applications.some(record => courseKey(record.course_name) === courseKey(course) && record.status === 'pending')) return 'An application for this course is already under review.'
  return ''
}

/** Reconcile an uncertain POST against only new records, never an older rejected request. */
export function acceptedCertificateRequest(records: InstituteRecords, request: CertificateRequest, knownIds: number[]) {
  return records.applications.find(record => !knownIds.includes(record.id)
    && courseKey(record.course_name) === courseKey(request.course_name)
    && record.completed_on === request.completed_on
    && (!record.full_name || nameKey(record.full_name) === request.full_name))
}
