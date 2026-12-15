import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useAuth } from '../../src/auth'
import { askCommunityQuestion, discussions } from '../../src/learning'
import { usingDemoSession } from '../../src/api'
import { Badge, Button, Field, Screen, Status, colors, fonts, styles } from '../../src/ui'

const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' })

export default function DiscussionsScreen() {
  const router = useRouter()
  const { user } = useAuth()
  const queries = useQueryClient()
  const demo = usingDemoSession() || !user
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'' | 'open' | 'answered'>('')
  const [asking, setAsking] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const rows = useQuery({ queryKey: ['discussions', query, status], queryFn: () => discussions({ q: query, status }), enabled: !demo })

  async function submit() {
    if (busy || body.trim().length < 10) return
    setBusy(true)
    setNotice('')
    try {
      await askCommunityQuestion(title.trim(), body.trim())
      setTitle(''); setBody(''); setAsking(false)
      await queries.invalidateQueries({ queryKey: ['discussions'] })
    } catch {
      setNotice('The question could not be submitted. Check your connection and retry.')
    } finally { setBusy(false) }
  }

  if (demo) return <Screen>
    <Text accessibilityRole="header" style={styles.title}>Doubts & discussion.</Text>
    <View style={styles.card}>
      <Text style={styles.heading}>Sign in to join the community</Text>
      <Text style={styles.muted}>Ask questions and read educator replies with a real LMS account.</Text>
      <Button compact label="Sign in to LMS" onPress={() => router.push('/lms-sign-in')} />
    </View>
  </Screen>

  return <Screen>
    <Text accessibilityRole="header" style={styles.title}>Doubts & discussion.</Text>
    <Text style={styles.muted}>Ask anything, share what helped, and learn together.</Text>

    <View style={styles.row}>
      {(['', 'open', 'answered'] as const).map(value => <Pressable key={value || 'all'} accessibilityRole="button"
        accessibilityState={{ selected: status === value }} onPress={() => setStatus(value)}
        style={[styles.tag, status === value && { backgroundColor: colors.blue }]}>
        <Text style={[styles.tagText, status === value && { color: colors.onPrimary }]}>{value === '' ? 'All' : value === 'open' ? 'Needs a reply' : 'Answered'}</Text>
      </Pressable>)}
    </View>
    <Field label="Search" value={query} onChangeText={setQuery} placeholder="Question, lesson or reply" />

    <View style={styles.card}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={styles.heading} accessibilityRole="header">Ask the community</Text>
        <Button compact secondary label={asking ? 'Close' : 'Ask'} onPress={() => setAsking(value => !value)} />
      </View>
      {asking && <>
        <Field label="Question title (optional)" maxLength={180} value={title} onChangeText={setTitle} placeholder="What would you like help with?" />
        <Field label="Details" multiline maxLength={2000} value={body} onChangeText={setBody} placeholder="Add details so the community can help." />
        {!!notice && <Text accessibilityRole="alert" style={styles.error}>{notice}</Text>}
        <Button label={busy ? 'Submitting…' : 'Submit question'} disabled={busy || body.trim().length < 10} onPress={() => void submit()} />
      </>}
    </View>

    <Status pending={rows.isPending} error={rows.error} retry={() => void rows.refetch()} />
    {rows.data?.results.length === 0 && <Text style={styles.muted}>No discussions match these filters.</Text>}
    {rows.data?.results.map(row => <Pressable key={row.id} accessibilityRole="button" style={styles.card}
      onPress={() => router.push({ pathname: '/discussions/[id]', params: { id: row.id } })}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text style={[styles.text, { flex: 1, fontFamily: fonts.sansSemiBold }]}>{row.question_title || row.title}</Text>
        <Badge tone={row.status === 'answered' ? 'success' : 'warning'}>{row.status === 'answered' ? 'Answered' : 'Needs a reply'}</Badge>
      </View>
      <Text style={styles.muted}>{row.course?.title || (row.concept ? row.title : 'Community discussion')}</Text>
      <Text style={styles.muted}>{row.visibility === 'public' ? 'Community discussion' : 'Private discussion'} · {dateFormat.format(new Date(row.created_at))}</Text>
    </Pressable>)}
  </Screen>
}
