import { useQuery, useQueryClient } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { useRef, useState } from 'react'
import { Text, View } from 'react-native'
import { ApiError, api, change, errorMessage, type Page } from './api'
import { Button, Field, Status, styles } from './ui'

export type LessonDoubt = {
  id: string; concept: string; title: string; concept_version: number; is_current_version: boolean
  question: string; created_at: string; answer: string; answered_at: string | null; answered_by: string | null; reply_version: number
}

export function LessonDoubts({ slug, version, preview = false }: { slug: string; version: number; preview?: boolean }) {
  const [page, setPage] = useState(1)
  const [asking, setAsking] = useState(false)
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const pending = useRef<{ request_key: string; version: number; question: string } | null>(null)
  const queries = useQueryClient()
  const path = `/learning/concepts/${encodeURIComponent(slug)}/doubts/`
  const history = useQuery({ queryKey: ['lesson-doubts', slug, page], queryFn: () => api<Page<LessonDoubt>>(`${path}?page=${page}`), enabled: !preview })

  async function ask() {
    if (busy || preview || question.trim().length < 10) return
    const payload = pending.current ?? { request_key: randomUUID(), version, question: question.trim() }
    pending.current = payload
    setBusy(true)
    setNotice('')
    try {
      await change<LessonDoubt>(path, 'POST', payload)
      pending.current = null
      setQuestion('')
      setAsking(false)
      setPage(1)
      setNotice('Question sent.')
      await queries.invalidateQueries({ queryKey: ['lesson-doubts', slug] })
    } catch (failure) {
      // Preserve the same key for uncertain network failures: retrying cannot create duplicate questions.
      if (failure instanceof ApiError && failure.status < 500) pending.current = null
      setNotice(errorMessage(failure))
    } finally { setBusy(false) }
  }

  if (preview) return <Text style={styles.muted}>Doubts are available in published lessons.</Text>
  return <View style={{ gap: 12 }}>
    <View style={styles.row}>
      <Text accessibilityRole="header" style={[styles.heading, { flex: 1, alignSelf: 'center' }]}>Your doubts</Text>
      <Button compact secondary label={asking ? 'Close' : 'Ask'} disabled={busy} onPress={() => setAsking(value => !value)} />
    </View>
    {asking && <View style={styles.card}>
      <Field label="Your question" multiline maxLength={2000} value={question} editable={!busy && !pending.current}
        onChangeText={setQuestion} placeholder="What would you like help with?" />
      <Button compact label={busy ? 'Sending…' : pending.current ? 'Retry question' : 'Send question'}
        disabled={busy || question.trim().length < 10} onPress={() => void ask()} />
      {pending.current && !busy && <Button compact secondary label="Discard retry" onPress={() => { pending.current = null; setNotice(''); setQuestion(''); setAsking(false) }} />}
    </View>}
    {!!notice && <Text accessibilityLiveRegion="polite" style={styles.muted}>{notice}</Text>}
    <Status pending={history.isPending} error={history.error} retry={() => void history.refetch()} />
    {history.data?.results.map(row => <View key={row.id} style={styles.card}>
      <Text selectable style={styles.text}>{row.question}</Text>
      {!row.is_current_version && <Text style={styles.muted}>Earlier lesson version</Text>}
      {row.answer ? <>
        <Text style={styles.heading}>{row.answered_by || 'Educator'} replied</Text>
        <Text selectable style={styles.text}>{row.answer}</Text>
      </> : <Text style={styles.muted}>Awaiting educator reply</Text>}
    </View>)}
    {history.data?.count === 0 && <Text style={styles.muted}>No questions yet.</Text>}
    {(history.data?.previous || history.data?.next) && <View style={styles.row}>
      <Button compact secondary label="Newer" disabled={!history.data.previous || busy} onPress={() => setPage(value => Math.max(1, value - 1))} />
      <Button compact secondary label="Older" disabled={!history.data.next || busy} onPress={() => setPage(value => value + 1)} />
    </View>}
    <Button compact secondary label="Refresh replies" disabled={history.isFetching} onPress={() => void history.refetch()} />
  </View>
}
