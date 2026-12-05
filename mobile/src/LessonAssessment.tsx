import { useQuery, useQueryClient } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { ApiError, api, change, errorMessage, type Page } from './api'
import type { Lesson, Progress, Submission } from './learning'
import { Button, Field, Status, styles } from './ui'

export function updateProgress(queryClient: ReturnType<typeof useQueryClient>, item: Progress) {
  queryClient.setQueryData<Progress[]>(['progress'], previous => [
    ...(previous ?? []).filter(row => row.slug !== item.slug), item,
  ])
  void queryClient.invalidateQueries({ queryKey: ['enrollments'] })
}

type QuizResult = { score: number; progress: Progress; feedback: { correct: boolean; explanation: string }[] }

function Quiz({ lesson }: { lesson: Lesson }) {
  const items = lesson.content.assessment.quiz ?? []
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [result, setResult] = useState<QuizResult>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const queries = useQueryClient()
  async function grade() {
    setBusy(true)
    setError('')
    try {
      const response = await change<QuizResult>(`/learning/concepts/${lesson.slug}/quiz/`, 'POST', {
        version: lesson.version, answers: items.map((_, index) => answers[index]),
      })
      updateProgress(queries, response.progress)
      setResult(response)
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }
  if (!items.length) return null
  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.heading}>Knowledge check</Text>
    {items.map((item, index) => <View key={index} style={styles.field}>
      <Text style={styles.text}>{index + 1}. {item.question}</Text>
      {item.options.map((option, optionIndex) => <Pressable key={optionIndex} accessibilityRole="radio"
        accessibilityState={{ checked: answers[index] === optionIndex, disabled: busy }} disabled={busy}
        style={[styles.button, answers[index] !== optionIndex && styles.secondary]} onPress={() => {
          setAnswers(previous => ({ ...previous, [index]: optionIndex }))
          setResult(undefined)
        }}>
        <Text style={[styles.buttonLabel, answers[index] !== optionIndex && styles.secondaryLabel]}>{option}</Text>
      </Pressable>)}
      {result?.feedback[index] && <Text style={styles.muted}>{result.feedback[index].explanation}</Text>}
    </View>)}
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {result && <Text accessibilityLiveRegion="polite" style={styles.heading}>Score: {result.score}%</Text>}
    <Button label={busy ? 'Submitting…' : 'Submit quiz'} disabled={busy || Object.keys(answers).length !== items.length}
      onPress={() => void grade()} />
  </View>
}

type AssignmentPage = Page<Submission> & { pending_current: boolean }
type SubmissionRequest = { request_key: string; version: number; response: string; repository_url: string }

function Assignment({ lesson }: { lesson: Lesson }) {
  const assignment = lesson.content.assessment.assignment
  const [response, setResponse] = useState('')
  const [repository, setRepository] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(false)
  const pending = useRef<SubmissionRequest | null>(null)
  const endpoint = `/learning/concepts/${lesson.slug}/submissions/`
  const history = useQuery({
    queryKey: ['submissions', lesson.slug, lesson.version], enabled: !!assignment,
    queryFn: () => api<AssignmentPage>(endpoint),
  })

  async function submit() {
    if (busy) return
    setError('')
    setMessage('')
    setBusy(true)
    pending.current ??= { request_key: randomUUID(), version: lesson.version, response, repository_url: repository.trim() }
    try {
      await change(endpoint, 'POST', pending.current)
      pending.current = null
      setResponse('')
      setRepository('')
      setRetry(false)
      setMessage('Assignment submitted for review.')
      await history.refetch()
    } catch (failure) {
      const uncertain = !(failure instanceof ApiError) || failure.status >= 500
      setRetry(uncertain)
      if (!uncertain) pending.current = null
      setError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }
  if (!assignment) return null
  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.heading}>Assignment</Text>
    {Object.entries(assignment).map(([label, value]) => <View key={label} style={styles.field}>
      <Text style={styles.muted}>{label.replaceAll('_', ' ')}</Text><Text style={styles.text}>{value}</Text>
    </View>)}
    <Status pending={history.isPending} error={history.error} retry={() => void history.refetch()} />
    {history.data?.results.map(row => <View key={row.id} style={styles.field}>
      <Text style={styles.text}>{row.status === 'submitted' ? 'Awaiting review' : `Score: ${row.score}%`}{!row.is_current_version ? ' · Earlier lesson' : ''}</Text>
      {row.feedback ? <Text style={styles.muted}>{row.feedback}</Text> : null}
    </View>)}
    {history.data?.pending_current ? <Text style={styles.muted}>This lesson has a submission awaiting review.</Text> : <>
      <Field label="Implementation and evidence" multiline maxLength={50000} value={response} onChangeText={setResponse} editable={!busy && !retry} />
      <Field label="Repository URL (optional)" keyboardType="url" autoCapitalize="none" value={repository}
        onChangeText={setRepository} editable={!busy && !retry} />
      <Button label={busy ? 'Submitting…' : retry ? 'Retry original submission' : 'Submit for review'}
        disabled={busy || (!retry && (!history.data || response.trim().length < 20))}
        onPress={() => void submit()} />
    </>}
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {message && <Text accessibilityLiveRegion="polite" style={styles.text}>{message}</Text>}
    {history.data && <Button label="Refresh review history" secondary onPress={() => void history.refetch()} disabled={history.isFetching} />}
  </View>
}

export function LessonAssessment({ lesson }: { lesson: Lesson }) {
  return <><Quiz lesson={lesson} /><Assignment lesson={lesson} /></>
}
