import { useQuery } from '@tanstack/react-query'
import { useRouter, type Href } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { AppHeader } from '../../../src/app-header'
import { useAuth } from '../../../src/auth'
import { enrollmentTarget } from '../../../src/course-navigation'
import { DEMO_LOGIN_ENABLED } from '../../../src/demo-mode'
import { demoClass, homeClass } from '../../../src/home-class'
import { HomeClassBanner } from '../../../src/HomeClassBanner'
import { Icon } from '../../../src/icons'
import { catalog, enrollments } from '../../../src/learning'
import { discoveryCourses } from '../../../src/public-library'
import type { IconName } from '../../../src/theme'
import { useLearningRefresh } from '../../../src/use-learning-refresh'
import { colors, fonts, Screen, Status } from '../../../src/ui'

const shortcuts: { label: string; icon: IconName; href: Href; tint: string }[] = [
  { label: 'Practice', icon: 'bolt', href: '/practice', tint: colors.accentTint },
  { label: 'Projects', icon: 'code', href: '/projects', tint: colors.blueTint },
  { label: 'Downloads', icon: 'download', href: '/downloads', tint: '#EAF6EF' },
]
const courseTints = [colors.blueTint, colors.accentTint, colors.brandTint]

export default function Home() {
  const router = useRouter()
  const { user } = useAuth()
  useLearningRefresh()
  const learning = useQuery({ queryKey: ['enrollments'], queryFn: enrollments })
  const courses = useQuery({ queryKey: ['catalog'], queryFn: catalog })
  const featured = homeClass(courses.data ?? [], learning.data ?? [])
  const demo = DEMO_LOGIN_ENABLED && !!user && user.id < 0
  const sample = demo && !featured
  const resume = learning.data?.find(entry => enrollmentTarget(entry))
  const target = resume && enrollmentTarget(resume)
  const refreshing = [courses, learning].some(query => query.isFetching && !query.isPending)
  const openClass = () => {
    if (featured) router.push({ pathname: '/series/[course]', params: { course: featured.slug } })
    else if (demo) router.push('/sample-class')
  }
  return <Screen topInset bottomInset={false} refreshing={refreshing} onRefresh={() => { void courses.refetch(); void learning.refetch() }}>
    <AppHeader compact />
    <View style={s.greeting}>
      <View style={s.greetingText}><Text style={s.hello}>Hi, {user?.first_name || 'learner'}</Text><Text accessibilityRole="header" style={s.title}>Ready to learn?</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Search courses" onPress={() => router.push('/catalog')} style={s.search}><Icon name="search" size={23} color={colors.brand} /></Pressable>
    </View>
    {(demo || featured) && <HomeClassBanner title={sample ? demoClass.title : featured!.title} demo={sample} onPress={openClass} />}
    <Status pending={!demo && courses.isPending} error={courses.error} retry={() => { void courses.refetch() }} />
    {resume && target && <Pressable accessibilityRole="button" accessibilityLabel={`Continue learning ${resume.course_title}`} onPress={() => router.push(target)} style={s.resume}>
      <View style={s.resumeIcon}><Icon name="auto_stories" size={23} color={colors.blue} /></View>
      <View style={s.resumeBody}><Text style={s.resumeLabel}>Continue learning</Text><Text style={s.resumeTitle} numberOfLines={1}>{resume.course_title}</Text></View>
      <Icon name="arrow_forward" size={20} color={colors.blue} />
    </Pressable>}
    <Status error={learning.error} retry={() => { void learning.refetch() }} />
    <View style={s.shortcuts}>{shortcuts.map(item => <Pressable key={item.label} accessibilityRole="button" onPress={() => router.push(item.href)} style={s.shortcut}>
      <View style={[s.shortcutIcon, { backgroundColor: item.tint }]}><Icon name={item.icon} color={colors.brand} size={23} /></View>
      <Text style={s.shortcutLabel}>{item.label}</Text>
    </Pressable>)}</View>
    <View style={s.section}>
      <View style={s.sectionHeading}><Text accessibilityRole="header" style={s.heading}>Explore courses</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="View all courses" onPress={() => router.push('/catalog')} style={s.viewAll}><Text style={s.link}>View all</Text><Icon name="arrow_forward" color={colors.blue} size={17} /></Pressable>
      </View>
      {discoveryCourses(courses.data ?? []).slice(0, 3).map((course, index) => <Pressable key={course.slug} accessibilityRole="button" accessibilityLabel={`View ${course.title}`} onPress={() => router.push({ pathname: '/course/[course]', params: { course: course.slug } })} style={s.course}>
        <View style={[s.courseArt, { backgroundColor: courseTints[index % courseTints.length] }]}><Icon name={course.video_count ? 'play_circle' : 'code'} size={27} color={colors.brand} /></View>
        <View style={s.resumeBody}><Text style={s.courseTitle} numberOfLines={2}>{course.title}</Text><Text style={s.courseMeta}>{course.category || 'Course'}{course.video_count > 0 ? ` · ${course.video_count} videos` : ''}</Text></View>
        <Icon name="chevron_right" size={22} color={colors.muted} />
      </Pressable>)}
      {courses.data && discoveryCourses(courses.data).length === 0 && <Text style={s.hello}>Courses are on their way. Pull down to refresh.</Text>}
    </View>
  </Screen>
}
const s = StyleSheet.create({
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  greetingText: { flex: 1, gap: 4 },
  hello: { color: colors.muted, fontFamily: fonts.sans, fontSize: 13, lineHeight: 20 },
  title: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 25, lineHeight: 32, letterSpacing: -.6 },
  search: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.blueTint, alignItems: 'center', justifyContent: 'center' },
  resume: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, paddingLeft: 12, borderRadius: 14,
    borderLeftWidth: 3, borderLeftColor: colors.blue, backgroundColor: colors.surface,
    shadowColor: colors.brand, shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  resumeIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.blueTint, alignItems: 'center', justifyContent: 'center' },
  resumeBody: { flex: 1, gap: 4 },
  resumeLabel: { color: colors.blue, fontFamily: fonts.sansSemiBold, fontSize: 11, lineHeight: 16 },
  resumeTitle: { color: colors.ink, fontFamily: fonts.sansMedium, fontSize: 13, lineHeight: 20 },
  shortcuts: { flexDirection: 'row', gap: 12, paddingVertical: 4 },
  shortcut: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: 8 },
  shortcutIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.brand, shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  shortcutLabel: { color: colors.ink, fontFamily: fonts.sansMedium, fontSize: 12, lineHeight: 18 },
  section: { gap: 10 },
  sectionHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heading: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 19, lineHeight: 26, letterSpacing: -.4 },
  viewAll: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6 },
  link: { color: colors.blue, fontFamily: fonts.sansMedium, fontSize: 12 },
  course: { minHeight: 84, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, backgroundColor: colors.surface, borderRadius: 16,
    shadowColor: colors.brand, shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  courseArt: { width: 54, height: 58, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  courseTitle: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 14, lineHeight: 20 },
  courseMeta: { color: colors.muted, fontFamily: fonts.sans, fontSize: 11, lineHeight: 17 },
})
