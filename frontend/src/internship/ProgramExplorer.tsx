import { useState } from 'react'
import { PROGRAMS, PROGRAM_DETAILS } from './data'
import { FsIcon } from '../pages/free-session/icons'

const FILTERS = [
  { label: 'All tracks', categories: [] },
  { label: 'Development', categories: ['Development'] },
  { label: 'Data & AI', categories: ['Analytics', 'Data science', 'Artificial intelligence'] },
  { label: 'Cloud & security', categories: ['Cloud & operations', 'Security'] },
]

export function ProgramExplorer({ selected, onSelect, onApply }: { selected: string; onSelect: (slug: string) => void; onApply: (slug: string) => void }) {
  const [filter, setFilter] = useState('All tracks')
  const [query, setQuery] = useState('')
  const categories = FILTERS.find(item => item.label === filter)!.categories
  const visible = PROGRAMS.filter(p => (!categories.length || categories.includes(p.category)) && `${p.name} ${p.skills.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()))
  const active = PROGRAMS.find(p => p.slug === selected) ?? PROGRAMS[0]
  const detail = PROGRAM_DETAILS[active.slug]
  function explore(slug: string) {
    onSelect(slug)
    if (window.matchMedia('(max-width: 600px)').matches) {
      document.getElementById('ip-track-details')?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start',
      })
    }
  }
  return <section className="ip-section" id="programs" aria-labelledby="ip-programs-title">
    <div className="ip-section-heading"><div><p className="ip-eyebrow">01 / FIND YOUR DIRECTION</p><h2 id="ip-programs-title">Different interests.<br /><em>A place to begin.</em></h2></div><p className="ip-intro">Explore a track to see its focus and a project idea. We’ll confirm the scope, level and availability together.</p></div>
    <div className="ip-explorer-tools">
      <div className="ip-filter-list" role="group" aria-label="Filter by area">{FILTERS.map(item => <button type="button" key={item.label} aria-pressed={filter === item.label} onClick={() => setFilter(item.label)}>{item.label}</button>)}</div>
      <label className="ip-search"><span className="ip-sr-only">Find a technology</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Python, AI, SQL…" /></label>
    </div>
    <div className="ip-explorer">
      <div className="ip-track-list"><p className="ip-result-count" role="status">{visible.length} of {PROGRAMS.length} tracks <span>Explore a technology →</span></p>
        {visible.map(p => <button className={`ip-track${active.slug === p.slug ? ' is-active' : ''}`} type="button" key={p.slug} onClick={() => explore(p.slug)} aria-pressed={active.slug === p.slug} aria-label={`Explore ${p.name}`} aria-controls="ip-track-details">
          <span className="ip-track-number" aria-hidden="true">{String(PROGRAMS.indexOf(p) + 1).padStart(2, '0')}</span><span className="ip-track-name"><strong>{p.name}</strong><span>{p.skills.join(' · ')}</span></span><span className="ip-track-arrow" aria-hidden="true">↗</span>
        </button>)}
        {!visible.length && <div className="ip-empty"><h3>No matching programs.</h3><p>Try another technology or browse all eight tracks.</p><button type="button" className="ip-text-link" onClick={() => { setQuery(''); setFilter('All tracks') }}>Reset filters</button></div>}
      </div>
      <aside className="ip-track-details" id="ip-track-details" aria-label="Program details">
        <div className="ip-track-detail-top"><span className="ip-eyebrow">A CLOSER LOOK</span><FsIcon id={active.icon} /></div>
        <div key={active.slug} className="ip-detail-content"><p className="ip-track-category">{active.category}</p><h3>{active.name}</h3><p>{detail.focus}</p><div className="ip-project-note"><span>PROJECT IDEA TO DISCUSS</span><p>{detail.project}</p></div><p className="ip-preparation"><strong>Where to start</strong>{detail.preparation}</p></div>
        <button className="ip-btn" type="button" onClick={() => onApply(active.slug)}>Use this track <span aria-hidden="true">↗</span></button>
        <p className="ip-caption">An example direction. Your training plan is confirmed with the team.</p>
      </aside>
    </div>
  </section>
}
