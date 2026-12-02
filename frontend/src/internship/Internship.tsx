import { useState } from "react";
import { Link } from "react-router-dom";
import { PageFrame } from "../content-pages/shared";
import { FsIcon } from "../pages/free-session/icons";
import { pageSeo } from "../seo/site";
import { useSeo } from "../seo/useSeo";
import { HEAD_OFFICE } from "../locations/registry";
import { useRegisterPopup } from "../lib/register-popup";
import { PROGRAMS, FAQS } from "./data";
import { ApplyLink, Breadcrumb } from "./shared";
import { INTERNSHIP_META } from "./seo";
import { INSTITUTE } from "../pages/free-session/data";
import { Reveal } from "../components/ui";
import { InternshipHero } from './InternshipHero';
import { ProgramExplorer } from './ProgramExplorer';
import { TrainingJourney } from './TrainingJourney';
import { SectionNav } from './SectionNav';
import "./internship.css";

const SEO = pageSeo(INTERNSHIP_META);
export function Internship() {
  useSeo(SEO);
  const popup = useRegisterPopup();
  const [selected, setSelected] = useState("");
  const [duration, setDuration] = useState("3");
  const program = PROGRAMS.find((p) => p.slug === selected);
  function choose(slug: string) {
    setSelected(slug);
    document.getElementById("apply")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
    document.getElementById("ip-program")?.focus({ preventScroll: true });
  }
  return (
    <PageFrame wide>
      <div className="ip">
        <Breadcrumb />
        <InternshipHero program={program} duration={duration} />
        <SectionNav />
        <ProgramExplorer selected={selected} onSelect={setSelected} onApply={choose} />
        <TrainingJourney />
        <section
          className="ip-section ip-overview"
          id="eligibility"
          aria-label="Eligibility and training focus"
        >
          <Reveal className="ip-eligibility">
            <p className="ip-eyebrow">03 / FIND YOUR FIT</p>
            <h2>
              For college students.
              <br />
              <span>For fresh beginnings.</span>
            </h2>
            <ul className="ip-degree-list" aria-label="Education backgrounds">
              <li>B.Tech / BE</li>
              <li>BCA / MCA</li>
              <li>B.Sc / M.Sc</li>
              <li>Diploma &amp; final-year</li>
              <li>Fresh graduates</li>
            </ul>
            <p>
              Entry requirements depend on your chosen technology. Learners from
              other backgrounds can discuss foundation options.
            </p>
          </Reveal>
          <Reveal className="ip-learning ui-tone-dark">
            <p className="ip-eyebrow">BEFORE YOU BEGIN</p>
            <h2>
              A clear agreement.
              <br />
              From day one.
            </h2>
            <ol className="ip-training-steps">
              <li>
                <strong>The training terms</strong>
                <span>Confirm the learning mode, fees or stipend, and batch availability.</span>
              </li>
              <li>
                <strong>The scope of your work</strong>
                <span>Discuss your starting level, exercises and project expectations.</span>
              </li>
              <li>
                <strong>The completion requirements</strong>
                <span>Check attendance, evaluation and any college documentation you need.</span>
              </li>
            </ol>
          </Reveal>
        </section>
        <section
          className="ip-section"
          id="apply"
          aria-labelledby="ip-enquiry-title"
        >
          <div className="ip-enquiry">
            <div className="ip-enquiry-copy">
              <p className="ip-eyebrow">04 / TAKE THE NEXT STEP</p>
              <h2 id="ip-enquiry-title">
                Let’s talk about
                <br />
                <span>your training.</span>
              </h2>
              <p>
                Tell us what you want to learn. We’ll help you check the
                prerequisites, batches and training details.
              </p>
              <div className="ip-location">
                <span className="ip-location-icon" aria-hidden="true">
                  <FsIcon id="i-map" />
                </span>
                <div>
                  <strong>Coding Hubs School of AI</strong>
                  <p>{HEAD_OFFICE.line}</p>
                  <a href={INSTITUTE.phoneHref}>{INSTITUTE.phone}</a>
                </div>
              </div>
            </div>
            <div className="ip-enquiry-controls">
              <div className="ip-enquiry-step">
                <span aria-hidden="true">01</span>
                <label htmlFor="ip-program">Choose your technology</label>
              </div>
              <select
                id="ip-program"
                aria-label="Preferred program"
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
              >
                <option value="">Help me choose a program</option>
                {PROGRAMS.map((p) => (
                  <option value={p.slug} key={p.slug}>
                    {p.name}
                  </option>
                ))}
              </select>
              <div className="ip-enquiry-step ip-duration-label">
                <span aria-hidden="true">02</span>
                <span className="ip-control-label">
                  Pick your preferred duration
                </span>
              </div>
              <div
                className="ip-duration-tabs"
                role="group"
                aria-label="Preferred duration"
              >
                {["3", "6", "12"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={duration === d}
                    aria-label={`${d} months`}
                    onClick={() => setDuration(d)}
                  >
                    <strong>{d}</strong>
                    <span>months</span>
                    <span className="ip-duration-check" aria-hidden="true">
                      {duration === d ? "✓" : "○"}
                    </span>
                  </button>
                ))}
              </div>
              <div className="ip-enquiry-summary" aria-label="Training enquiry summary" aria-live="polite">
                <span>YOUR TRAINING ENQUIRY</span>
                <strong>{program?.name ?? "Help choosing a program"}</strong>
                <span>{duration}-month preference</span>
              </div>
              <p className="ip-duration-guide">{duration === '3' ? 'A focused start: discuss the foundations and a manageable project scope.' : duration === '6' ? 'More time to practise: discuss milestones and a project that builds on your skills.' : 'A longer plan: discuss availability, learning milestones and how progress will be reviewed.'}</p>
              <div className="ip-actions">
                <button
                  className="ip-btn"
                  type="button"
                  onClick={() =>
                    popup.openEnrollment(
                      `Industrial training: ${program?.name ?? "Program guidance"} — ${duration} months`,
                    )
                  }
                >
                  Apply for training <span aria-hidden="true">↗</span>
                </button>
                <ApplyLink
                  program={program?.name ?? "industrial internship training"}
                  duration={duration}
                  label="WhatsApp enquiry"
                  secondary
                />
              </div>
              <p className="ip-note">
                The team confirms batches, learning mode, fees or stipend, and
                completion requirements before enrollment.
              </p>
            </div>
          </div>
        </section>
        <section className="ip-section ip-faq-section" id="faq">
          <div className="ip-section-heading">
            <div>
              <p className="ip-eyebrow">A FEW THINGS TO KNOW</p>
              <h2>
                Clear answers.
                <br />
                <span>Before you apply.</span>
              </h2>
            </div>
            <Link to="/courses/" className="ip-text-link">
              Explore all courses <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <div className="ip-faqs">
            {FAQS.map(([q, a], index) => (
              <details key={q}>
                <summary>
                  <span className="ip-faq-number" aria-hidden="true">
                    0{index + 1}
                  </span>
                  <span>{q}</span>
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </PageFrame>
  );
}
