import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { api, ApiError, change, errorMessage } from '../../src/api'
import { Icon } from '../../src/icons'
import type { Lesson } from '../../src/learning'
import { Button, colors, Field, Screen, Status, styles } from '../../src/ui'

type Result = { answer: string; sources: { section: string; title: string; excerpt: string }[] }

const quickPrompts = ['Explain this lesson', 'Quiz me', 'Help me practise']

export default function AiTutorScreen() {
  const { course, lesson } = useLocalSearchParams<{ course?: string; lesson?: string }>()
  const router = useRouter()
  const hasLesson = !!course && !!lesson
  const lessonQuery = useQuery({
    queryKey: ['lesson', course, lesson],
    queryFn: () => api<Lesson>(`/learning/concepts/${encodeURIComponent(lesson!)}/?course=${encodeURIComponent(course!)}`),
    enabled: hasLesson,
  })
  const [question, setQuestion] = useState('')
  const [result, setResult] = useState<Result>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function ask() {
    if (!lessonQuery.data || question.trim().length < 5 || busy) return
    setBusy(true)
    setError('')
    setResult(undefined)
    try {
      setResult(await change<Result>(`/learning/concepts/${encodeURIComponent(lessonQuery.data.slug)}/mentor/`, 'POST',
        { question: question.trim(), version: lessonQuery.data.version }, 60000))
    } catch (failure) {
      const body = failure instanceof ApiError ? failure.body as (Partial<Result> & { detail?: string }) | undefined : undefined
      setError(body?.detail || errorMessage(failure))
      if (body?.sources?.length) setResult({ answer: '', sources: body.sources })
    } finally {
      setBusy(false)
    }
  }

  return <Screen>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={s.icon}><Icon name="auto_awesome" size={20} color={colors.brand} /></View>
      <Text accessibilityRole="header" style={[styles.title, { fontSize: 24, lineHeight: 29, flex: 1 }]}>AI Tutor</Text>
    </View>
    {!hasLesson && <View style={styles.card}>
      <Text style={styles.heading}>Open a lesson to ask the AI Tutor</Text>
      <Text style={styles.text}>The AI Tutor answers from one lesson's material at a time, so it stays accurate. Pick up your current lesson, then ask from there.</Text>
      <Button label="Go to My learning" onPress={() => router.push('/courses')} />
    </View>}
    {hasLesson && <>
      <Status pending={lessonQuery.isPending} error={lessonQuery.error} retry={() => void lessonQuery.refetch()} />
      {lessonQuery.data && <>
        <View style={styles.card}>
          <Text style={styles.muted}>Asking about</Text>
          <Text accessibilityRole="header" style={styles.heading}>{lessonQuery.data.title}</Text>
        </View>
        <Text style={styles.muted}>Ask about this lesson without sharing personal information or secrets.</Text>
        <View style={styles.row}>
          {quickPrompts.map(prompt => <Button key={prompt} compact secondary label={prompt} disabled={busy}
            onPress={() => setQuestion(prompt === 'Explain this lesson' ? `Explain ${lessonQuery.data!.title} in simple terms.`
              : prompt === 'Quiz me' ? `Quiz me on ${lessonQuery.data!.title}.`
              : `Help me practise ${lessonQuery.data!.title}.`)} />)}
        </View>
        <Field label="Your question" multiline maxLength={600} editable={!busy} value={question} onChangeText={setQuestion} placeholder="Type your question…" />
        <Button label={busy ? 'Looking up the lesson…' : 'Ask mentor'} disabled={busy || question.trim().length < 5} onPress={() => void ask()} />
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {result && <View accessibilityLiveRegion="polite" style={styles.card}>
          {result.answer ? <Text selectable style={styles.text}>{result.answer}</Text>
            : <Text style={styles.muted}>No relevant passage found in this lesson. Try rephrasing with a term from the lesson.</Text>}
          {result.sources.length > 0 && <Text accessibilityRole="header" style={styles.heading}>Lesson sources</Text>}
          {result.sources.map((source, index) => <View key={index} style={{ gap: 4 }}>
            <Text style={styles.heading}>{source.section} · {source.title}</Text>
            <Text selectable style={styles.text}>{source.excerpt}</Text>
          </View>)}
        </View>}
      </>}
    </>}
  </Screen>
}

const s = { icon: { width: 36, height: 36, borderRadius: 11, backgroundColor: colors.lilac, alignItems: 'center' as const, justifyContent: 'center' as const } }
