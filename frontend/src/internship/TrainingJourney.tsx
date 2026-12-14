import { useState, type KeyboardEvent } from 'react'
import { TRAINING_STAGES } from './data'

export function TrainingJourney() {
  const [active, setActive] = useState(0)
  const stage = TRAINING_STAGES[active]
  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number
    if (event.key === 'ArrowRight') next = (index + 1) % TRAINING_STAGES.length
    else if (event.key === 'ArrowLeft') next = (index + TRAINING_STAGES.length - 1) % TRAINING_STAGES.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = TRAINING_STAGES.length - 1
    else return
    event.preventDefault()
    setActive(next)
    document.getElementById(`ip-stage-${next}`)?.focus()
  }
  return <section className="ip-section ip-journey" id="curriculum" aria-labelledby="ip-journey-title">
    <div className="ip-section-heading"><div><p className="ip-eyebrow">A SIX-STEP LEARNING JOURNEY</p><h2 id="ip-journey-title">Understanding comes first.<br /><em>The building follows.</em></h2></div><p className="ip-intro">Explore six stages of practical learning. Your pace and project scope depend on the training plan agreed with your mentor.</p></div>
    <div className="ip-journey-tabs" role="tablist" aria-label="Training stages">{TRAINING_STAGES.map((item, index) => <button key={item.label} type="button" role="tab" id={`ip-stage-${index}`} aria-selected={active === index} aria-controls="ip-stage-panel" tabIndex={active === index ? 0 : -1} onClick={() => setActive(index)} onKeyDown={event => navigate(event, index)}><span>{String(index + 1).padStart(2, '0')}</span>{item.label}<span className="ip-stage-dot" aria-hidden="true" /></button>)}</div>
    <div className="ip-journey-panel" role="tabpanel" id="ip-stage-panel" aria-labelledby={`ip-stage-${active}`} tabIndex={0}>
      <span className="ip-stage-number" aria-hidden="true">{String(active + 1).padStart(2, '0')}</span>
      <div key={stage.label} className="ip-stage-copy"><p className="ip-eyebrow">{stage.label.toUpperCase()}</p><h3>{stage.title}</h3><p>{stage.description}</p></div>
      <ul>{stage.items.map(item => <li key={item}><span aria-hidden="true">✓</span>{item}</li>)}</ul>
    </div>
  </section>
}
