import { useEffect, useState } from 'react'
import './student-placements.css'

const careerSteps = [
  { title: 'Profile Building', points: ['Strong ATS-friendly resume', 'Optimise your LinkedIn profile'] },
  { title: 'Mock Interviews', points: ['Technical mock interviews', 'Interview question strategy'] },
  { title: 'Right Opportunity', points: ['Internship mapping', 'Interview scheduling support'] },
]

const certificates = [1, 2, 3, 4]
const support = [
  ['github', 'GitHub Profile'], ['linkedin', 'LinkedIn Profile'], ['resume', 'Resume Writing'],
  ['skills', 'Soft Skills'], ['interview', 'Interview Preparation'], ['projects', 'Live Projects'],
]

function SupportIcon({ name }: { name: string }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false" {...common}>
    {name === 'github' && <><path d="M9 19c-4 1-4-2-6-2m12 4v-3.5a3 3 0 0 0-1-2.5c3 0 6-1.5 6-6a4.5 4.5 0 0 0-1.2-3 4.2 4.2 0 0 0-.1-3s-1-.3-3.3 1.2a11.5 11.5 0 0 0-6 0C6.1 3.7 5.1 4 5.1 4a4.2 4.2 0 0 0-.1 3 4.5 4.5 0 0 0-1.2 3c0 4.5 3 6 6 6a3 3 0 0 0-1 2.5V21"/></>}
    {name === 'linkedin' && <><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 11v6M8 7.5v.01M12 17v-6M12 13c0-2 4-2.5 4 0v4"/></>}
    {name === 'resume' && <><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/></>}
    {name === 'skills' && <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z"/></>}
    {name === 'interview' && <><path d="M21 11.5a7.5 7.5 0 0 1-7.5 7.5H7l-4 2v-7.5A7.5 7.5 0 0 1 10.5 6h3A7.5 7.5 0 0 1 21 11.5Z"/><path d="M8 12h8M8 15h5"/></>}
    {name === 'projects' && <><path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/></>}
  </svg>
}

export function StudentPlacements() {
  const [activeCertificate, setActiveCertificate] = useState(0)
  const [isCarouselHovered, setIsCarouselHovered] = useState(false)

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion || isCarouselHovered) return

    const timer = window.setInterval(() => {
      setActiveCertificate(current => (current + 1) % certificates.length)
    }, 3000)
    return () => window.clearInterval(timer)
  }, [isCarouselHovered])

  return <section className="placement-journey" id="career-support" aria-label="Placement and career support">
    <div className="placement-steps">
      <h2>Our 3 Steps <small>Recruitment Process</small></h2>
      <ol>{careerSteps.map((step, index) => <li key={step.title}>
        <h3>{step.title}</h3>
        <ul>{step.points.map(point => <li key={point}><span aria-hidden="true">✓</span>{point}</li>)}</ul>
        <span className="placement-step-number" aria-hidden="true">0{index + 1}</span>
      </li>)}</ol>
    </div>

    <div className="placement-showcase" aria-label="Learner placement stories">
      <div
        className="placement-stage"
        aria-roledescription="carousel"
        aria-live="off"
        onMouseEnter={() => setIsCarouselHovered(true)}
        onMouseLeave={() => setIsCarouselHovered(false)}
      >
        {certificates.map((certificate, index) => {
          const offset = (index - activeCertificate + certificates.length) % certificates.length
          const position = offset === 0 ? 'active' : offset === 1 ? 'next' : offset === certificates.length - 1 ? 'previous' : 'hidden'
          return <article className={`placement-story placement-story-${position}`} key={certificate} aria-hidden={position === 'hidden'}>
            <img
              src={`/assets/placement-certificates/placement-${certificate}.jpeg`}
              alt={`Coding Hubs learner placement certificate ${certificate}`}
              loading={certificate <= 3 ? 'eager' : 'lazy'}
              draggable="false"
            />
          </article>
        })}
      </div>
      <div className="placement-pagination" role="group" aria-label="Choose a placement story">
        {certificates.map((certificate, index) => <button
          key={certificate}
          type="button"
          aria-label={`Show placement certificate ${certificate}`}
          aria-pressed={activeCertificate === index}
          onClick={() => setActiveCertificate(index)}
        />)}
      </div>
    </div>

    <div className="placement-support">
      <h2>Beyond Courses:</h2>
      <p className="placement-support-sub">Additional Support We Provide</p>
      <ul>{support.map(([icon, title]) => <li key={title}>
        <span><SupportIcon name={icon} /></span><strong>{title}</strong>
      </li>)}</ul>
    </div>
  </section>
}
