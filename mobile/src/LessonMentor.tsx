import { useState } from 'react'
import { Text, View } from 'react-native'
import { ApiError, change, errorMessage } from './api'
import { Button, Field, styles } from './ui'

type Result = { answer: string; sources: { section: string; title: string; excerpt: string }[] }

export function LessonMentor({ slug, version }: { slug: string; version: number }) {
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [result, setResult] = useState<Result>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function ask() {
    setBusy(true)
    setError('')
    setResult(undefined)
    try {
      setResult(await change<Result>(`/learning/concepts/${encodeURIComponent(slug)}/mentor/`, 'POST', { question, version }, 60000))
    } catch (failure) {
      const body = failure instanceof ApiError ? failure.body as (Partial<Result> & { detail?: string }) | undefined : undefined
      setError(body?.detail || errorMessage(failure))
      if (body?.sources?.length) setResult({ answer: '', sources: body.sources })
    } finally {
      setBusy(false)
    }
  }

  return <View style={styles.card}>
    <Button label={open ? 'Hide lesson search' : 'Search this lesson'} secondary onPress={() => setOpen(!open)} />
    {open && <>
      <Text style={styles.muted}>Ask about this lesson without sharing personal information or secrets.</Text>
      <Field label="Your question" multiline maxLength={600} editable={!busy} value={question} onChangeText={setQuestion} />
      <Button label={busy ? 'Looking up the lesson…' : 'Ask mentor'} disabled={busy || question.trim().length < 5} onPress={() => void ask()} />
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {result && <View accessibilityLiveRegion="polite" style={styles.field}>
        {result.answer ? <Text selectable style={styles.text}>{result.answer}</Text> : null}
        {result.sources.length > 0 ? <Text accessibilityRole="header" style={styles.heading}>Lesson sources</Text>
          : <Text style={styles.muted}>No relevant passage found in this lesson. Try using a term from the lesson.</Text>}
        {result.sources.map((source, index) => <View key={index} style={styles.field}>
          <Text style={styles.heading}>{source.section} · {source.title}</Text>
          <Text selectable style={styles.text}>{source.excerpt}</Text>
        </View>)}
      </View>}
    </>}
  </View>
}
