import type { Href } from 'expo-router'

export type LearningBannerData = {
  id: number; photo_url: string; photo_alt: string; headline: string
  destination: 'catalog' | 'practice' | 'my_learning' | 'projects' | 'certificates' | 'course'
  course_slug: string | null; display_order: number
}

/** Banner data can select known app destinations, never arbitrary URLs or executable schemes. */
export function bannerTarget(banner: Pick<LearningBannerData, 'destination' | 'course_slug'>): Href | null {
  switch (banner.destination) {
    case 'catalog': return '/catalog'
    case 'practice': return '/practice'
    case 'my_learning': return '/courses'
    case 'projects': return '/projects'
    case 'certificates': return '/certificates'
    case 'course': return banner.course_slug && /^[A-Za-z0-9_-]{1,200}$/.test(banner.course_slug)
      ? { pathname: '/course/[course]', params: { course: banner.course_slug } } : null
    default: return null
  }
}

export function safeBannerPhoto(value: string) {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : null }
  catch { return null }
}
