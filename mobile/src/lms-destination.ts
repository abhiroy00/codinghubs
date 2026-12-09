/** Accept only known native destinations and a single course slug, never a return URL. */
export function lmsDestination(course: unknown, destination: unknown) {
  if (typeof course !== 'string' || !/^[a-zA-Z0-9_-]{1,200}$/.test(course)) return { pathname: '/courses' as const }
  return { pathname: destination === 'series' ? '/series/[course]' as const : '/course/[course]' as const, params: { course } }
}
