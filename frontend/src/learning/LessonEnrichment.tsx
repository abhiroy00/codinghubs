import type { LessonEnrichment as Enrichment } from './genai-content'

/** Text lives with the authored course content, including the visible FAQ used by JSON-LD. */
export function LessonEnrichment({ content:e }:{ content:Enrichment }) {
  return <div className="lesson-enrichment"><p>{e.intro}</p>
    {e.sections.map(s=><section key={s.heading}><h3>{s.heading}</h3>{s.paragraphs.map(p=><p key={p}>{p}</p>)}</section>)}
    {e.code&&<><h3>Worked Python example</h3><pre><code>{e.code}</code></pre><h4>Expected output</h4><pre>{e.expected}</pre><ol>{e.walkthrough?.map(step=><li key={step}>{step}</li>)}</ol></>}
    <h3>Common mistakes and interview tips</h3>{e.common_mistakes.map(p=><p key={p}>{p}</p>)}
    {e.interview&&<section><h3>Interview questions and model answers</h3>{e.interview.map(q=><article key={q.question}><h4>{q.question}</h4><p>{q.answer}</p></article>)}</section>}
    <section id="lesson-faq"><h3>Frequently asked questions</h3>{e.faqs.map(q=><article key={q.question}><h4>{q.question}</h4><p>{q.answer}</p></article>)}</section>
    <h3>Key takeaways</h3><ul>{e.takeaways.map(t=><li key={t}>{t}</li>)}</ul>
    <h3>Technical references</h3><ul>{e.references.map(r=><li key={r.url}><a href={r.url} rel="noreferrer">{r.title}</a></li>)}</ul>
    {e.related_topics&&<nav aria-label="Related lesson topics"><h3>Related topics</h3><ul>{e.related_topics.map(r=><li key={r.href}><a href={r.href}>{r.label}</a></li>)}</ul></nav>}
  </div>
}
