import type { HeroClip } from './HeroVideo'
import './page-banner.css'
import './robot-animation.css'
import { useState } from 'react'

/**
 * Inner-page heroes use the light "insights" look (same as the blog): no artwork, a soft blue gradient and navy text.
 * This marker switches the host hero to that theme (see the .hv-light rules in page-banner.css). Home keeps its video hero.
 */
export function PageBannerArt({ clip }: { clip: HeroClip }) {
  const [paused, setPaused] = useState(false)
  return <>
    <span className="hv-light" aria-hidden="true" data-paused={paused} />
    {clip !== 'courses' && <button className="banner-robot-pause" type="button" aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? 'Resume banner animation' : 'Pause banner animation'}</button>}
  </>
}
