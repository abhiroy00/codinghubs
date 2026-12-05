import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Text, View } from 'react-native'
import { api } from '../../../src/api'
import { catalog, type Outline } from '../../../src/learning'
import { Button, Screen, Status, styles } from '../../../src/ui'

export default function CourseOverview() {
  const { course } = useLocalSearchParams<{ course: string }>()
  const router = useRouter()
  const catalogQuery = useQuery({ queryKey: ['catalog'], queryFn: catalog })
  const outline = useQuery({
    queryKey: ['curriculum', course], queryFn: () => api<Outline[]>(`/learning/curriculum/?course=${encodeURIComponent(course)}`),
    enabled: !!course,
  })
  const current = catalogQuery.data?.find(item => item.slug === course)
  return <Screen>
    <Text style={styles.title} accessibilityRole="header">{current?.title ?? 'Course overview'}</Text>
    {current && <Text style={styles.text}>{current.summary}</Text>}
    <Status pending={outline.isPending} error={outline.error} retry={() => void outline.refetch()} />
    {outline.data?.length === 0 && <Text style={styles.text}>
      {current?.requires_enrollment ? 'An active enrollment is required to see this curriculum.' : 'The curriculum is being prepared.'}
    </Text>}
    {outline.data?.map(module => <View key={module.slug} style={styles.card}>
      <Text accessibilityRole="header" style={styles.heading}>{module.title}</Text>
      {module.chapters.map((chapter, index) => <View key={`${chapter.title}-${index}`} style={styles.field}>
        <Text style={styles.muted}>{chapter.title}</Text>
        {chapter.concepts.map(item => item.available
          ? <Button key={item.slug} label={item.title} secondary onPress={() => router.push({
            pathname: '/lesson/[course]/[lesson]', params: { course, lesson: item.slug },
          })} />
          : <Text key={item.slug} style={styles.muted}>{item.title} · In preparation</Text>)}
      </View>)}
    </View>)}
  </Screen>
}
