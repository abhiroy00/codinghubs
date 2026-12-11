import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { CourseCover } from './CourseCover'
import { canWatchCourse, courseContentLabel } from './course-navigation'
import { Icon } from './icons'
import type { Course } from './learning'
import { colors, fonts } from './ui'

export function ExploreCourseCard({ course, saved, saving, onToggleSaved }: {
  course: Course; saved: boolean; saving: boolean; onToggleSaved: () => void
}) {
  const router = useRouter()
  const canStudy = course.can_study ?? !course.requires_enrollment
  const restricted = !(course.can_study ?? !course.requires_enrollment) && !canWatchCourse(course)
  const accessLabel = restricted ? 'Enrollment required' : canStudy ? 'Ready to learn' : 'Preview available'
  const details = [course.level, courseContentLabel(course), course.effort_hours ? `About ${course.effort_hours} hours` : '']
    .filter(Boolean).join(' · ')
  return <View style={s.wrap}>
    <Pressable accessibilityRole="button" accessibilityLabel={`View ${course.title}. ${courseContentLabel(course)}${restricted ? course.catalog_source === 'public' ? '. Study access unavailable in demo' : '. Enrollment required' : ''}`}
      onPress={() => router.push({ pathname: '/course/[course]', params: { course: course.slug } })}
      style={({ pressed }) => [s.card, pressed && { opacity: .9 }]}>
      <CourseCover course={course} small />
      <View style={s.body}>
        <View style={s.topline}>
          {!!course.category && <Text style={s.category} numberOfLines={1}>{course.category}</Text>}
          <Text style={[s.access, restricted && s.restricted]}>{accessLabel}</Text>
        </View>
        <Text style={s.title} numberOfLines={2}>{course.title}</Text>
        {!!course.summary && <Text style={s.summary} numberOfLines={2}>{course.summary}</Text>}
        <Text style={s.meta} numberOfLines={2}>{details || 'Self-paced course'}</Text>
        <View style={s.footer}>
          <Text style={s.action}>{restricted ? 'View course details' : canStudy ? 'Start learning' : 'Explore course'}</Text>
          <Icon name={restricted ? 'lock' : 'arrow_forward'} size={18} color={colors.blue} />
        </View>
      </View>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={saved ? `Remove ${course.title} from saved courses` : `Save ${course.title} for later`}
      accessibilityState={{ selected: saved, disabled: saving }} disabled={saving} onPress={onToggleSaved} style={({ pressed }) => [s.saveButton, (pressed || saving) && { opacity: .72 }]}>
      <Icon name={saved ? 'bookmark' : 'bookmark_border'} size={21} color={saved ? colors.blue : colors.brand} />
    </Pressable>
  </View>
}
const s = StyleSheet.create({
  wrap: { borderRadius: 12 },
  card: { backgroundColor: colors.surface, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  saveButton: { position: 'absolute', top: 8, right: 8, width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.96)', borderWidth: 1, borderColor: colors.line },
  body: { padding: 14, gap: 7 },
  topline: { minHeight: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  category: { flex: 1, color: colors.blue, fontFamily: fonts.sansSemiBold, fontSize: 10, lineHeight: 15 },
  access: { color: colors.brand, backgroundColor: colors.blueTint, fontFamily: fonts.sansMedium, fontSize: 9, lineHeight: 14, paddingHorizontal: 8, borderRadius: 6, overflow: 'hidden' },
  restricted: { color: colors.muted, backgroundColor: colors.canvas },
  title: { fontFamily: fonts.sansSemiBold, fontSize: 17, lineHeight: 23, color: colors.ink },
  summary: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 18, color: colors.muted },
  meta: { fontFamily: fonts.sans, fontSize: 10, lineHeight: 16, color: colors.muted },
  footer: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 6 },
  action: { fontFamily: fonts.sansSemiBold, fontSize: 12, color: colors.blue },
})
