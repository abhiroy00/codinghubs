import { createContext, useContext, useLayoutEffect, useRef, type MouseEvent } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { useOptionalAuth } from './auth-context'

/** True when a public page is rendered inside the student portal shell, which supplies its own navigation. */
export const PortalEmbedContext = createContext(false)
export const useInPortal = () => useContext(PortalEmbedContext)

const inPortal = (path: string) => /^\/lms(\/|$)/.test(path)
// Pages that end the portal session or cannot run inside it.
const EXITS = /^\/(login|register|reset-password|admin-panel|api|media)(\/|$)/
// Server-handled paths and files that must load directly.
const DIRECT = /^\/(api|media|static|assets|admin-panel|fs-assets)\/|\.[a-z0-9]{2,5}$/i

/** The portal path that shows a site path inside the student portal. */
export function portalPath(path: string) {
  return path === '/' ? '/lms/' : `/lms${path}`
}

/** Keeps a signed-in learner inside the portal when anything there navigates to a site page, including redirects. */
export function KeepInPortal() {
  const location = useLocation()
  const type = useNavigationType()
  const navigate = useNavigate()
  const signedIn = !!useOptionalAuth()?.user
  const previous = useRef(location.pathname)
  useLayoutEffect(() => {
    const from = previous.current
    previous.current = location.pathname
    // Back and forward keep their history; only new navigations from the portal are rewritten.
    if (!signedIn || type === 'POP' || !inPortal(from) || inPortal(location.pathname) || EXITS.test(location.pathname)) return
    navigate(portalPath(location.pathname) + location.search + location.hash, { replace: true })
  }, [location, type, signedIn, navigate])
  return null
}

/** Sends plain same-site links clicked inside the portal to their portal path instead of leaving it. */
export function portalLinkClick(event: MouseEvent, navigate: (to: string) => void) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const anchor = (event.target as Element).closest('a')
  const href = anchor?.getAttribute('href')
  if (!anchor || !href?.startsWith('/') || href.startsWith('//') || anchor.target || anchor.hasAttribute('download')) return
  const url = new URL(href, window.location.origin)
  if (inPortal(url.pathname) || EXITS.test(url.pathname) || DIRECT.test(url.pathname)) return
  event.preventDefault()
  navigate(portalPath(url.pathname) + url.search + url.hash)
}
