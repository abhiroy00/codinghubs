import type { PROGRAMS } from './data'
import { HeroVideo } from '../components/HeroVideo'

export function InternshipHero({ program, duration }: { program?: typeof PROGRAMS[number]; duration: string }) {
  return <header className="ip-hero hv-host" aria-labelledby="internship-heading">
    <HeroVideo clip="internship" />
    <p className="ip-eyebrow">INTERNSHIPS · DELHI + REMOTE</p>
    <h1 id="internship-heading">Learn the craft.<br /><span>Build real work.</span></h1>
    <p className="ip-hero-lead">A mentor-guided internship in AI, full stack, data, cloud or frontend. Practise on focused projects and leave with work you can explain.</p>
    <ul className="ip-hero-points" aria-label="Internship highlights">
      <li>Real project practice</li>
      <li>Mentor feedback</li>
      <li>Remote or hybrid options</li>
      <li>Verified completion certificate</li>
    </ul>
    <div className="ip-hero-actions">
      <a className="ip-btn ip-btn-primary" href="#apply">Apply for internship <span aria-hidden="true">↗</span></a>
      <a className="ip-btn ip-btn-secondary" href="#projects">Explore project work <span aria-hidden="true">↓</span></a>
    </div>
    <p className="ip-hero-duration">Usually 2–3 months · {program ? `${program.name} selected` : 'Choose a track that fits your goals'}{program ? ` · ${duration} months preferred` : ''}</p>
  </header>
}
