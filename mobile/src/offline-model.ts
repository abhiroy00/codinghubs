export const MAX_OFFLINE_PDF_BYTES = 20 * 1024 * 1024
export type OfflineIdentity = { id: number; email: string; phone: string }
export type OfflineNote = { slug: string; title: string; version: number; notes: string; serverNotes: string; updatedAt: string; dirty: boolean }
export type OfflineResource = { id: string; title: string; url: string; bytes: number; savedAt: string; sample?: boolean }
export type OfflineState = { schema: 1; owner: string; notes: OfflineNote[]; resources: OfflineResource[] }

function hash(value: string) {
  let result = 2166136261
  for (let i = 0; i < value.length; i++) result = Math.imul(result ^ value.charCodeAt(i), 16777619)
  return (result >>> 0).toString(16)
}

export function offlineOwner(user: OfflineIdentity) {
  if (!Number.isSafeInteger(user.id)) throw new Error('A signed-in account is required.')
  return user.id < 0 ? `demo-${hash(`${user.email.toLowerCase()}|${user.phone}`)}` : `user-${user.id}`
}

/** Public, unsigned PDF resources only. Protected/signed downloads keep their existing online authorization. */
export function offlinePdfUrl(value: string) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.search || !/\.pdf$/i.test(url.pathname)) return null
    url.hash = ''
    return url.href
  } catch { return null }
}

export function accountNotesSyncAvailable(release: unknown) {
  return !!release && typeof release === 'object' && 'notes_compare_and_set' in release && release.notes_compare_and_set === true
}

export function noteSyncState(note: OfflineNote, account: { version: number; notes: string }) {
  if (note.version !== account.version) return 'version-changed'
  if (note.notes === account.notes) return 'already-synced'
  return note.serverNotes === account.notes ? 'ready' : 'account-changed'
}

export class OfflineDraftChanged extends Error {
  constructor() { super('This draft changed in another screen. Reload the saved draft before editing.') }
}

export function offlineNoteStamp(note: OfflineNote | undefined) {
  return note ? JSON.stringify([note.slug, note.version, note.updatedAt, note.notes, note.serverNotes, note.dirty]) : null
}

export function createOfflineSessionGuard() {
  let epoch = 0
  return {
    current: () => epoch,
    suspend: () => { epoch++ },
    assert: (expected: number) => { if (expected !== epoch) throw new Error('Your session ended. Device data was not changed.') },
  }
}

export function replaceOfflineNote(state: OfflineState, note: OfflineNote, expected?: string | null) {
  if (!note.slug || !Number.isSafeInteger(note.version) || note.version < 1 || note.notes.length > 20000) throw new Error('Invalid offline note.')
  const current = state.notes.find(item => item.slug === note.slug && item.version === note.version)
  if (expected !== undefined && offlineNoteStamp(current) !== expected) throw new OfflineDraftChanged()
  return { ...state, notes: [note, ...state.notes.filter(item => item.slug !== note.slug || item.version !== note.version)] }
}

export function readOfflineState(raw: string, owner: string): OfflineState {
  const data = JSON.parse(raw) as OfflineState
  if (data.schema !== 1 || data.owner !== owner || !Array.isArray(data.notes) || !Array.isArray(data.resources)) throw new Error('Saved learning data could not be read.')
  if (data.notes.some(note => !note || typeof note.slug !== 'string' || typeof note.title !== 'string' || !Number.isSafeInteger(note.version)
    || note.version < 1 || typeof note.notes !== 'string' || note.notes.length > 20000 || typeof note.serverNotes !== 'string'
    || typeof note.dirty !== 'boolean' || typeof note.updatedAt !== 'string')
    || data.resources.some(item => !item || !/^[a-z0-9-]+$/.test(item.id) || typeof item.title !== 'string' || (item.sample === true ? item.url !== '' : !offlinePdfUrl(item.url))
      || !Number.isFinite(item.bytes) || item.bytes < 5 || item.bytes > MAX_OFFLINE_PDF_BYTES || typeof item.savedAt !== 'string')) {
    throw new Error('Saved learning data could not be read.')
  }
  return data
}

/** A small, authored sample for the local demo; no network or generated imagery. */
export function demoNotesPdf() {
  const lines = ['Coding Hub Learn', 'Python - your first program', '', 'print("Hello, Coding Hubs!")', 'Output: Hello, Coding Hubs!', '', 'Try changing the message inside the quotes.', 'Personal practice notes - demo resource.']
  const escape = (value: string) => value.replaceAll('\\', '\\\\').replaceAll('(', '\\(').replaceAll(')', '\\)')
  const stream = 'BT /F1 14 Tf 48 780 Td\n' + lines.map((line, index) => `${index ? '0 -28 Td ' : ''}(${escape(line)}) Tj`).join('\n') + '\nET\n'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
  ]
  let output = '%PDF-1.4\n'
  const offsets = [0]
  objects.forEach((object, index) => { offsets.push(output.length); output += `${index + 1} 0 obj\n${object}\nendobj\n` })
  const xref = output.length
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  return output + `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
}
