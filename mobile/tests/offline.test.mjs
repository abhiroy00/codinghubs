import assert from 'node:assert/strict'
import test from 'node:test'
import { MAX_OFFLINE_PDF_BYTES, OfflineDraftChanged, accountNotesSyncAvailable, createOfflineSessionGuard, demoNotesPdf, offlineNoteStamp, noteSyncState, offlineOwner, offlinePdfUrl, readOfflineState, replaceOfflineNote } from '../src/offline-model.ts'

const note = {slug:'python-start',title:'First program',version:2,notes:'My draft',serverNotes:'Earlier account note',dirty:true,updatedAt:'2026-12-09T10:00:00Z'}
const state = {schema:1,owner:'user-1',notes:[],resources:[]}

test('offline data is separated by real account and demo contact', () => {
  assert.notEqual(offlineOwner({id:1,email:'one@test.invalid',phone:''}),offlineOwner({id:2,email:'two@test.invalid',phone:''}))
  assert.notEqual(offlineOwner({id:-1,email:'one@test.invalid',phone:''}),offlineOwner({id:-1,email:'two@test.invalid',phone:''}))
  assert.equal(offlineOwner({id:1,email:'changed@test.invalid',phone:'123'}),'user-1')
  assert.throws(()=>readOfflineState(JSON.stringify({...state,notes:[note]}),'user-2'))
})

test('PDF saving rejects video, insecure, credential and signed URLs', () => {
  assert.equal(offlinePdfUrl('https://codinghubs.in/resources/lesson.pdf#page=2'),'https://codinghubs.in/resources/lesson.pdf')
  for(const url of ['http://example.com/a.pdf','file:///a.pdf','https://user:secret@example.com/a.pdf','https://example.com/a.pdf?t=secret','https://example.com/video.mp4','https://youtube.com/watch?v=123','javascript:alert(1)']) assert.equal(offlinePdfUrl(url),null)
})

test('offline drafts retain older lesson versions and do not mutate saved records', () => {
  const first=replaceOfflineNote(state,note)
  const second=replaceOfflineNote(first,{...note,version:3,notes:'Updated lesson draft'})
  assert.equal(state.notes.length,0)
  assert.equal(first.notes[0].notes,'My draft')
  assert.deepEqual(second.notes.map(item=>item.version),[3,2])
  assert.throws(()=>replaceOfflineNote(state,{...note,notes:'a'.repeat(20001)}))
})

test('manual note sync detects account edits and stale lesson versions', () => {
  assert.equal(noteSyncState(note,{version:2,notes:'Earlier account note'}),'ready')
  assert.equal(noteSyncState(note,{version:2,notes:'Changed on web'}),'account-changed')
  assert.equal(noteSyncState(note,{version:3,notes:'Earlier account note'}),'version-changed')
  assert.equal(noteSyncState(note,{version:2,notes:'My draft'}),'already-synced')
})

test('invalid or oversized download metadata is rejected before displaying local files', () => {
  assert.throws(()=>readOfflineState(JSON.stringify({...state,resources:[{id:'../private',title:'PDF',url:'https://example.com/a.pdf',bytes:10,savedAt:'now'}]}),'user-1'))
  assert.throws(()=>readOfflineState(JSON.stringify({...state,resources:[{id:'safe',title:'PDF',url:'https://example.com/a.pdf',bytes:MAX_OFFLINE_PDF_BYTES+1,savedAt:'now'}]}),'user-1'))
})

test('the authored sample is a standalone PDF with valid object offsets', () => {
  const pdf=demoNotesPdf()
  assert.ok(pdf.startsWith('%PDF-1.4\n'))
  assert.ok(pdf.endsWith('%%EOF\n'))
  const xref=Number(pdf.match(/startxref\n(\d+)\n/)[1])
  assert.equal(pdf.slice(xref,xref+4),'xref')
  for(const match of pdf.matchAll(/(\d{10}) 00000 n /g)) {
    assert.match(pdf.slice(Number(match[1])),/^\d+ 0 obj/)
  }
  assert.ok(pdf.includes('Coding Hub Learn'))
})

test('stale mounted editors cannot overwrite a newer device draft, even in the same millisecond', () => {
  const a=replaceOfflineNote(state,note,null)
  const captured=offlineNoteStamp(a.notes[0])
  const b=replaceOfflineNote(a,{...note,notes:'Edited in Downloads'},captured)
  assert.throws(()=>replaceOfflineNote(b,{...note,notes:'Stale lesson editor'},captured),OfflineDraftChanged)
  assert.equal(b.notes[0].notes,'Edited in Downloads')
  assert.throws(()=>replaceOfflineNote(b,note,null),OfflineDraftChanged)
  assert.throws(()=>replaceOfflineNote({...b,notes:[]},note,captured),OfflineDraftChanged)
})

test('session expiry invalidates late writes without deleting the saved state', () => {
  const guard=createOfflineSessionGuard()
  const captured=guard.current()
  const saved=replaceOfflineNote(state,note,null)
  guard.suspend()
  assert.throws(()=>{guard.assert(captured);saved.notes.length=0})
  assert.equal(saved.notes[0].notes,'My draft')
  guard.assert(guard.current())
})

test('note sync requires an explicit backend compare-and-set capability', () => {
  for(const release of [undefined,null,{}, {notes_compare_and_set:false},{notes_compare_and_set:'true'},{notes_compare_and_set:1}]) assert.equal(accountNotesSyncAvailable(release),false)
  assert.equal(accountNotesSyncAvailable({notes_compare_and_set:true}),true)
})
