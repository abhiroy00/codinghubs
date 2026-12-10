import { useEffect, useRef, useState } from 'react'
import './robot-animation.css'

const BASE = '/assets/coding-hubs-ai-courses'

/** The supplied six-second animation, with a smaller source and a persistent pause. */
export function RobotAnimation({ className }: { className: string; compact?: boolean }) {
  const [nearViewport, setNearViewport] = useState(false)
  const frameRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!frameRef.current) return
    if (typeof IntersectionObserver === 'undefined') {
      const frame = requestAnimationFrame(() => setNearViewport(true))
      return () => cancelAnimationFrame(frame)
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setNearViewport(true)
        observer.disconnect()
      }
    }, { rootMargin: '100px' })
    observer.observe(frameRef.current)
    return () => observer.disconnect()
  }, [])
  return <div className="robot-frame" ref={frameRef}>
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={`${BASE}-still.webp`} type="image/webp" />
      <source srcSet={`${BASE}${!nearViewport ? '-still' : ''}.webp`} type="image/webp" />
      <img className={className} src={`${BASE}${nearViewport ? '.gif' : '-still.webp'}`} alt="Animated Coding Hubs AI robot" width={760} height={800} loading="lazy" decoding="async" />
    </picture>
  </div>
}
