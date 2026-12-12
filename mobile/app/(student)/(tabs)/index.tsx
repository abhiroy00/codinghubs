import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { AppHeader } from '../../../src/app-header'
import { useAuth } from '../../../src/auth'
import { currentEnrollment, enrollmentProgress, enrollmentTarget } from '../../../src/course-navigation'
import { DEMO_LOGIN_ENABLED } from '../../../src/demo-mode'
import { demoClass, homeClass } from '../../../src/home-class'
import { HomeClassBanner } from '../../../src/HomeClassBanner'
import { HomeCourseCarousel } from '../../../src/HomeCourseCarousel'
import { LearningBanner } from '../../../src/LearningBanner'
import { Icon } from '../../../src/icons'
import { catalog, dashboard as getDashboard, enrollments, videoSeries, type Course, type Enrollment } from '../../../src/learning'
import { discoveryCourses } from '../../../src/public-library'
import { useLearningRefresh } from '../../../src/use-learning-refresh'
import { colors, fonts, Screen, Status } from '../../../src/ui'
import { AskAiTutorCard, ContinueLearningCard, NextClassCard, WeeklyProgressCard } from '../../../src/HomeLearningWidgets'

const longDate = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })

function recommendCourses(courses: Course[], enrollments: Enrollment[]) {
  const enrolled = new Set(enrollments.map(entry => entry.learning_course_slug).filter((slug): slug is string => !!slug))
  const current = enrollments.find(entry => entry.availability === 'ready' && entry.learning_course_slug)
  const category = current?.category?.trim().toLocaleLowerCase()
  const enrolledSkills = new Set(courses.find(course => course.slug === current?.learning_course_slug)?.skills.map(skill => skill.toLocaleLowerCase()) ?? [])
  return discoveryCourses(courses).filter(course => !enrolled.has(course.slug)).map((course, order) => {
    const sameCategory = !!category && course.category.toLocaleLowerCase() === category
    const sharedSkills = course.skills.filter(skill => enrolledSkills.has(skill.toLocaleLowerCase())).length
    return { course, order, score: Number(sameCategory) * 100 + sharedSkills }
  }).sort((a, b) => b.score - a.score || a.order - b.order).slice(0, 6).map(item => item.course)
}

export default function Home() {
  const router = useRouter()
  const { user } = useAuth()
  useLearningRefresh()
  const learning = useQuery({ queryKey: ['enrollments'], queryFn: enrollments })
  const courses = useQuery({ queryKey: ['catalog'], queryFn: catalog })
  const homeDashboard = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard, staleTime: 60000 })
  const featured = homeClass(courses.data ?? [], learning.data ?? [])
  const demo = DEMO_LOGIN_ENABLED && !!user && user.id < 0
  const sample = demo && !featured
  const videoPreview = useQuery({ queryKey: ['series', featured?.slug], queryFn: () => videoSeries(featured!.slug),
    enabled: !!featured, staleTime: 60000 })
  const resumeLesson = homeDashboard.data?.continue.find(item => item.course_slug)
  const current = learning.data ? currentEnrollment(learning.data, resumeLesson?.course_slug) : undefined
  const refreshing = [courses, learning, homeDashboard, videoPreview].some(query => query.isFetching && !query.isPending)
  const openClass = () => {
    if (featured) router.push({ pathname: '/series/[course]', params: { course: featured.slug } })
    else if (demo) router.push('/sample-class')
  }
  const exploreEnrollments = current ? [current, ...(learning.data ?? []).filter(entry => entry.enrollment_id !== current.enrollment_id)] : learning.data ?? []
  const explore = recommendCourses(courses.data ?? [], exploreEnrollments)
  const openResume = () => {
    if (resumeLesson?.course_slug) {
      router.push({ pathname: '/lesson/[course]/[lesson]', params: { course: resumeLesson.course_slug, lesson: resumeLesson.slug } })
      return
    }
    if (current) {
      const target = enrollmentTarget(current)
      if (target) { router.push(target); return }
    }
    router.push('/catalog')
  }
  const thumbnailUrl = sample ? `https://i.ytimg.com/vi/${demoClass.youtubeId}/hqdefault.jpg`
    : featured?.cover_small_url || featured?.cover_url
      || videoPreview.data?.videos.find(video => video.thumbnail_url)?.thumbnail_url
  return <Screen topInset bottomInset={false} refreshing={refreshing}
    onRefresh={() => { void courses.refetch(); void learning.refetch(); void homeDashboard.refetch(); if (featured) void videoPreview.refetch() }}>
    <AppHeader compact />
    <View style={s.greeting}>
      <View style={s.greetingText}>
        <Text style={s.hello}>{longDate.format(new Date())}</Text>
        <Text accessibilityRole="header" style={s.title}>Welcome back{user?.first_name ? `, ${user.first_name}` : ''}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Search courses" onPress={() => router.push('/catalog')} style={s.search}><Icon name="search" size={23} color={colors.brand} /></Pressable>
    </View>
    <LearningBanner />
    <ContinueLearningCard
      title={resumeLesson?.title ?? current?.course_title ?? 'Choose your first course'}
      progress={resumeLesson ? Math.min(100, Math.round(resumeLesson.parts_done / 4 * 100)) : current ? enrollmentProgress(current).percent : 0}
      detail={resumeLesson ? `${resumeLesson.parts_done} of 4 lesson steps complete` : current ? (() => { const { done, total } = enrollmentProgress(current); return total ? `${done} of ${total} lessons complete` : 'Your course is ready to continue.' })() : 'Pick a course and start learning at your own pace.'}
      onPress={openResume}
      isContinue={!!resumeLesson || !!current}
    />
    <AskAiTutorCard onPress={() => router.push(resumeLesson?.course_slug
      ? { pathname: '/ai-tutor', params: { course: resumeLesson.course_slug, lesson: resumeLesson.slug } }
      : { pathname: '/ai-tutor' })} />
    <NextClassCard session={homeDashboard.data?.upcoming_classes[0]} onPress={() => router.push('/notifications')} />
    <WeeklyProgressCard goal={homeDashboard.data?.goal} streak={homeDashboard.data?.streak.current ?? 0}
      activeToday={homeDashboard.data?.streak.active_today ?? false} onStart={openResume} />
    <Status error={homeDashboard.error} retry={() => { void homeDashboard.refetch() }} />
    {(demo || featured) && <HomeClassBanner title={sample ? 'Sample class' : featured!.title}
      thumbnailUrl={thumbnailUrl} onPress={openClass} />}
    <Status pending={!demo && courses.isPending} error={courses.error} retry={() => { void courses.refetch() }} />

    <Status error={learning.error} retry={() => { void learning.refetch() }} />

    <HomeCourseCarousel courses={explore} title={current ? 'Picked for you' : 'Explore courses'}
      subtitle={current?.category ? `More ${current.category} courses for your learning path` : 'Find your next skill to build'}
      onSelect={course => router.push({ pathname: '/course/[course]', params: { course: course.slug } })}
      onViewAll={() => router.push('/catalog')} />
  </Screen>
}
const s = StyleSheet.create({
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  greetingText: { flex: 1, gap: 4 },
  hello: { color: colors.muted, fontFamily: fonts.sans, fontSize: 13, lineHeight: 20 },
  title: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 25, lineHeight: 32, letterSpacing: -.6 },
  search: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.blueTint, alignItems: 'center', justifyContent: 'center' },
})
