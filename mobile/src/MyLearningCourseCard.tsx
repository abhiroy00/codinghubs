import { useRouter } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import { CourseCover } from './CourseCover'
import { enrollmentProgress, enrollmentStatus, enrollmentTarget } from './course-navigation'
import type { Enrollment } from './learning'
import { colors, fonts } from './theme'
import { Button, ProgressBar } from './ui'

const labels = { 'not-started': 'Not started', 'in-progress': 'In progress', completed: 'Completed', unavailable: 'Not available yet' }

export function MyLearningCourseCard({ entry, layout = 'grid', width }: { entry: Enrollment; layout?: 'grid' | 'list'; width?: number }) {
  const router = useRouter()
  const status = enrollmentStatus(entry)
  const { done, total, percent } = enrollmentProgress(entry)
  const target = enrollmentTarget(entry)
  const hasVideos = (entry.video_series?.published_videos ?? 0) > 0
  const cover = { title: entry.course_title, category: entry.category ?? '', skills: [], cover_url: entry.cover_url, cover_small_url: entry.cover_small_url }
  const isList = layout === 'list'
  const action = status === 'completed' ? 'Review' : status === 'not-started' ? 'Start' : 'Continue'
  return <View style={[s.card, { width: width ?? '100%' }, isList && s.listCard]}>
    <View style={isList ? s.listCover : s.gridCover}><CourseCover course={cover} small /></View>
    <View style={s.body}>
      <View style={[s.status, status === 'in-progress' && s.inProgress, status === 'completed' && s.complete, status === 'unavailable' && s.unavailable]}>
        <Text style={s.statusText}>{labels[status]}</Text>
      </View>
      <Text accessibilityRole="header" style={s.title} numberOfLines={2}>{entry.course_title}</Text>
      {!!(entry.category || entry.effort_hours) && <Text style={s.meta}>{[entry.category, entry.effort_hours ? `About ${entry.effort_hours} hours` : ''].filter(Boolean).join(' · ')}</Text>}
      {status === 'unavailable' ? <Text style={s.meta}>{entry.availability === 'access_unavailable' ? 'Your access to this course is not active.' : 'Course materials are being prepared.'}</Text> : <>
        <View style={s.progressLabel}><Text style={s.meta}>{done} of {total || 0} {hasVideos ? 'videos' : 'lessons'} complete</Text><Text style={s.percent}>{percent}%</Text></View>
        <ProgressBar completed={done} total={total} label={`${entry.course_title}: ${done} of ${total} ${hasVideos ? 'videos' : 'lessons'} complete`} />
      </>}
      {target && <Button compact label={action} secondary={status === 'completed'} onPress={() => router.push(target)} />}
    </View>
  </View>
}

const s = StyleSheet.create({
  card: { flexGrow: 0, backgroundColor: colors.surface, borderRadius: 14, overflow: 'hidden',
    borderWidth: 1, borderColor: colors.line, shadowColor: colors.brand, shadowOpacity: 0.045,
    shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 1 },
  listCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, shadowOpacity: 0 },
  gridCover: { width: '100%' },
  listCover: { width: 104, flexShrink: 0, overflow: 'hidden', borderRadius: 8 },
  body: { flex: 1, minWidth: 0, gap: 8, padding: 14 },
  status: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.subtle },
  inProgress: { backgroundColor: colors.blueTint },
  complete: { backgroundColor: '#EAF6EF' },
  unavailable: { backgroundColor: colors.accentTint },
  statusText: { color: colors.brand, fontFamily: fonts.sansMedium, fontSize: 10, lineHeight: 15 },
  title: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 16, lineHeight: 22, letterSpacing: -.25 },
  meta: { color: colors.muted, fontFamily: fonts.sans, fontSize: 11, lineHeight: 17 },
  progressLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  percent: { color: colors.blue, fontFamily: fonts.sansSemiBold, fontSize: 11, lineHeight: 17 },
})
