import { useEffect, useState } from 'react'

const SECTIONS = [
  ['partner', 'Our partner'],
  ['projects', 'Project work'],
  ['curriculum', 'Curriculum'],
  ['tracks', 'Tracks'],
  ['tools', 'Tools'],
  ['benefits', 'Benefits'],
  ['certificate', 'Certificate'],
  ['apply', 'Apply'],
  ['faq', 'FAQs'],
] as const

export function SectionNav() {
  const [active, setActive] = useState('')
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(entries => {
      const visible = entries.find(entry => entry.isIntersecting)
      if (visible) setActive(visible.target.id)
    }, { rootMargin: '-15% 0px -65% 0px' })
    for (const [id] of SECTIONS) {
      const element = document.getElementById(id)
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [])
  return <nav className="ip-section-nav" aria-label="Internship sections"><span className="ip-nav-title">Your next chapter <span aria-hidden="true">↘</span></span><div>{SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={active === id ? 'location' : undefined} onClick={() => setActive(id)}>{label}</a>)}</div></nav>
}
