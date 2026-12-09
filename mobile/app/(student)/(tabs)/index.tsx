import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter, type Href } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { AppHeader } from '../../../src/app-header'
import { useAuth } from '../../../src/auth'
import { categoryIcon, courseContentLabel, currentEnrollment } from '../../../src/course-navigation'
import { DEMO_LOGIN_ENABLED } from '../../../src/demo-mode'
import { EnrollmentCard } from '../../../src/EnrollmentCard'
import { GoalCard, plural } from '../../../src/GoalCard'
import { demoClass, homeClass } from '../../../src/home-class'
import { HomeClassBanner } from '../../../src/HomeClassBanner'
import { Icon } from '../../../src/icons'
import { catalog, dashboard, enrollments, type LessonRef } from '../../../src/learning'
import { discoveryCourses } from '../../../src/public-library'
import type { IconName } from '../../../src/theme'
import { UpcomingWork } from '../../../src/UpcomingWork'
import { useLearningRefresh } from '../../../src/use-learning-refresh'
import { colors, fonts, Screen, StatTile, Status, styles } from '../../../src/ui'

const longDate = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })
const shortDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' })

const shortcuts: { label: string; icon: IconName; href: Href; tint: string }[] = [
  { label: 'Practice', icon: 'bolt', href: '/practice', tint: colors.accentTint },
  { label: 'Projects', icon: 'code', href: '/projects', tint: colors.blueTint },
  { label: 'Downloads', icon: 'download', href: '/downloads', tint: '#EAF6EF' },
]
const courseTints = [colors.blueTint, colors.accentTint, colors.brandTint]

function ContinueLessons({ items, router }: { items: (LessonRef & { parts_done: number; best_score: number })[]; router: ReturnType<typeof useRouter> }) {
  if (!items.length) return null
  return <View style={styles.card}>
    <Text style={styles.heading} accessibilityRole="header">Continue lessons</Text>
    {items.map(item => {
      const suffix = `${item.parts_done} of 4 parts${item.best_score ? ` · quiz best ${item.best_score}%` : ''}`
      if (!item.course_slug) return <View key={item.slug} style={styles.listRow}>
        <Text style={[styles.text, { fontFamily: fonts.sansSemiBold }]}>{item.title}</Text>
        <Text style={styles.muted}>{suffix}</Text>
      </View>
      return <Pressable key={item.slug} accessibilityRole="button" style={styles.listRow}
        onPress={() => router.push({ pathname: '/lesson/[course]/[lesson]', params: { course: item.course_slug!, lesson: item.slug } })}>
        <Text style={[styles.text, { fontFamily: fonts.sansSemiBold }]}>{item.title}</Text>
        <Text style={styles.muted}>{suffix}</Text>
      </Pressable>
    })}
  </View>
}

