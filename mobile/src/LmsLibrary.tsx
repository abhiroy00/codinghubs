import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { canWatchCourse, courseContentLabel, readingTarget } from './course-navigation'
import { ExploreChip } from './ExploreControls'
import { defaultExploreFilters, exploreCourses, type ExploreCollection } from './explore-model'
import { catalog } from './learning'
import { discoveryCourses } from './public-library'
import { Button, Status, styles } from './ui'

const formats: { value: ExploreCollection; label: string }[] = [
  { value: 'all', label: 'All courses' }, { value: 'video', label: 'Videos' }, { value: 'written', label: 'Lessons' },
]

/** Same complete course catalog as the web LMS, with direct paths to every published format. */
export function LmsLibrary() {
  const router = useRouter()
  const [collection, setCollection] = useState<ExploreCollection>('all')
  const query = useQuery({ queryKey: ['catalog'], queryFn: catalog })
  const courses = discoveryCourses(query.data ?? [])
  const results = exploreCourses(courses, { ...defaultExploreFilters, collection })
  const videos = courses.reduce((sum, course) => sum + course.video_count, 0)
  const lessons = courses.reduce((sum, course) => sum + course.published_count, 0)
  return <View style={{ gap: 12 }}>
    <Text accessibilityRole="header" style={styles.heading}>LMS library</Text>
    <Status pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {query.data && <>
      <Text style={styles.muted}>{courses.length} courses · {videos} videos · {lessons} written lessons</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {formats.map(item => <ExploreChip key={item.value} label={item.label} active={collection === item.value} onPress={() => setCollection(item.value)} />)}
      </ScrollView>
      {results.map(course => {
        const canStudy = course.can_study ?? !course.requires_enrollment
        const hasContent = course.video_count > 0 || course.published_count > 0
        return <View key={course.slug} style={styles.card}>
          <Text style={styles.muted}>{[course.category, course.level].filter(Boolean).join(' · ')}</Text>
          <Text accessibilityRole="header" style={styles.heading}>{course.title}</Text>
          <Text style={styles.muted}>{courseContentLabel(course)}</Text>
          {canWatchCourse(course) && <Button compact label={`Watch videos (${course.video_count})`}
            onPress={() => router.push({ pathname: '/series/[course]', params: { course: course.slug } })} />}
          {canStudy && course.published_count > 0 && <Button compact label={`Read lessons (${course.published_count})`} secondary={course.video_count > 0}
            onPress={() => router.push(readingTarget(course))} />}
          {!canStudy && hasContent && !canWatchCourse(course) && <Text style={styles.muted}>{course.catalog_source === 'public' ? 'Not included in demo access' : 'Enrollment required'}</Text>}
          <Button compact label={canStudy || canWatchCourse(course) ? 'Course details & resources' : 'Course details & enrollment'} secondary
            onPress={() => router.push({ pathname: '/course/[course]', params: { course: course.slug } })} />
        </View>
      })}
      {results.length === 0 && <Text style={styles.muted}>{collection === 'all' ? 'Courses will appear here when available.' : `No published ${collection === 'video' ? 'videos' : 'written lessons'} yet.`}</Text>}
      <Button label="Search & filter courses" secondary onPress={() => router.push('/catalog')} />
      <Button label="Refresh library" secondary disabled={query.isFetching} onPress={() => void query.refetch()} />
    </>}
  </View>
}
