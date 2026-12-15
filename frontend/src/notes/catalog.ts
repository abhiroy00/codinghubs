import catalog from './catalog.json'
import authored from './authored.json'
import { SITE_URL } from '../locations/registry'
import { LOGO_URL, ORG_ID, organizationNode, type PageMeta } from '../seo/site'
import { noteDescription, notePath, noteTitle } from './article'

// Imported notebooks first, then notebooks written in-house (notes-authored/, built by scripts/build-authored-notes.mjs).
export const NOTE_SUBJECTS = [...catalog, ...authored]
export type NoteSubject = (typeof NOTE_SUBJECTS)[number]
export type NoteTopic = NoteSubject['topics'][number]
export type NoteArticle = NoteTopic & { subject: string; html: string; wordCount: number }
export const NOTE_COUNT = NOTE_SUBJECTS.reduce((count, subject) => count + subject.topics.length, 0)

/** Reading time at 220 words a minute, the same rate the reader shows. */
export const readMinutes = (wordCount: number) => Math.max(1, Math.ceil(wordCount / 220))
export const subjectMinutes = (subject: NoteSubject) => subject.topics.reduce((total, topic) => total + readMinutes(topic.wordCount), 0)

export type NoteSection = { number: number; title: string; topics: { topic: NoteTopic; number: number }[] }
/** The notebook's chapters from the source site, in topic order; a notebook without chapters is one group. */
export function subjectSections(subject: NoteSubject): NoteSection[] {
  const chapters: { title: string; count: number }[] = subject.sections.length ? subject.sections : [{ title: `${subject.title} topics`, count: subject.topics.length }]
  let start = 0
  return chapters.map((chapter, index) => {
    const topics = subject.topics.slice(start, start + chapter.count).map((topic, offset) => ({ topic, number: start + offset + 1 }))
    start += chapter.count
    return { number: index + 1, title: chapter.title, topics }
  })
}

/** True when a note is published in the catalog, so a link to it has a page. */
export const isPublishedNote = (subject: string, topic: string) =>
  NOTE_SUBJECTS.some(item => item.slug === subject && item.topics.some(entry => entry.slug === topic))

/**
 * Metadata for the library, a subject notebook or a single note. A note's description uses its article HTML when
 * available (always at build time); without it, the summary alone is extended with a generic sentence.
 */
export function notesMeta(subject?: NoteSubject, topic?: NoteTopic, html = ''): PageMeta {
  const image = subject?.slug === 'python-full-stack' ? `${SITE_URL}/notes-covers/python-full-stack.webp` : LOGO_URL
  if (subject && topic) {
    const path = notePath(subject.slug, topic.slug)
    const url = `${SITE_URL}${path}`
    const description = noteDescription(topic.description, html, subject.title)
    // Two notes in a notebook can share a name; the later one's page title adds its note number to stay unique.
    const index = subject.topics.indexOf(topic)
    const repeated = subject.topics.slice(0, index).some(other => other.title === topic.title)
    return {
      path,
      title: noteTitle(repeated ? `${topic.title} (Note ${index + 1})` : topic.title, subject.title),
      description,
      image,
      indexable: true,
      jsonLd: { '@context': 'https://schema.org', '@graph': [
        organizationNode(),
        { '@type': 'TechArticle', '@id': `${url}#article`, headline: topic.title, description, url, mainEntityOfPage: url, image,
          inLanguage: 'en-IN', isAccessibleForFree: true, wordCount: topic.wordCount, about: subject.title,
          author: { '@id': ORG_ID }, publisher: { '@id': ORG_ID } },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Notes', item: `${SITE_URL}/notes/` },
          { '@type': 'ListItem', position: 3, name: `${subject.title} Notes`, item: `${SITE_URL}/notes/${subject.slug}/` },
          { '@type': 'ListItem', position: 4, name: topic.title, item: url },
        ] },
      ] },
    }
  }
  return {
    path: subject ? `/notes/${subject.slug}/` : '/notes/',
    title: subject ? `${subject.title} Notes & Tutorials | Coding Hubs` : 'Free Programming & AI Notes Library | Coding Hubs',
    description: subject
      ? `Read ${subject.topics.length} free ${subject.title} notes from Coding Hubs. Search topics and explore practical explanations and code examples in your subject notebook.`
      : `Explore ${NOTE_COUNT.toLocaleString('en-IN')} free notes across Python, SQL, AI, HTML and more. Open a subject notebook, find a topic and keep learning with Coding Hubs.`,
    image,
    indexable: true,
    jsonLd: { '@context': 'https://schema.org', '@graph': [organizationNode()] },
  }
}
