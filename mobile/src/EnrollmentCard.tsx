import { useRouter } from 'expo-router'
import { Text, View } from 'react-native'
import type { Enrollment } from './learning'
import { Button, ProgressBar, styles } from './ui'

export function EnrollmentCard({ entry }: { entry: Enrollment }) {
  const router = useRouter()
  const { learning_course_slug: course, resume_lesson_slug: lesson, progress, video_series: series } = entry
  const ready = entry.availability === 'ready' && course
  return <View style={styles.card}>
    <Text style={styles.heading} accessibilityRole="header">{entry.course_title}</Text>
    {ready && series && <>
      <Text style={styles.muted}>{series.completed_videos} of {series.published_videos} videos watched</Text>
      <ProgressBar completed={series.completed_videos} total={series.published_videos}
        label={`${series.completed_videos} of ${series.published_videos} videos watched`} />
      <Button label={series.completed_videos ? 'Continue series' : 'Start series'}
        onPress={() => router.push({ pathname: '/series/[course]', params: { course } })} />
    </>}
    {ready && series && !lesson ? null : ready && lesson && progress ? <>
      <Text style={styles.muted}>{progress.completed_lessons} of {progress.published_lessons} published lessons complete</Text>
      <ProgressBar completed={progress.completed_lessons} total={progress.published_lessons} />
      <Button label="Resume lesson" onPress={() => router.push({ pathname: '/lesson/[course]/[lesson]', params: { course, lesson } })} />
    </> : <Text style={styles.muted}>{entry.availability === 'access_unavailable' ? 'Enrollment access is unavailable.' : 'Course materials are being prepared.'}</Text>}
  </View>
}
