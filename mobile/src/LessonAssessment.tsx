import { useQuery, useQueryClient } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { ApiError, api, change, errorMessage, type Page } from './api'
import type { Lesson, Progress, Submission } from './learning'
import { Button, Field, Status, colors, styles } from './ui'

export function updateProgress(queryClient: ReturnType<typeof useQueryClient>, item: Progress) {
  queryClient.setQueryData<Progress[]>(['progress'], previous => [
    ...(previous ?? []).filter(row => row.slug !== item.slug), item,
  ])
  void queryClient.invalidateQueries({ queryKey: ['enrollments'] })
  void queryClient.invalidateQueries({ queryKey: ['learning-summary'] })
  void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
}

type QuizResult = { score: number; progress: Progress; feedback: { correct: boolean; explanation: string }[] }
type QuizAttempt = { id: number; score: number; correct_count: number; question_count: number; is_current_version: boolean; created_at: string }

function Quiz({ lesson }: { lesson: Lesson }) {
  const items = lesson.content.assessment.quiz ?? []
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [result, setResult] = useState<QuizResult>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [page, setPage] = useState(1)
  const [showHistory, setShowHistory] = useState(false)
  const queries = useQueryClient()
  const historyKey = ['quiz-attempts', lesson.slug, lesson.version]
  const history = useQuery({ queryKey: [...historyKey, page], enabled: items.length > 0 && showHistory,
    queryFn: () => api<Page<QuizAttempt>>(`/learning/concepts/${lesson.slug}/quiz-attempts/?page=${page}`) })
  async function grade() {
    setBusy(true)
    setError('')
    try {
      const response = await change<QuizResult>(`/learning/concepts/${lesson.slug}/quiz/`, 'POST', {
        version: lesson.version, answers: items.map((_, index) => answers[index]),
      })
      updateProgress(queries, response.progress)
      setResult(response)
      setPage(1)
      void queries.invalidateQueries({ queryKey: historyKey })
      void queries.invalidateQueries({ queryKey: ['practice-history'] })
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
      {result?.feedback[index] && <View style={[styles.field, { padding: 12, borderRadius: 10, backgroundColor: result.feedback[index].correct ? colors.blueTint : colors.accentTint }]}>
        <Text style={styles.heading}>{result.feedback[index].correct ? 'Correct' : 'Review this answer'}</Text>
        <Text style={styles.text}>{result.feedback[index].explanation}</Text>
      </View>}
    </View>)}
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {result && <Text accessibilityLiveRegion="polite" style={styles.heading}>Score: {result.score}%</Text>}
    <Button label={busy ? 'Submitting…' : 'Submit quiz'} disabled={busy || Object.keys(answers).length !== items.length}
      onPress={() => void grade()} />
    {result && <Button label="Try again" secondary onPress={() => { setAnswers({}); setResult(undefined) }} />}
    <Button label={showHistory ? 'Hide past attempts' : 'Past attempts'} secondary onPress={() => setShowHistory(value => !value)} />
    {showHistory && <>
    <Status pending={history.isPending} error={history.error} retry={() => void history.refetch()} />
    {history.data?.count === 0 && <Text style={styles.muted}>No quiz attempts yet.</Text>}
    {history.data?.results.map(attempt => <View key={attempt.id} style={styles.field}>
      <Text style={styles.text}>{attempt.score}% · {attempt.correct_count} of {attempt.question_count} correct</Text>
      <Text style={styles.muted}>{new Date(attempt.created_at).toLocaleDateString()}{attempt.is_current_version ? '' : ' · Earlier lesson version'}</Text>
    </View>)}
    <HistoryPages page={page} hasNext={!!history.data?.next} changePage={setPage} />
    </>}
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
  const [page, setPage] = useState(1)
  const queries = useQueryClient()
  const pending = useRef<SubmissionRequest | null>(null)
  const endpoint = `/learning/concepts/${lesson.slug}/submissions/`
  const historyKey = ['submissions', lesson.slug, lesson.version]
  const history = useQuery({ queryKey: [...historyKey, page], enabled: !!assignment,
    queryFn: () => api<AssignmentPage>(`${endpoint}?page=${page}`) })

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
      setPage(1)
      await queries.invalidateQueries({ queryKey: historyKey })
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
    <Text accessibilityRole="header" style={styles.heading}>Assignment history</Text>
    {history.data?.count === 0 && <Text style={styles.muted}>No submissions yet.</Text>}
    {history.data?.results.map(row => <View key={row.id} style={styles.field}>
      <Text style={styles.text}>{row.status === 'submitted' ? 'Awaiting review' : `${row.score}% · ${row.passed ? 'Accepted' : 'Needs more work'}`}{!row.is_current_version ? ' · Earlier lesson version' : ''}</Text>
      {row.feedback ? <Text style={styles.muted}>{row.feedback}</Text> : null}
    </View>)}
    <HistoryPages page={page} hasNext={!!history.data?.next} changePage={setPage} />
    {history.data?.pending_current && !retry ? <Text style={styles.muted}>This lesson has a submission awaiting review.</Text> : <>
      <Field label="Implementation and evidence" multiline maxLength={50000} value={response} onChangeText={setResponse} editable={!busy && !retry} />
      <Field label="Repository URL (optional)" keyboardType="url" autoCapitalize="none" value={repository}
        onChangeText={setRepository} editable={!busy && !retry} />
      <Button label={busy ? 'Submitting…' : retry ? 'Retry original submission' : 'Submit for review'}
        disabled={busy || (!retry && (!history.data || response.trim().length < 20))}
        onPress={() => void submit()} />
    </>}
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {message && <Text accessibilityLiveRegion="polite" style={styles.text}>{message}</Text>}
    {history.data && <Button label="Refresh review history" secondary onPress={() => { void history.refetch(); void queries.invalidateQueries({ queryKey: ['progress'] }); void queries.invalidateQueries({ queryKey: ['learning-summary'] }) }} disabled={history.isFetching} />}
  </View>
}

function HistoryPages({ page, hasNext, changePage }: { page: number; hasNext: boolean; changePage: (page: number) => void }) {
  if (page === 1 && !hasNext) return null
  return <View style={styles.row}>
    <Button label="Newer" secondary disabled={page === 1} onPress={() => changePage(page - 1)} />
    <Button label="Older" secondary disabled={!hasNext} onPress={() => changePage(page + 1)} />
  </View>
}

export function LessonAssessment({ lesson, mode = 'all' }: { lesson: Lesson; mode?: 'all' | 'quiz' | 'assignment' }) {
  return <>{mode !== 'assignment' && <Quiz lesson={lesson} />}{mode !== 'quiz' && <Assignment lesson={lesson} />}</>
}
