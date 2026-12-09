import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { enrollmentTarget } from './course-navigation'
import type { Enrollment } from './learning'
import { Icon } from './icons'
import { colors, fonts } from './theme'
import { ProgressBar } from './ui'

export function ResumeLearning({ entry }: { entry: Enrollment }) {
  const router = useRouter()
  const target = enrollmentTarget(entry)
  const videos = (entry.video_series?.published_videos ?? 0) > 0
  const total = videos ? entry.video_series!.published_videos : entry.progress?.published_lessons ?? 0
  const done = videos ? entry.video_series!.completed_videos : entry.progress?.completed_lessons ?? 0
  if (!target) return null
  return <Pressable accessibilityRole="button" onPress={() => router.push(target)} accessibilityLabel={`Resume ${entry.course_title}. ${done} of ${total} ${videos ? 'videos' : 'lessons'} complete`}
    style={({ pressed }) => [s.card, pressed && { opacity: .9 }]}>
    <View style={s.icon}><Icon name={videos ? 'play_circle' : 'auto_stories'} size={27} color={colors.blue} /></View>
    <View style={s.body}><Text style={s.eyebrow}>CONTINUE LEARNING</Text><Text style={s.title} numberOfLines={2}>{entry.course_title}</Text>
      <ProgressBar completed={done} total={total} /><Text style={s.meta}>{done}/{total} {videos ? 'videos' : 'lessons'}</Text></View>
    <View style={s.arrow}><Icon name="arrow_forward" color={colors.white} size={19} /></View>
  </Pressable>
}
const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, paddingLeft: 14, borderLeftWidth: 3, borderLeftColor: colors.blue, borderRadius: 14, backgroundColor: colors.surface,
    shadowColor: colors.brand, shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  icon: { width: 44, height: 52, borderRadius: 10, backgroundColor: colors.blueTint, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 8 },
  eyebrow: { fontFamily: fonts.sansSemiBold, color: colors.muted, fontSize: 8, letterSpacing: 1 },
  title: { fontFamily: fonts.sansSemiBold, color: colors.ink, fontSize: 14, lineHeight: 20 },
  meta: { fontFamily: fonts.sans, color: colors.muted, fontSize: 10 },
  arrow: { width: 36, height: 48, borderRadius: 10, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
})
