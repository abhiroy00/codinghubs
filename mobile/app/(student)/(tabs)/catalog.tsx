import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { catalog } from '../../../src/learning'
import { Button, Field, Screen, Status, styles } from '../../../src/ui'

export default function Catalog() {
  const router = useRouter()
  const [search, setSearch] = useState('')
  const query = useQuery({ queryKey: ['catalog'], queryFn: catalog })
  const text = search.trim().toLowerCase()
  const results = query.data?.filter(course => [course.title, course.summary, course.category]
    .some(value => value.toLowerCase().includes(text)))
  return <Screen>
    <Text style={styles.title} accessibilityRole="header">Course catalog</Text>
    <Field label="Search courses" value={search} onChangeText={setSearch} />
    <Status pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {results?.length === 0 && <Text style={styles.text}>No courses match.</Text>}
    {results?.map(course => <View style={styles.card} key={course.slug}>
      <Text style={styles.muted}>{course.category} · {course.level}</Text>
      <Text style={styles.heading} accessibilityRole="header">{course.title}</Text>
      <Text style={styles.text}>{course.summary}</Text>
      {course.requires_enrollment && <Text style={styles.muted}>Enrollment required</Text>}
      {course.video_count > 0 && <Button label="Watch video series"
        onPress={() => router.push({ pathname: '/series/[course]', params: { course: course.slug } })} />}
      <Button label="View course" secondary onPress={() => router.push({ pathname: '/course/[course]', params: { course: course.slug } })} />
    </View>)}
  </Screen>
}
