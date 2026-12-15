import type { NoteArticle } from './catalog'

/**
 * Note articles by `subject/topic`. The prerender fills it before rendering a note page, and the browser fills it
 * before the first render of a directly visited note, so the reader shows the article immediately in both cases.
 */
const articles = new Map<string, NoteArticle>()
const requests = new Map<string, Promise<NoteArticle>>()
const keyOf = (subject: string, topic: string) => `${subject}/${topic}`

export const cachedNoteArticle = (subject: string, topic: string) => articles.get(keyOf(subject, topic))

export function primeNoteArticle(article: NoteArticle) {
  articles.set(keyOf(article.subject, article.slug), article)
}

export function loadNoteArticle(subject: string, topic: string): Promise<NoteArticle> {
  const key = keyOf(subject, topic)
  const cached = articles.get(key)
  if (cached) return Promise.resolve(cached)
  let request = requests.get(key)
  if (!request) {
    request = fetch(`/notes-content/${subject}/${topic}.json`, import.meta.env.DEV ? { cache: 'no-store' } : undefined)
      .then(response => {
        if (!response.ok) throw new Error('Unavailable')
        return response.json() as Promise<NoteArticle>
      })
      .then(data => {
        if (data.slug !== topic || data.subject !== subject || typeof data.html !== 'string') throw new Error('Invalid note')
        articles.set(key, data)
        return data
      })
      .finally(() => requests.delete(key))
    requests.set(key, request)
  }
  return request
}
