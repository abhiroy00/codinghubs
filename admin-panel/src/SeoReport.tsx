import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from './api'
import { when } from './pages'

interface Issue { kind: string; id: number; title: string; problem: string; edit: string; severity: 'error' | 'warning' }
interface Report { generated_at: string; errors: number; warnings: number; issues: Issue[] }

export function SeoReport() {
  const [report, setReport] = useState<Report>()
  const [error, setError] = useState('')
  const [kind, setKind] = useState('')
  const [severity, setSeverity] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    adminApi.get<Report>('/seo/report/').then((r) => { if (active) { setReport(r.data); setError('') } })
      .catch(() => { if (active) setError('The SEO report could not be loaded. Try again.') })
    return () => { active = false }
  }, [reload])

  const kinds = useMemo(() => [...new Set(report?.issues.map((i) => i.kind))].sort(), [report])
  const rows = report?.issues.filter((i) => (!kind || i.kind === kind) && (!severity || i.severity === severity)) ?? []

  return <>
    <h1 className="ad-h1">SEO report</h1>
    <p className="ad-muted">Rule-based checks on published pages: titles, descriptions, image alt text, thin content, duplicate titles and expired jobs.
      They are guides; fixing them improves search snippets but does not guarantee rankings.</p>
    {error && <p className="ad-error" role="alert">{error}</p>}
    {report && <>
      <div className="ad-seo-summary">
        <p><strong>{report.errors}</strong> to fix</p>
        <p><strong>{report.warnings}</strong> to improve</p>
        <p className="ad-muted">Checked {when(report.generated_at)} <button type="button" className="ad-btn" onClick={() => setReload((n) => n + 1)}>Check again</button></p>
      </div>
      <div className="ad-filters">
        <select value={severity} onChange={(e) => setSeverity(e.target.value)} aria-label="Filter by severity">
          <option value="">All issues</option><option value="error">To fix</option><option value="warning">To improve</option>
        </select>
        <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Filter by page type">
          <option value="">All page types</option>{kinds.map((k) => <option key={k}>{k}</option>)}
        </select>
      </div>
      <div className="ad-tablewrap">
        <table className="ad-table">
          <thead><tr><th>Severity</th><th>Page type</th><th>Page</th><th>Problem</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {rows.map((issue, index) => <tr key={`${issue.kind}-${issue.id}-${index}`}>
              <td><span className={`ad-badge ${issue.severity === 'error' ? 'st-failed' : 'st-new'}`}>{issue.severity === 'error' ? 'Fix' : 'Improve'}</span></td>
              <td>{issue.kind}</td>
              <td>{issue.title}</td>
              <td>{issue.problem}</td>
              <td className="nowrap"><Link className="ad-btn" to={issue.edit}>Edit</Link></td>
            </tr>)}
            {rows.length === 0 && <tr><td colSpan={5} className="ad-muted">{report.issues.length ? 'No issues match these filters.' : 'No issues found on published pages.'}</td></tr>}
          </tbody>
        </table>
      </div>
    </>}
    {!report && !error && <p role="status">Checking published pages…</p>}
  </>
}
