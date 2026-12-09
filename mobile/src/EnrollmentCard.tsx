import { useRouter } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import type { Enrollment } from './learning'
import { Icon } from './icons'
import { Button, colors, fonts, ProgressBar, styles } from './ui'

export function EnrollmentCard({ entry, compact = false }: { entry: Enrollment; compact?: boolean }) {
  const router = useRouter()
  const { learning_course_slug: course, resume_lesson_slug: lesson, progress, video_series: series } = entry
  const ready = entry.availability === 'ready' && course
  const hasVideos = !!series && series.published_videos > 0
  return <View style={[styles.card, compact && s.card]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: compact ? 10 : 14 }}>
      <View style={[styles.listCover, { backgroundColor: colors.brandTint }, compact && s.icon]}><Icon name={hasVideos ? 'play_circle' : 'school'} size={compact ? 20 : 25} /></View>
      <Text style={[styles.heading, { flex: 1 }, compact && s.title]} accessibilityRole="header">{entry.course_title}</Text>
    </View>
    {ready && series && hasVideos && <>
      <Text style={[styles.muted, compact && s.meta]}>{series.completed_videos} of {series.published_videos} videos watched</Text>
      <ProgressBar completed={series.completed_videos} total={series.published_videos}
        label={`${series.completed_videos} of ${series.published_videos} videos watched`} />
      <Button compact={compact} label={series.completed_videos ? 'Continue series' : 'Start series'}
        onPress={() => router.push({ pathname: '/series/[course]', params: { course } })} />
    </>}
    {ready && lesson && progress && <>
      <Text style={[styles.muted, compact && s.meta]}>{progress.completed_lessons} of {progress.published_lessons} published lessons complete</Text>
      <ProgressBar completed={progress.completed_lessons} total={progress.published_lessons} />
      <Button compact={compact} label="Resume lesson" onPress={() => router.push({ pathname: '/lesson/[course]/[lesson]', params: { course, lesson } })} />
    </>}
    {(!ready || (!hasVideos && !(lesson && progress))) && <Text style={[styles.muted, compact && s.meta]}>{entry.availability === 'access_unavailable' ? 'Enrollment access is unavailable.' : 'Course materials are being prepared.'}</Text>}
    {ready && <Button compact={compact} label="Course details & all content" secondary onPress={() => router.push({ pathname: '/course/[course]', params: { course } })} />}
  </View>
}

const s = StyleSheet.create({
  card: { padding: 12, gap: 8, borderRadius: 12, borderColor: colors.line, shadowOpacity: 0, elevation: 0 },
  icon: { width: 36, height: 36, borderRadius: 18 },
  title: { fontFamily: fonts.sansSemiBold, fontSize: 14, lineHeight: 19 },
  meta: { fontSize: 12, lineHeight: 18 },
})
