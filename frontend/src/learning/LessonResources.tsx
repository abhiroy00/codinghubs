import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import './advanced-player.css'

interface LessonResource { id: number; title: string; filename: string; file_type: string; file_size: number; download_url: string }

function sizeLabel(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function errorMessage(error: unknown) {
  return (error as { response?: { data?: { detail?: string } } }).response?.data?.detail || 'Lesson resources could not be loaded. Retry in a moment.'
}

export function LessonResources({ slug }: { slug: string }) {
  const [resources, setResources] = useState<LessonResource[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [downloading, setDownloading] = useState<number | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    api.get<LessonResource[]>(`/learning/concepts/${encodeURIComponent(slug)}/resources/`)
      .then(({ data }) => { if (active) setResources(data) })
      .catch(cause => { if (active) setError(errorMessage(cause)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [slug, retry])

  async function download(resource: LessonResource) {
    setDownloading(resource.id)
    setError('')
    try {
      const { data } = await api.get<Blob>(resource.download_url, { responseType: 'blob' })
      const url = URL.createObjectURL(data)
      const link = document.createElement('a')
      link.href = url
      link.download = resource.filename
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (cause) { setError(errorMessage(cause)) }
    finally { setDownloading(null) }
  }

  return <section className="rw-resource-list" aria-labelledby="rw-resources-title">
    <h2 id="rw-resources-title">Lesson resources</h2>
    <p>Files attached to this published lesson.</p>
    {error && <p className="rw-notice" role="alert">{error} <button type="button" onClick={() => setRetry(value => value + 1)}>Retry</button></p>}
    {loading ? <p role="status">Loading lesson resources…</p> : resources.length ? <ul>
      {resources.map(resource => <li key={resource.id}>
        <span className="rw-resource-type">{resource.file_type}</span>
        <span className="rw-resource-info"><strong>{resource.title}</strong><small>{resource.filename} · {sizeLabel(resource.file_size)}</small></span>
        <button type="button" disabled={downloading === resource.id} onClick={() => void download(resource)}>
          {downloading === resource.id ? 'Downloading…' : 'Download'}
        </button>
      </li>)}
    </ul> : !error && <p className="rw-resource-empty">No downloadable files are attached to this lesson.</p>}
  </section>
}
