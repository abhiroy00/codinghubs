import type { PROGRAMS } from './data'
import { HeroVideo } from '../components/HeroVideo'
import { RobotAnimation } from '../components/RobotAnimation'
import '../learning/course-showcase.css'

export function InternshipHero({ program, duration }: { program?: typeof PROGRAMS[number]; duration: string }) {
  return <header id="ip-banner" className="csx-hero csx-hero-robot hv-host ip-course-banner" aria-labelledby="internship-heading">
    <HeroVideo clip="courses" />
    <div className="csx-aurora" aria-hidden="true"><span className="a1" /><span className="a2" /><span className="a3" /></div>
    <div className="csx-hero-copy">
      <p className="csx-kicker">Practical training · Delhi</p>
      <h1 id="internship-heading"><span>Industrial Internship &amp; Training</span><span>Learn it. <em>Build it.</em></span></h1>
      <p className="csx-lead">Explore technology training for college students and freshers. Find your starting point, practise with purpose and discuss a program that fits your goals.</p>
      <div className="csx-hero-actions">
        <a className="ui-btn ui-btn-primary" href="#programs">Find your track <span aria-hidden="true">↗</span></a>
        <a className="ui-btn ui-btn-ghost" href="#apply">Talk to our team <span aria-hidden="true">→</span></a>
      </div>
      <ul className="csx-strip" aria-label="Training overview"><li>8 technology tracks</li><li>3 / 6 / 12-month preferences</li><li>NSP · Pitampura · Delhi</li></ul>
      {program && <p className="ip-banner-selection">Your preference: <strong>{program.name}</strong> · {duration} months</p>}
    </div>
    <RobotAnimation className="csx-robot" />
  </header>
}