export default function Home() {
  const router = useRouter()
  const queries = useQueryClient()
  const { user } = useAuth()
  useLearningRefresh()
  const learning = useQuery({ queryKey: ['enrollments'], queryFn: enrollments })
  const courses = useQuery({ queryKey: ['catalog'], queryFn: catalog })
  const dash = useQuery({ queryKey: ['dashboard'], queryFn: dashboard })
  const featured = homeClass(courses.data ?? [], learning.data ?? [])
  const demo = DEMO_LOGIN_ENABLED && !!user && user.id < 0
  const sample = demo && !featured
  const current = learning.data ? currentEnrollment(learning.data, dash.data?.continue[0]?.course_slug) : undefined
  const refreshing = [courses, learning, dash].some(query => query.isFetching && !query.isPending)
  const openClass = () => {
    if (featured) router.push({ pathname: '/series/[course]', params: { course: featured.slug } })
    else if (demo) router.push('/sample-class')
  }
  const watchedHours = dash.data?.watched_seconds !== undefined ? Number((dash.data.watched_seconds / 3600).toFixed(1)) : undefined
  const explore = discoveryCourses(courses.data ?? []).filter(course => course.slug !== current?.learning_course_slug)
  return <Screen topInset bottomInset={false} refreshing={refreshing}
    onRefresh={() => { void courses.refetch(); void learning.refetch(); void dash.refetch() }}>
    <AppHeader compact />
    <View style={s.greeting}>
      <View style={s.greetingText}>
        <Text style={s.hello}>{longDate.format(dash.data ? new Date(dash.data.today) : new Date())}</Text>
        <Text accessibilityRole="header" style={s.title}>Welcome back{user?.first_name ? `, ${user.first_name}` : ''}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Search courses" onPress={() => router.push('/catalog')} style={s.search}><Icon name="search" size={23} color={colors.brand} /></Pressable>
    </View>
    {(demo || featured) && <HomeClassBanner title={sample ? demoClass.title : featured!.title} demo={sample} onPress={openClass} />}
    <Status pending={!demo && courses.isPending} error={courses.error} retry={() => { void courses.refetch() }} />

    {current ? <EnrollmentCard entry={current} /> : learning.data && !learning.isPending && <View style={styles.card}>
      <Text style={styles.heading} accessibilityRole="header">Start here</Text>
      <Text style={styles.muted}>Browse AI, Python and full stack courses. Your progress will appear here as soon as you start.</Text>
      <Pressable accessibilityRole="button" style={s.exploreCta} onPress={() => router.push('/catalog')}>
        <Text style={s.exploreCtaText}>Explore courses</Text><Icon name="arrow_forward" size={18} color={colors.blue} />
      </Pressable>
    </View>}
    <Status error={learning.error} retry={() => { void learning.refetch() }} />

    <View style={styles.statRow}>
      <StatTile icon="auto_stories" value={learning.data?.length} label="Enrolled courses" tint={colors.blueTint} />
      <StatTile icon="workspace_premium" value={dash.data?.completed_courses} label="Completed courses" tint="#EAF6EF" />
      <StatTile icon="schedule" value={watchedHours !== undefined ? `${watchedHours} h` : undefined} label="Video learning time" tint={colors.accentTint} />
      <StatTile icon="local_fire_department" value={dash.data ? plural(dash.data.streak.current, 'day') : undefined} label="Learning streak" tint={colors.brandTint} />
    </View>

    <Status pending={dash.isPending} error={dash.error} retry={() => { void dash.refetch() }} />
    {dash.data && <>
      <GoalCard data={dash.data} refresh={() => void queries.invalidateQueries({ queryKey: ['dashboard'] })} defaultExpanded />
      <ContinueLessons items={dash.data.continue} router={router} />
      <UpcomingWork data={dash.data} />
      {dash.data.certificates > 0 && <View style={styles.card}>
        <Text style={styles.heading} accessibilityRole="header">Achievements</Text>
        <Text style={styles.text}>{plural(dash.data.certificates, 'certificate')} earned</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/certificates')}><Text style={styles.linkText}>View certificates →</Text></Pressable>
      </View>}
      {dash.data.recent_activity.length > 0 && <View style={styles.card}>
        <Text style={styles.heading} accessibilityRole="header">Recent activity</Text>
        {dash.data.recent_activity.slice(0, 4).map((event, index) => <View key={index} style={styles.listRow}>
          <Text style={[styles.text, { fontFamily: fonts.sansSemiBold }]}>{event.title}</Text>
          <Text style={styles.muted}>{event.detail} · {shortDate.format(new Date(event.at))}</Text>
        </View>)}
      </View>}
    </>}

    <View style={s.shortcuts}>{shortcuts.map(item => <Pressable key={item.label} accessibilityRole="button" onPress={() => router.push(item.href)} style={s.shortcut}>
      <View style={[s.shortcutIcon, { backgroundColor: item.tint }]}><Icon name={item.icon} color={colors.brand} size={23} /></View>
      <Text style={s.shortcutLabel}>{item.label}</Text>
    </Pressable>)}</View>

    <View style={s.section}>
      <View style={s.sectionHeading}><Text accessibilityRole="header" style={s.heading}>Explore learning paths</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="View all courses" onPress={() => router.push('/catalog')} style={s.viewAll}><Text style={s.link}>View all</Text><Icon name="arrow_forward" color={colors.blue} size={17} /></Pressable>
      </View>
      {explore.slice(0, 4).map((course, index) => <Pressable key={course.slug} accessibilityRole="button" accessibilityLabel={`View ${course.title}`} onPress={() => router.push({ pathname: '/course/[course]', params: { course: course.slug } })} style={s.course}>
        <View style={[s.courseArt, { backgroundColor: courseTints[index % courseTints.length] }]}><Icon name={categoryIcon(course.category)} size={27} color={colors.brand} /></View>
        <View style={s.resumeBody}>
          <Text style={s.courseTitle} numberOfLines={2}>{course.title}</Text>
          <Text style={s.courseMeta}>{course.category || 'Course'} · {course.level}{course.effort_hours ? ` · ${course.effort_hours} h` : ''} · {courseContentLabel(course)}</Text>
        </View>
        <Icon name="chevron_right" size={22} color={colors.muted} />
      </Pressable>)}
      {courses.data && explore.length === 0 && <Text style={s.hello}>Courses are on their way. Pull down to refresh.</Text>}
    </View>
  </Screen>
}
const s = StyleSheet.create({
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  greetingText: { flex: 1, gap: 4 },
  hello: { color: colors.muted, fontFamily: fonts.sans, fontSize: 13, lineHeight: 20 },
  title: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 25, lineHeight: 32, letterSpacing: -.6 },
  search: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.blueTint, alignItems: 'center', justifyContent: 'center' },
  exploreCta: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  exploreCtaText: { color: colors.blue, fontFamily: fonts.sansSemiBold, fontSize: 14 },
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
  resumeBody: { flex: 1, gap: 4 },
  courseTitle: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 14, lineHeight: 20 },
  courseMeta: { color: colors.muted, fontFamily: fonts.sans, fontSize: 11, lineHeight: 17 },
})
