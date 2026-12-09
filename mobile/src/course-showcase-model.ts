export const courseThemes = [
  { label: 'AI & MACHINE LEARNING', panel: '#153B73', on: '#FFFFFF', accent: '#F4C542', art: 0 },
  { label: 'SOFTWARE DEVELOPMENT', panel: '#2563EB', on: '#FFFFFF', accent: '#F4C542', art: 1 },
  { label: 'DATA & ANALYTICS', panel: '#DCE6FA', on: '#153B73', accent: '#153B73', art: 2 },
  { label: 'CLOUD & SYSTEMS', panel: '#F4C542', on: '#172033', accent: '#153B73', art: 3 },
  { label: 'CYBER SECURITY', panel: '#DDE5E7', on: '#153B73', accent: '#153B73', art: 4 },
] as const

export function courseTheme(course: { title: string; category: string; skills: string[] }) {
  const text = [course.title, course.category, ...course.skills].join(' ').toLowerCase()
  const index = /security|cyber|ethical|penetration/.test(text) ? 4
    : /cloud|devops|aws|azure|docker|kubernetes|linux/.test(text) ? 3
    : /machine|artificial|\bai\b|deep learning|neural|llm/.test(text) ? 0
    : /data|analytics|sql|excel|tableau|power bi/.test(text) ? 2
    : /python|java|web|react|code|coding|program|software|stack|development/.test(text) ? 1 : 0
  return courseThemes[index]!
}

export function wrapCourse(index: number, total: number) {
  return total > 0 ? ((index % total) + total) % total : 0
}

// Keep the hero large while leaving neighboring artwork visible on a phone.
export function courseSlot(slot: number, width: number) {
  const scale = Math.min(width / 350, 1.25)
  const distance = Math.abs(slot)
  const size = (distance < 1 ? 310 - distance * 110 : 200) * scale
  const center = width / 2 + Math.sign(slot) * (distance <= 1
    ? distance * 245 * scale : (245 + (distance - 1) * 200) * scale)
  return { left: center - size / 2, size, top: (distance < 1 ? 26 + distance * 80 : 106) * scale }
}
