import type { QueryClient } from '@tanstack/react-query'

/** Keep published discovery data current without polling lesson editors or video progress. */
export function configureLearningSync(client: QueryClient) {
  for (const key of ['catalog', 'admin-courses', 'curriculum', 'enrollments', 'banners']) {
    client.setQueryDefaults([key], {
      refetchOnMount: 'always',
      refetchOnWindowFocus: 'always',
      refetchInterval: query => query.state.status === 'error' ? 300000 : 60000,
      refetchIntervalInBackground: false,
    })
  }
  // Reopening content fetches its current published version. Do not interrupt work with a timer.
  for (const key of ['lesson', 'series']) client.setQueryDefaults([key], { refetchOnMount: 'always' })
  return client
}
