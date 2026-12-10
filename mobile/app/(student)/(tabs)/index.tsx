import { useQuery } from '@tanstack/react-query'
import { useRouter, type Href } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { AppHeader } from '../../../src/app-header'
import { useAuth } from '../../../src/auth'
import { currentEnrollment } from '../../../src/course-navigation'
import { DEMO_LOGIN_ENABLED } from '../../../src/demo-mode'
import { demoClass, homeClass } from '../../../src/home-class'
import { HomeClassBanner } from '../../../src/HomeClassBanner'
import { HomeCourseCarousel } from '../../../src/HomeCourseCarousel'
import { Icon } from '../../../src/icons'
import { catalog, enrollments, videoSeries } from '../../../src/learning'
import { discoveryCourses } from '../../../src/public-library'
import type { IconName } from '../../../src/theme'
import { useLearningRefresh } from '../../../src/use-learning-refresh'
import { colors, fonts, Screen, Status, styles } from '../../../src/ui'

const longDate = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })
const shortcuts: { label: string; icon: IconName; href: Href; tint: string }[] = [
  { label: 'Practice', icon: 'bolt', href: '/practice', tint: colors.accentTint },
  { label: 'Projects', icon: 'code', href: '/projects', tint: colors.blueTint },
  { label: 'Downloads', icon: 'download', href: '/downloads', tint: '#EAF6EF' },
  { label: 'Notebook', icon: 'auto_stories', href: '/notebook', tint: colors.brandTint },
]
export default function Home() {
  const router = useRouter()
  const { user } = useAuth()
  useLearningRefresh()
  const learning = useQuery({ queryKey: ['enrollments'], queryFn: enrollments })
  const courses = useQuery({ queryKey: ['catalog'], queryFn: catalog })
  const featured = homeClass(courses.data ?? [], learning.data ?? [])
  const demo = DEMO_LOGIN_ENABLED && !!user && user.id < 0
  const sample = demo && !featured
  const videoPreview = useQuery({ queryKey: ['series', featured?.slug], queryFn: () => videoSeries(featured!.slug),
    enabled: !!featured, staleTime: 60000 })
  const current = learning.data ? currentEnrollment(learning.data) : undefined
  const refreshing = [courses, learning, videoPreview].some(query => query.isFetching && !query.isPending)
  const openClass = () => {
    if (featured) router.push({ pathname: '/series/[course]', params: { course: featured.slug } })
    else if (demo) router.push('/sample-class')
  }
  const explore = discoveryCourses(courses.data ?? []).filter(course => course.slug !== current?.learning_course_slug).slice(0, 6)
  const thumbnailUrl = sample ? `https://i.ytimg.com/vi/${demoClass.youtubeId}/hqdefault.jpg`
    : featured?.cover_small_url || featured?.cover_url
      || videoPreview.data?.videos.find(video => video.thumbnail_url)?.thumbnail_url
  return <Screen topInset bottomInset={false} refreshing={refreshing}
    onRefresh={() => { void courses.refetch(); void learning.refetch(); if (featured) void videoPreview.refetch() }}>
    <AppHeader compact />
    <View style={s.greeting}>
      <View style={s.greetingText}>
        <Text style={s.hello}>{longDate.format(new Date())}</Text>
        <Text accessibilityRole="header" style={s.title}>Welcome back{user?.first_name ? `, ${user.first_name}` : ''}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Search courses" onPress={() => router.push('/catalog')} style={s.search}><Icon name="search" size={23} color={colors.brand} /></Pressable>
    </View>
    {(demo || featured) && <HomeClassBanner title={sample ? 'Sample class' : featured!.title}
      thumbnailUrl={thumbnailUrl} onPress={openClass} />}
    <Status pending={!demo && courses.isPending} error={courses.error} retry={() => { void courses.refetch() }} />

    {!current && learning.data && !learning.isPending && <View style={styles.card}>
      <Text style={styles.heading} accessibilityRole="header">Start here</Text>
      <Text style={styles.muted}>Browse AI, Python and full stack courses. Your progress will appear here as soon as you start.</Text>
      <Pressable accessibilityRole="button" style={s.exploreCta} onPress={() => router.push('/catalog')}>
        <Text style={s.exploreCtaText}>Explore courses</Text><Icon name="arrow_forward" size={18} color={colors.blue} />
      </Pressable>
    </View>}
    <Status error={learning.error} retry={() => { void learning.refetch() }} />

    <HomeCourseCarousel courses={explore} onSelect={course => router.push({ pathname: '/course/[course]', params: { course: course.slug } })}
      onViewAll={() => router.push('/catalog')} />
    <View style={s.toolsCard}>
      <View style={s.toolsIntro}>
        <View style={s.toolsBadge}><Icon name="bolt" size={19} color={colors.brand} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.toolsTitle}>Make today count</Text>
          <Text style={s.toolsCopy}>Practice a skill, build a project or save a resource.</Text>
        </View>
      </View>
      <View style={s.shortcuts}>{shortcuts.map(item => <Pressable key={item.label} accessibilityRole="button" onPress={() => router.push(item.href)} style={s.shortcut}>
        <View style={[s.shortcutIcon, { backgroundColor: item.tint }]}><Icon name={item.icon} color={colors.brand} size={22} /></View>
        <Text style={s.shortcutLabel}>{item.label}</Text>
      </Pressable>)}</View>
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
  toolsCard: { padding: 16, gap: 14, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  toolsIntro: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  toolsBadge: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.accentTint, alignItems: 'center', justifyContent: 'center' },
  toolsTitle: { color: colors.brand, fontFamily: fonts.sansSemiBold, fontSize: 15, lineHeight: 21 },
  toolsCopy: { color: colors.muted, fontFamily: fonts.sans, fontSize: 11, lineHeight: 16 },
  shortcut: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: 8 },
  shortcutIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.brand, shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  shortcutLabel: { color: colors.ink, fontFamily: fonts.sansMedium, fontSize: 12, lineHeight: 18 },
})
