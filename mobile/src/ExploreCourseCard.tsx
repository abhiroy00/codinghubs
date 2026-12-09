import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { CourseCover } from './CourseCover'
import { canWatchCourse, courseContentLabel } from './course-navigation'
import { Icon } from './icons'
import type { Course } from './learning'
import { colors, fonts } from './ui'

export function ExploreCourseCard({ course, compact = false }: { course: Course; compact?: boolean }) {
  const router = useRouter()
  const restricted = !(course.can_study ?? !course.requires_enrollment) && !canWatchCourse(course)
  return <Pressable accessibilityRole="button" accessibilityLabel={`View ${course.title}. ${courseContentLabel(course)}${restricted ? course.catalog_source === 'public' ? '. Study access unavailable in demo' : '. Enrollment required' : ''}`}
    onPress={() => router.push({ pathname: '/course/[course]', params: { course: course.slug } })}
    style={({ pressed }) => [s.wrap, pressed && { opacity: .88 }]}>
    <View style={s.card}>
      <CourseCover course={course} small={compact} />
      <View style={s.body}>
        <Text style={s.title} numberOfLines={2}>{course.title}</Text>
        <Text style={s.meta}>{courseContentLabel(course)}</Text>
        <View style={s.footer}><Text style={s.level}>{course.level || 'Self-paced'}</Text>
          <Icon name={restricted ? 'lock' : 'arrow_forward'} size={19} color={colors.blue} /></View>
      </View>
    </View>
  </Pressable>
}
const s = StyleSheet.create({
  wrap: { borderRadius: 14, shadowColor: colors.brand, shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  card: { backgroundColor: colors.surface, borderRadius: 14, overflow: 'hidden' },
  body: { padding: 16, gap: 10 },
  title: { fontFamily: fonts.sansSemiBold, fontSize: 16, lineHeight: 23, color: colors.ink, minHeight: 46 },
  meta: { fontFamily: fonts.sans, fontSize: 11, lineHeight: 17, color: colors.muted },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  level: { fontFamily: fonts.sansMedium, fontSize: 10, color: colors.brand, backgroundColor: colors.blueTint, paddingVertical: 5, paddingHorizontal: 9, borderRadius: 5, textTransform: 'capitalize' },
})
