import { certificateRequest, indiaToday, type CertificateApplicationRecord } from './certificate-application.ts'

/** Local exercise state for the demo account; never calls production or simulates real grading. */
export function createDemoWork(slug: string) {
  type Submission = { id: string; title: string; status: string; score: null; passed: boolean; feedback: string; is_current_version: boolean; created_at: string }
  type Doubt = { id: string; concept: string; title: string; concept_version: number; is_current_version: boolean; question: string; created_at: string; answer: string; answered_at: null; answered_by: null; reply_version: number }
  const applications: CertificateApplicationRecord[] = []
  const submissions = new Map<string, { input: string; row: Submission }>()
  const doubts = new Map<string, { input: string; row: Doubt }>()
  const page = <T>(rows: T[], extra = {}) => ({ count: rows.length, next: null, previous: null, results: rows, ...extra })
  function request(route: string, method: string, body: Record<string, unknown>) {
    if (route === '/certificates/mine/' && method === 'GET') return { certificates: [], applications: [...applications].reverse() }
    if (route === '/certificates/applications/' && method === 'POST') {
      const input = certificateRequest({ full_name: String(body.full_name ?? ''), course_name: String(body.course_name ?? ''),
        completed_on: String(body.completed_on ?? ''), batch: String(body.batch ?? ''), phone: String(body.phone ?? ''), note: String(body.note ?? '') }, indiaToday())
      if (applications.some(item => item.status === 'pending' && item.course_name.toLowerCase() === input.course_name.toLowerCase())) throw new Error('An application for this course is already under review.')
      const record: CertificateApplicationRecord = { ...input, id: applications.length + 1, status: 'pending', staff_note: '', created_at: new Date().toISOString(), reviewed_at: null }
      applications.push(record)
      return record
    }
    const assignmentRoute = `/learning/concepts/${slug}/submissions/`
    const doubtRoute = `/learning/concepts/${slug}/doubts/`
    if (![assignmentRoute, doubtRoute].includes(route)) return undefined
    if (method === 'GET') return route === assignmentRoute
      ? page([...submissions.values()].map(item => item.row).reverse(), { pending_current: submissions.size > 0 })
      : page([...doubts.values()].map(item => item.row).reverse())
    if (method !== 'POST') throw new Error('This demo action is unavailable.')
    if (body.version !== 1) throw new Error('The lesson changed. Reopen it before submitting.')
    const key = String(body.request_key ?? '')
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) throw new Error('A valid request key is required.')
    if (route === assignmentRoute) {
      const response = String(body.response ?? '').trim()
      const repository = String(body.repository_url ?? '').trim()
      if (response.length < 20 || response.length > 50000) throw new Error('Add 20–50,000 characters of implementation and evidence.')
      if (repository && !/^https?:\/\//i.test(repository)) throw new Error('Enter a valid repository URL.')
      const input = JSON.stringify({ response, repository })
      const existing = submissions.get(key)
      if (existing) {
        if (existing.input !== input) throw new Error('This request key belongs to another submission.')
        return existing.row
      }
      if (submissions.size) throw new Error('A submission is already awaiting review.')
      const row: Submission = { id: key, title: 'Hello, portfolio', status: 'submitted', score: null, passed: false, feedback: '', is_current_version: true, created_at: new Date().toISOString() }
      submissions.set(key, { input, row })
      return row
    }
    const question = String(body.question ?? '').trim()
    if (question.length < 10 || question.length > 2000) throw new Error('Write a question of 10–2,000 characters.')
    const existing = doubts.get(key)
    if (existing) {
      if (existing.input !== question) throw new Error('This request key belongs to another question.')
      return existing.row
    }
    const row: Doubt = { id: key, concept: slug, title: 'Your first Python program', concept_version: 1, is_current_version: true, question,
      created_at: new Date().toISOString(), answer: '', answered_at: null, answered_by: null, reply_version: 0 }
    doubts.set(key, { input: question, row })
    return row
  }
  return { request }
}
