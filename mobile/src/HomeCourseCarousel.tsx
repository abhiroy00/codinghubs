import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, AppState, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewInstance } from 'react-native'
import { CourseCover } from './CourseCover'
import { courseContentLabel } from './course-navigation'
import { Icon } from './icons'
import type { Course } from './learning'
import { colors, fonts } from './theme'

const intervalMs = 4800
const gap = 12

export function HomeCourseCarousel({ courses, onSelect, onViewAll }: { courses: Course[]; onSelect: (course: Course) => void; onViewAll: () => void }) {
  const list = useRef<ScrollViewInstance | null>(null)
  const dragging = useRef(false)
  const resumeDrag = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const { width } = useWindowDimensions()
  const cardWidth = Math.max(230, Math.min(292, width - 72))
  const stride = cardWidth + gap
  const [index, setIndex] = useState(0)
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(AppState.currentState === 'active')
  const [reducedMotion, setReducedMotion] = useState(true)
  const [screenReader, setScreenReader] = useState(true)

  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false) }, []))

  useEffect(() => {
    let mounted = true
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReducedMotion(value) }).catch(() => undefined)
    void AccessibilityInfo.isScreenReaderEnabled().then(value => { if (mounted) setScreenReader(value) }).catch(() => undefined)
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion)
    const reader = AccessibilityInfo.addEventListener('screenReaderChanged', setScreenReader)
    const app = AppState.addEventListener('change', value => setActive(value === 'active'))
    return () => {
      mounted = false
      motion.remove()
      reader.remove()
      app.remove()
      if (resumeDrag.current) clearTimeout(resumeDrag.current)
    }
  }, [])

  useEffect(() => {
    setIndex(0)
    list.current?.scrollTo({ x: 0, animated: false })
  }, [courses.length, width])

  useEffect(() => {
    if (!focused || !active || reducedMotion || screenReader || courses.length < 2) return
    const timer = setInterval(() => {
      if (dragging.current) return
      setIndex(current => {
        const next = (current + 1) % courses.length
        list.current?.scrollTo({ x: next * stride, animated: true })
        return next
      })
    }, intervalMs)
    return () => clearInterval(timer)
  }, [active, courses.length, focused, reducedMotion, screenReader, stride])

  function pauseForDrag() {
    dragging.current = true
    if (resumeDrag.current) clearTimeout(resumeDrag.current)
  }
  function resumeAfterDrag() {
    if (resumeDrag.current) clearTimeout(resumeDrag.current)
    resumeDrag.current = setTimeout(() => { dragging.current = false }, 350)
  }

  if (!courses.length) return null
  return <View style={s.section}>
    <View style={s.headingRow}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text accessibilityRole="header" style={s.heading}>Explore courses</Text>
        <Text style={s.subtitle}>Find your next skill to build</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="View all courses" onPress={onViewAll} style={s.viewAll}>
        <Text style={s.viewAllText}>View all</Text><Icon name="arrow_forward" color={colors.blue} size={16} />
      </Pressable>
    </View>
    <ScrollView ref={list} horizontal snapToInterval={stride} decelerationRate="fast" disableIntervalMomentum
      showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail} onScrollBeginDrag={pauseForDrag}
      onScrollEndDrag={resumeAfterDrag}
      onMomentumScrollEnd={event => {
        if (resumeDrag.current) clearTimeout(resumeDrag.current)
        dragging.current = false
        setIndex(Math.max(0, Math.min(courses.length - 1, Math.round(event.nativeEvent.contentOffset.x / stride))))
      }}>
      {courses.map(course => <Pressable key={course.slug} accessibilityRole="button"
        accessibilityLabel={`Explore ${course.title}. ${courseContentLabel(course)}`}
        onPress={() => onSelect(course)} style={[s.card, { width: cardWidth }]}>
        <CourseCover course={course} small />
        <View style={s.body}>
          <Text style={s.courseTitle} numberOfLines={2}>{course.title}</Text>
          <Text style={s.meta} numberOfLines={2}>{course.category || 'Course'} · {course.level} · {courseContentLabel(course)}</Text>
          <View style={s.action}><Text style={s.actionText}>Explore course</Text><Icon name="arrow_forward" color={colors.blue} size={16} /></View>
        </View>
      </Pressable>)}
    </ScrollView>
    <View style={s.dots} accessibilityLabel="Course carousel position">
      {courses.map((course, dot) => <Pressable key={course.slug} accessibilityRole="button"
        accessibilityLabel={`Show course ${dot + 1} of ${courses.length}: ${course.title}`}
        accessibilityState={{ selected: dot === index }} onPress={() => {
          dragging.current = false
          setIndex(dot)
          list.current?.scrollTo({ x: dot * stride, animated: !reducedMotion })
        }} style={s.dotButton}><View style={[s.dot, dot === index && s.activeDot]} /></Pressable>)}
    </View>
  </View>
}

const s = StyleSheet.create({
  section: { gap: 10 },
  headingRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  heading: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 20, lineHeight: 26, letterSpacing: -.4 },
  subtitle: { color: colors.muted, fontFamily: fonts.sans, fontSize: 12, lineHeight: 18 },
  count: { color: colors.muted, fontFamily: fonts.sansMedium, fontSize: 11 },
  viewAll: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewAllText: { color: colors.blue, fontFamily: fonts.sansMedium, fontSize: 12 },
  rail: { gap, paddingRight: gap, paddingVertical: 2 },
  card: { borderRadius: 14, overflow: 'hidden', backgroundColor: colors.surface,
    shadowColor: colors.brand, shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  body: { padding: 12, gap: 6 },
  courseTitle: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 14, lineHeight: 20, minHeight: 40 },
  meta: { color: colors.muted, fontFamily: fonts.sans, fontSize: 10, lineHeight: 15, minHeight: 30 },
  action: { minHeight: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  actionText: { color: colors.blue, fontFamily: fonts.sansSemiBold, fontSize: 12 },
  dots: { minHeight: 24, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  dotButton: { minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.line },
  activeDot: { width: 20, backgroundColor: colors.blue },
})
