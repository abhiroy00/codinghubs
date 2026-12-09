import { Directory, File, FileMode, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { MAX_OFFLINE_PDF_BYTES, createOfflineSessionGuard, demoNotesPdf, offlineOwner, offlinePdfUrl, readOfflineState, replaceOfflineNote, type OfflineIdentity, type OfflineNote, type OfflineResource, type OfflineState } from './offline-model'

const listeners = new Set<() => void>()
const downloads = new Set<AbortController>()
const session = createOfflineSessionGuard()
export const offlineWriteEpoch = session.current
export const assertOfflineWriteEpoch = session.assert
const root = () => new Directory(Paths.document, 'coding-hub-offline-v1')
const accountDirectory = (user: OfflineIdentity) => new Directory(root(), offlineOwner(user))
const notify = () => listeners.forEach(listener => listener())
export const subscribeOfflineChanges = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }

export function loadOfflineData(user: OfflineIdentity): OfflineState {
  const owner = offlineOwner(user)
  const file = new File(accountDirectory(user), 'index.json')
  return file.exists ? readOfflineState(file.textSync(), owner) : { schema: 1, owner, notes: [], resources: [] }
}

function writeOfflineData(user: OfflineIdentity, state: OfflineState) {
  const directory = accountDirectory(user)
  directory.create({ intermediates: true, idempotent: true })
  const next = new File(directory, 'index.next.json')
  next.create({ overwrite: true })
  next.writeSync(JSON.stringify(state))
  next.moveSync(new File(directory, 'index.json'), { overwrite: true })
  notify()
}

export function saveOfflineNote(user: OfflineIdentity, note: OfflineNote, expected?: string | null, epoch = session.current()) {
  session.assert(epoch)
  writeOfflineData(user, replaceOfflineNote(loadOfflineData(user), note, expected))
}

export function removeOfflineNote(user: OfflineIdentity, slug: string, version: number, epoch = session.current()) {
  session.assert(epoch)
  const state = loadOfflineData(user)
  writeOfflineData(user, { ...state, notes: state.notes.filter(note => note.slug !== slug || note.version !== version) })
}

/** Stop operations from the ended session, retaining account-scoped device drafts on passive expiry. */
export function suspendOfflineWrites() {
  session.suspend()
  for (const controller of downloads) controller.abort()
  downloads.clear()
}

/** Explicit signout additionally removes private device copies. */
export function clearOfflineData(user: OfflineIdentity) {
  suspendOfflineWrites()
  const directory = accountDirectory(user)
  if (directory.exists) directory.delete()
  notify()
}

const resourceFile = (user: OfflineIdentity, id: string) => {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error('Invalid saved resource.')
  return new File(accountDirectory(user), 'pdfs', `${id}.pdf`)
}

export async function saveOfflineResource(user: OfflineIdentity, title: string, source: string, epoch = session.current()) {
  session.assert(epoch)
  const url = offlinePdfUrl(source)
  if (!url) throw new Error('Only public PDF resources can be saved offline.')
  const existing = loadOfflineData(user).resources.find(item => item.url === url)
  if (existing && resourceFile(user, existing.id).exists) return existing
  const generation = epoch
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
  const directory = new Directory(accountDirectory(user), 'pdfs')
  directory.create({ intermediates: true, idempotent: true })
  const file = new File(directory, `${id}.pdf`)
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 60000)
  downloads.add(controller)
  try {
    await File.downloadFileAsync(url, file, {
      signal: controller.signal,
      onProgress: data => { if (data.bytesWritten > MAX_OFFLINE_PDF_BYTES || data.totalBytes > MAX_OFFLINE_PDF_BYTES) controller.abort() },
    })
    session.assert(generation)
    if (file.size < 5 || file.size > MAX_OFFLINE_PDF_BYTES) throw new Error('Choose a PDF smaller than 20 MB.')
    const handle = file.open(FileMode.ReadOnly)
    let signature: Uint8Array
    try { signature = handle.readBytesSync(5) } finally { handle.close() }
    if (String.fromCharCode(...signature) !== '%PDF-') throw new Error('This resource is not a PDF file.')
    const item: OfflineResource = { id, title: title.slice(0, 200), url, bytes: file.size, savedAt: new Date().toISOString() }
    const state = loadOfflineData(user)
    writeOfflineData(user, { ...state, resources: [item, ...state.resources.filter(row => row.url !== url)] })
    return item
  } catch (error) {
    if (file.exists) file.delete()
    throw error
  } finally { clearTimeout(timeout); downloads.delete(controller) }
}

export async function openOfflineResource(user: OfflineIdentity, item: OfflineResource) {
  const file = resourceFile(user, item.id)
  if (!file.exists) throw new Error('The saved file is missing. Download it again.')
  try { await file.preview({ title: item.title, mimeType: 'application/pdf' }) }
  catch {
    if (!await Sharing.isAvailableAsync()) throw new Error('No PDF viewer is available on this device.')
    await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: item.title })
  }
}

export function removeOfflineResource(user: OfflineIdentity, id: string, epoch = session.current()) {
  session.assert(epoch)
  const state = loadOfflineData(user)
  const file = resourceFile(user, id)
  if (file.exists) file.delete()
  writeOfflineData(user, { ...state, resources: state.resources.filter(item => item.id !== id) })
}

export function saveSampleOfflinePdf(user: OfflineIdentity, epoch = session.current()) {
  session.assert(epoch)
  if (user.id >= 0) throw new Error('The sample PDF is available only in the demo.')
  const state = loadOfflineData(user)
  const existing = state.resources.find(item => item.sample)
  if (existing && resourceFile(user, existing.id).exists) return existing
  const directory = new Directory(accountDirectory(user), 'pdfs')
  directory.create({ intermediates: true, idempotent: true })
  const id = `sample-${Date.now().toString(36)}`
  const file = new File(directory, `${id}.pdf`)
  file.create(); file.writeSync(demoNotesPdf())
  const item: OfflineResource = { id, title: 'Python practice notes', url: '', sample: true, bytes: file.size, savedAt: new Date().toISOString() }
  try { writeOfflineData(user, { ...state, resources: [item, ...state.resources.filter(row => !row.sample)] }); return item }
  catch (error) { if (file.exists) file.delete(); throw error }
}
