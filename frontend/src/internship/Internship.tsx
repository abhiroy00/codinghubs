import { useState } from "react";
import { Link } from "react-router-dom";
import { PageFrame } from "../content-pages/shared";
import { FsIcon } from "../pages/free-session/icons";
import { pageSeo } from "../seo/site";
import { useSeo } from "../seo/useSeo";
import { BENEFITS, FAQS, PROGRAMS, PROJECT_DIRECTIONS, TECHNOLOGIES } from "./data";
import { PROJECTS } from "../data/projects";
import { INTERNSHIP_META } from "./seo";
import { Reveal } from "../components/ui";
import { InternshipHero } from './InternshipHero';
import { ProgramExplorer } from './ProgramExplorer';
import { TrainingJourney } from './TrainingJourney';
import { SectionNav } from './SectionNav';
import { ApplyForm } from './ApplyForm';
import "./internship.css";

const SEO = pageSeo(INTERNSHIP_META);

export function Internship() {
  useSeo(SEO);
  const [selected, setSelected] = useState("");
  const [duration] = useState("3");
  const program = PROGRAMS.find((p) => p.slug === selected);

  function choose(slug: string) {
    setSelected(slug);
    document.getElementById("apply")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    document.getElementById("ip-program")?.focus({ preventScroll: true });
  }

  return (
    <PageFrame wide>
      <div className="ip">
        <InternshipHero program={program} duration={duration} />
        <SectionNav />

        <section className="ip-section ip-partner" id="partner" aria-labelledby="ip-partner-title">
          <div><p className="ip-eyebrow">LEARNING WITH INDUSTRY CONTEXT</p><h2 id="ip-partner-title">A programme shaped by <em>real product work.</em></h2></div>
          <div><p>Coding Hubs School of AI works with <strong>Innovative AI Solutions</strong> to bring practical technology workflows and mentor guidance into the learning experience.</p><a className="ip-text-link" href="https://innovativeais.com" target="_blank" rel="noopener noreferrer">Meet our technology partner <span aria-hidden="true">↗</span></a></div>
        </section>

        <section className="ip-proof-strip" aria-label="Coding Hubs outcomes">
          <div><strong>5,000+</strong><span>learners trained</span></div>
          <div><strong>500+</strong><span>industry projects</span></div>
          <div><strong>100%</strong><span>placement support</span></div>
          <div><strong>₹34 LPA</strong><span>highest package reported</span></div>
          <p>Figures shown by the programme provider; outcomes vary by learner and role. Placement support does not guarantee a job.</p>
        </section>

        <section className="ip-section" id="projects" aria-labelledby="ip-projects-title">
          <div className="ip-section-heading"><div><p className="ip-eyebrow">BUILD A BODY OF WORK</p><h2 id="ip-projects-title">Start with a problem.<br /><em>Make something useful.</em></h2></div><p className="ip-intro">Your mentor will help shape a suitable project around your track, starting level and training plan.</p></div>
          <div className="ip-project-directions">{PROJECT_DIRECTIONS.map((item, index) => <article className="ip-direction-card" key={item.title}><span className="ip-direction-icon" aria-hidden="true"><FsIcon id="i-monitor" /></span><span className="ip-direction-number" aria-hidden="true">0{index + 1}</span><span>{item.category}</span><h3>{item.title}</h3><p>{item.description}</p><ul className="ip-direction-tags" aria-label={`${item.title} highlights`}>{item.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul></article>)}</div>
          <div className="ip-portfolio-heading"><div><p className="ip-eyebrow">SELECTED PARTNER PORTFOLIO</p><h3>Examples from our wider delivery work</h3></div><Link to="/projects" className="ip-text-link">Explore all projects <span aria-hidden="true">↗</span></Link></div>
          <div className="ip-project-portfolio">{PROJECTS.slice(0, 6).map((project, index) => <article className="ip-portfolio-card" key={project.name}>
            <img src={`/assets/our-work/${project.image}.webp`} alt={`${project.name} project preview`} width="800" height="500" loading={index < 3 ? 'eager' : 'lazy'} decoding="async" />
            <div><span>{project.category}</span><h3>{project.name}</h3><p>{project.summary}</p>{project.href && <a href={project.href} target="_blank" rel="noopener noreferrer">View project <span aria-hidden="true">↗</span></a>}</div>
          </article>)}</div>
          <p className="ip-caption">These examples show the kinds of products our wider partner network works on. They are not presented as internship deliverables.</p>
        </section>

        <TrainingJourney />
        <ProgramExplorer selected={selected} onSelect={setSelected} onApply={choose} />

        <section className="ip-section ip-tech-section" id="tools" aria-labelledby="ip-tools-title">
          <div className="ip-section-heading"><div><p className="ip-eyebrow">TOOLS & TECHNOLOGIES</p><h2 id="ip-tools-title">Learn tools <em>by using them.</em></h2></div><p className="ip-intro">The technologies used depend on your track, project scope and the plan agreed with your mentor.</p></div>
          <ul className="ip-tech-list">{TECHNOLOGIES.map(tool => <li key={tool.name}><span className="ip-tech-badge" style={{ background: tool.color }} aria-hidden="true">{tool.short}</span><span>{tool.name}</span></li>)}</ul>
        </section>

        <section className="ip-section ip-benefits-section" id="benefits" aria-labelledby="ip-benefits-title">
          <div className="ip-benefits-heading"><h2 id="ip-benefits-title">Internship Benefits</h2><span className="ip-benefits-rule" aria-hidden="true" /></div>
          <div className="ip-benefit-grid">{BENEFITS.map((item, index) => <article className="ip-benefit-card" key={item.title}><span className="ip-benefit-icon" aria-hidden="true"><svg className="ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="6" /><path d="m9 12.5-1.5 7.5 4.5-2.5 4.5 2.5-1.5-7.5" /></svg></span><span aria-hidden="true">0{index + 1}</span><h3>{item.title}</h3><p>{item.text}</p></article>)}</div>
        </section>

        <section className="ip-section ip-certificate" id="certificate" aria-labelledby="ip-certificate-title">
          <div><p className="ip-eyebrow">RECOGNISE WHAT YOU COMPLETE</p><h2 id="ip-certificate-title">A certificate backed by <em>your work.</em></h2><p>Learners who complete the agreed attendance and evaluation requirements can receive programme completion documentation. Confirm the exact criteria and verification details with the team before starting.</p><a className="ip-btn" href="#apply">Ask about certificate requirements <span aria-hidden="true">↗</span></a></div>
          <img src="/assets/certificate-of-completion.jpg" alt="Sample Coding Hubs certificate of completion" width="1200" height="848" loading="lazy" />
        </section>

        <section className="ip-section ip-overview" id="eligibility" aria-label="Eligibility and training details">
          <Reveal className="ip-eligibility"><p className="ip-eyebrow">WHO CAN ENQUIRE</p><h2>For college students.<br /><span>For fresh beginnings.</span></h2><ul className="ip-degree-list" aria-label="Education backgrounds"><li>B.Tech / BE</li><li>BCA / MCA</li><li>B.Sc / M.Sc</li><li>Diploma &amp; final-year</li><li>Recent graduates</li><li>Career changers</li></ul><p>Starting requirements depend on your chosen track. Learners from other backgrounds can ask about foundation options.</p></Reveal>
          <Reveal className="ip-learning"><p className="ip-eyebrow">BEFORE YOU BEGIN</p><h2>A clear agreement.<br />From day one.</h2><ol className="ip-training-steps"><li><strong>Training terms</strong><span>Confirm learning mode, fees or stipend, schedule and batch availability.</span></li><li><strong>Scope of your work</strong><span>Discuss your starting level, practice tasks and project expectations.</span></li><li><strong>Completion requirements</strong><span>Check attendance, evaluation and any college documentation you need.</span></li></ol></Reveal>
        </section>

        <section className="ip-section ip-apply-section" id="apply" aria-labelledby="ip-apply-title">
          <ApplyForm selected={selected} onSelect={setSelected} />
        </section>

        <section className="ip-section ip-faq-section" id="faq" aria-labelledby="ip-faq-title"><div className="ip-section-heading"><div><p className="ip-eyebrow">A FEW THINGS TO KNOW</p><h2 id="ip-faq-title">Clear answers.<br /><span>Before you apply.</span></h2></div><Link to="/courses/" className="ip-text-link">Explore all courses <span aria-hidden="true">↗</span></Link></div><div className="ip-faqs">{FAQS.map(([q, a], index) => <details key={q}><summary><span className="ip-faq-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><span>{q}</span></summary><p>{a}</p></details>)}</div></section>
      </div>
    </PageFrame>
  );
}
