import { isAxiosError } from 'axios'
import { useState, type FormEvent } from 'react'
import { api } from '../lib/api'

type Result = { answer: string; sources: { section: string; title: string; excerpt: string }[] }
type Failure = { detail?: string; sources?: Result['sources'] }

export function LessonMentor({ slug, version }: { slug: string; version: number }) {
  const [question, setQuestion] = useState('')
  const [result, setResult] = useState<Result>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function ask(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setResult(undefined)
    try {
      const { data } = await api.post<Result>(`/learning/concepts/${encodeURIComponent(slug)}/mentor/`, { question, version }, { timeout: 60000 })
      setResult(data)
    } catch (failure) {
      const body = isAxiosError<Failure>(failure) ? failure.response?.data : undefined
      setError(body?.detail || 'The lesson search did not respond. Please try again.')
      if (body?.sources?.length) setResult({ answer: '', sources: body.sources })
    } finally {
      setBusy(false)
    }
  }

  return <details>
    <summary>Search this lesson</summary>
    <form onSubmit={ask}>
      <p>Ask about this lesson without sharing personal information or secrets.</p>
      <label htmlFor="lesson-mentor-question">Your question</label>
      <textarea id="lesson-mentor-question" rows={3} maxLength={600} value={question} disabled={busy}
        onChange={event => setQuestion(event.target.value)} />
      <button disabled={busy || question.trim().length < 5}>{busy ? 'Searching the lesson…' : 'Find in lesson'}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {result && <div aria-live="polite">
      {result.answer ? <p>{result.answer}</p> : !result.sources.length && <p>No relevant passage found in this lesson. Try using a term from the lesson.</p>}
      {result.sources.length > 0 && <section>
        <h3>Lesson sources</h3>
        {result.sources.map((source, index) => <details key={index}>
          <summary>{source.section} · {source.title}</summary><p>{source.excerpt}</p>
        </details>)}
      </section>}
    </div>}
  </details>
}
