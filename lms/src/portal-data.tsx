import { useEffect, useState } from 'react'
import { api } from '../../frontend/src/lib/api'

export function usePortalData<T>(path: string) {
  const [attempt, setAttempt] = useState(0)
  const key = `${path}:${attempt}`
  const [result, setResult] = useState<{ key: string; data?: T; error?: boolean }>()
  useEffect(() => {
    const abort = new AbortController()
    api.get<T>(path, { signal: abort.signal })
      .then(({ data }) => { if (!abort.signal.aborted) setResult({ key, data }) })
      .catch(() => { if (!abort.signal.aborted) setResult({ key, error: true }) })
    return () => abort.abort()
  }, [path, key])
  return {
    data: result?.key === key ? result.data : undefined,
    error: result?.key === key && result.error,
    loading: result?.key !== key,
    retry: () => setAttempt(value => value + 1),
  }
}

export function RequestStatus({ loading, error, retry }: { loading: boolean; error?: boolean; retry: () => void }) {
  if (loading) return <p role="status">Loading…</p>
  if (!error) return null
  return <div className="lp-panel"><p role="alert">We couldn't load this information.</p>
    <button className="lp-button lp-secondary" onClick={retry}>Try again</button>
  </div>
}
