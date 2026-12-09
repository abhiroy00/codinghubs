import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { trackPath } from '../lib/nav'
import { trackContentView } from '../lib/analytics'

function restoringDocument() {
  const [load] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  return load?.type === 'reload' || load?.type === 'back_forward'
}

/**
 * Scroll behaviour for every route: a new page opens at the top, and Back / Forward returns to the exact
 * place the visitor was (the browser's own restoration is off because pages are rendered after they load).
 */
export function ScrollManager() {
  const { key: entry, pathname, hash } = useLocation()
  // Every page opened directly shares the entry key "default", so the path keeps their positions apart.
  const key = `${entry}:${pathname}`
  const type = useNavigationType()
  const lastPath = useRef(pathname)
  // Still on the entry the document opened with (effects can run twice for it in development).
  const firstEntry = useRef(entry)
  const moved = useRef(false)

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  }, [])

  useEffect(() => {
    const save = () => {
      try {
        sessionStorage.setItem(`sy:${key}`, String(Math.round(window.scrollY)))
      } catch {
        /* storage blocked: Back simply opens at the top */
      }
    }
    window.addEventListener('scroll', save, { passive: true })
    return () => window.removeEventListener('scroll', save)
  }, [key])

  useEffect(() => {
    const changed = lastPath.current !== pathname
    if (entry !== firstEntry.current) moved.current = true
    const initial = !moved.current
    lastPath.current = pathname
    trackPath(pathname)
    trackContentView(pathname)
    // A page opened from a link or the address bar also reports POP; only a reload or Back / Forward restores.
    if (type === 'POP' && !(initial && !restoringDocument())) {
      let y = 0
      try {
        y = Number(sessionStorage.getItem(`sy:${key}`) || 0)
      } catch {
        /* ignore */
      }
      if (y <= 0) return
      let tries = 0
      const t = setInterval(() => {
        window.scrollTo(0, y)
        if (Math.abs(window.scrollY - y) < 4 || ++tries > 30) clearInterval(t)
      }, 60)
      return () => clearInterval(t)
    }
    if (changed && !hash) window.scrollTo(0, 0)
    if (hash && pathname !== '/') {
      // in-site link to a section of another page (for example /interview/<course>/#certificate)
      let tries = 0
      const t = setInterval(() => {
        const el = document.getElementById(decodeURIComponent(hash.slice(1)))
        if (el) {
          el.scrollIntoView({ block: 'start' })
          clearInterval(t)
        } else if (++tries > 25) clearInterval(t)
      }, 80)
      return () => clearInterval(t)
    }
  }, [entry, key, pathname, hash, type])

  return null
}
