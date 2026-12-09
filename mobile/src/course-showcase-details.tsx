import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { Course } from './learning'
import { colors, fonts } from './ui'

const tabs = ['Overview', 'Skills', 'Format'] as const

export function CourseShowcaseDetails({ course, onClose, onOpen }: {
  course: Course; onClose: () => void; onOpen: () => void
}) {
  const [tab, setTab] = useState<typeof tabs[number]>('Overview')
  return <View style={s.details}>
    <Pressable accessibilityRole="button" accessibilityLabel="Back to course showcase" onPress={onClose} style={s.back}>
      <Text style={s.backText}>← Back to courses</Text>
    </Pressable>
    <Text accessibilityRole="header" style={s.heading}>Explore <Text style={s.serif}>the course.</Text></Text>
    <Text style={s.courseTitle}>{course.title}</Text>
    <View accessibilityRole="tablist" style={s.tabs}>
      {tabs.map(item => <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: item === tab }}
        onPress={() => setTab(item)} style={[s.tab, item === tab && s.selectedTab]}>
        <Text style={[s.tabText, item === tab && s.selectedText]}>{item}</Text>
      </Pressable>)}
    </View>
    <View style={s.body}>
      {tab === 'Overview' && <Text style={s.copy}>{course.summary || 'Open the course to explore the available learning material.'}</Text>}
      {tab === 'Skills' && (course.skills.length ? <View style={s.skills}>
        {course.skills.map(skill => <View key={skill} style={s.skill}><Text style={s.skillText}>{skill}</Text></View>)}
      </View> : <Text style={s.copy}>Skills have not been listed for this course yet.</Text>)}
      {tab === 'Format' && <View style={{ gap: 12 }}>
        <Text style={s.copy}>{course.published_count} published lessons · {course.video_count} videos</Text>
        <Text style={s.copy}>{course.effort_hours > 0 ? `${course.effort_hours} hours estimated effort` : 'Estimated effort has not been listed.'}</Text>
        <Text style={s.copy}>{course.can_study ? 'Available for you to study.' : course.requires_enrollment
          ? 'Enrollment is required to access the full course.' : 'Published learning material is open to you.'}</Text>
      </View>}
    </View>
    <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [s.cta, pressed && { opacity: 0.8 }]}>
      <Text style={s.ctaText}>{(course.can_study ?? !course.requires_enrollment) ? 'Start learning' : 'View course & enrollment'}</Text>
      <Text style={s.ctaText}>↗</Text>
    </Pressable>
  </View>
}

const s = StyleSheet.create({
  details: { padding: 20, paddingTop: 4, gap: 20 },
  back: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center' },
  backText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.brand },
  heading: { fontFamily: fonts.sansBold, fontSize: 30, letterSpacing: -1, color: colors.ink },
  serif: { fontFamily: fonts.serifRegular },
  courseTitle: { fontFamily: fonts.sansSemiBold, fontSize: 18, lineHeight: 26, color: colors.brand },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1, minHeight: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.line },
  selectedTab: { backgroundColor: colors.brand, borderColor: colors.brand },
  tabText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.brand },
  selectedText: { color: '#FFFFFF' },
  body: { minHeight: 100 },
  copy: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 24, color: colors.muted },
  skills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  skill: { backgroundColor: colors.blueTint, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  skillText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.brand },
  cta: { minHeight: 54, borderRadius: 27, paddingHorizontal: 20, backgroundColor: colors.brand,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  ctaText: { fontFamily: fonts.sansSemiBold, fontSize: 15, color: '#FFFFFF', flexShrink: 1 },
})
