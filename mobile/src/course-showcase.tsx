import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { Animated, Linking, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native'
import { CourseArt } from './course-art'
import { CourseShowcaseDetails } from './course-showcase-details'
import { courseSlot, courseTheme, wrapCourse } from './course-showcase-model'
import type { Course } from './learning'
import { colors, fonts } from './ui'
import { useCourseShowcase } from './use-course-showcase'

function openCourse(course: Course, router: ReturnType<typeof useRouter>) {
  const studyable = course.can_study ?? !course.requires_enrollment
  if (studyable) router.push(course.video_count > 0
    ? { pathname: '/series/[course]', params: { course: course.slug } }
    : { pathname: '/course/[course]', params: { course: course.slug } })
  else if (course.commerce_course_slug) void Linking.openURL(`https://codinghubs.in/courses/${course.commerce_course_slug}/`)
  else router.push({ pathname: '/course/[course]', params: { course: course.slug } })
}

export function CourseShowcase({ courses }: { courses: Course[] }) {
  const router = useRouter()
  const [width, setWidth] = useState(350)
  const state = useCourseShowcase(courses.length)
  const distanceRef = useRef(245)
  distanceRef.current = 245 * Math.min(width / 350, 1.25)
  const totalRef = useRef(courses.length)
  totalRef.current = courses.length
  const gestureState = useRef(state)
  gestureState.current = state
  const gesture = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => !gestureState.current.expanded && totalRef.current > 1
      && Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderGrant: () => gestureState.current.pause(),
    onPanResponderMove: (_, g) => gestureState.current.drag(-g.dx / distanceRef.current),
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) > 32 || Math.abs(g.vx) > 0.4) gestureState.current.navigate(g.dx < 0 ? 1 : -1)
      else gestureState.current.cancelDrag()
    },
    onPanResponderTerminate: () => gestureState.current.cancelDrag(),
  })).current
  const course = courses[state.index]
  if (!course) return null
  const theme = courseTheme(course)
  const scale = Math.min(width / 350, 1.25)
  const base = 310 * scale
  const stageHeight = 390 * scale
  const pillWidth = 166 * scale
  const mix = (closed: number, expanded: number) => state.open.interpolate({ inputRange: [0, 1], outputRange: [closed, expanded] })

  return <View style={s.showcase} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    <View style={s.eyebrowRow}>
      <Text style={s.eyebrow}>FIND YOUR NEXT CHAPTER</Text>
      <Text style={s.smallMark}>CH ↗</Text>
    </View>
    <Animated.View {...gesture.panHandlers} style={{ height: mix(stageHeight, 310 * scale), overflow: 'hidden' }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute',
        left: mix((width - pillWidth) / 2, 0), top: mix(12 * scale, 0),
        width: mix(pillWidth, width), height: mix(350 * scale, 300 * scale),
        borderRadius: mix(pillWidth / 2, 28), backgroundColor: theme.panel, opacity: state.fade }}>
        <Text style={[s.watermark, { color: theme.on, fontSize: 130 * scale, top: 70 * scale }]}>CH</Text>
      </Animated.View>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: mix(40 * scale, 20 * scale),
        left: mix((width - pillWidth) / 2 + 14, 20), width: mix(pillWidth - 28, width - 40), opacity: state.fade }}>
        <Text style={[s.level, { color: theme.on }]}>{course.level || 'COURSE'}</Text>
      </Animated.View>
      {(courses.length > 1 ? [-2, -1, 0, 1, 2] : [0]).map(slot => {
        const item = courses[wrapCourse(state.index + slot, courses.length)]!
        const positions = [courseSlot(slot + 1, width), courseSlot(slot, width), courseSlot(slot - 1, width)]
        const left = state.slide.interpolate({ inputRange: [-1, 0, 1],
          outputRange: positions.map(p => p.left + p.size / 2 - base / 2) })
        const top = state.slide.interpolate({ inputRange: [-1, 0, 1],
          outputRange: positions.map(p => p.top + (p.size - base) / 2) })
        const artScale = state.slide.interpolate({ inputRange: [-1, 0, 1], outputRange: positions.map(p => p.size / base) })
        return <Animated.View key={slot} pointerEvents="none" style={{ position: 'absolute', width: base, height: base,
          zIndex: slot === 0 ? 3 : 2,
          left,
          top: slot === 0 ? Animated.add(top, Animated.multiply(state.open, -41 * scale)) : top,
          opacity: Animated.multiply(state.slide.interpolate({ inputRange: [-1, 0, 1],
            outputRange: [slot + 1, slot, slot - 1].map(position => position === 0 ? 1 : 0.55) }),
          slot === 0 ? 1 : state.open.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 0, 0] })),
          transform: [{ scale: slot === 0 ? Animated.multiply(artScale, mix(1, 0.82)) : artScale }],
        }}><CourseArt cell={courseTheme(item).art} size={base} /></Animated.View>
      })}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', zIndex: 4,
        top: mix(310 * scale, 235 * scale), left: mix((width - pillWidth) / 2 + 20, 22), opacity: state.fade }}>
        <Text style={[s.effortLabel, { color: theme.on }]}>{course.effort_hours > 0 ? 'Estimated effort' : 'Learning material'}</Text>
        <Text style={[s.effort, { color: theme.on }]}>{course.effort_hours > 0 ? `${course.effort_hours} hours` : `${course.published_count} lessons`}</Text>
      </Animated.View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${state.expanded ? 'Close' : 'Explore'} ${course.title}`}
        accessibilityHint={state.expanded ? 'Returns to the course carousel' : 'Opens the course overview, skills and learning format'}
        accessibilityState={{ expanded: state.expanded }}
        onPress={() => state.toggleDetails(!state.expanded)} style={s.pillHitArea}>
        <Animated.View style={[s.plus, { backgroundColor: theme.accent,
          left: mix((width + pillWidth) / 2 - 58, width - 68), top: mix(306 * scale, 244 * scale), opacity: state.fade }]}>
          <Text style={[s.plusText, { color: theme.accent === '#F4C542' ? colors.ink : '#FFFFFF' }]}>{state.expanded ? '−' : '+'}</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>

    {state.expanded ? <CourseShowcaseDetails key={course.slug} course={course}
      onClose={() => state.toggleDetails(false)} onOpen={() => openCourse(course, router)} /> : <>
      <Animated.View style={[s.titleBlock, { opacity: state.fade }]}>
        <Text style={s.category}>{theme.label}</Text>
        <Text style={s.learn}>Learn <Text style={s.learnSerif}>something</Text></Text>
        <Text style={s.courseTitle} numberOfLines={2} accessibilityLiveRegion="polite">{course.title}</Text>
        <Text style={s.hint}>A new skill. A new possibility.</Text>
      </Animated.View>
      <View style={s.controls}>
        <Text style={s.counter}>{String(state.index + 1).padStart(2, '0')}<Text style={s.counterTotal}> / {String(courses.length).padStart(2, '0')}</Text></Text>
        <View style={s.arrows}>
          {!state.reduced && !state.reader && courses.length > 1 && <Pressable accessibilityRole="button"
            accessibilityLabel={state.playing ? 'Pause course slideshow' : 'Play course slideshow'}
            onPress={state.togglePlaying} style={s.playButton}>
            <Text style={s.playText}>{state.playing ? 'Ⅱ' : '▷'}</Text>
          </Pressable>}
          {[-1, 1].map(direction => <Pressable key={direction} accessibilityRole="button"
            accessibilityLabel={direction < 0 ? 'Previous course' : 'Next course'} disabled={courses.length < 2}
            accessibilityState={{ disabled: courses.length < 2 }} onPress={() => state.navigate(direction)}
            style={({ pressed }) => [s.arrow, pressed && s.arrowPressed, courses.length < 2 && { opacity: 0.35 }]}>
            {({ pressed }) => <Text style={[s.arrowText, pressed && { color: '#FFFFFF' }]}>{direction < 0 ? '←' : '→'}</Text>}
          </Pressable>)}
        </View>
      </View>
      <Pressable accessibilityRole="button" onPress={() => state.toggleDetails(true)} style={s.explore}>
        <Text style={s.exploreText}>Explore this course</Text><Text style={s.exploreText}>↗</Text>
      </Pressable>
    </>}
  </View>
}

const s = StyleSheet.create({
  showcase: { backgroundColor: '#EFF2F6', borderRadius: 28, overflow: 'hidden' },
  eyebrowRow: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 1.5, color: colors.muted },
  smallMark: { fontFamily: fonts.sansBold, fontSize: 14, color: colors.brand },
  watermark: { position: 'absolute', alignSelf: 'center', fontFamily: fonts.sansBold, opacity: 0.09, letterSpacing: -14 },
  level: { fontFamily: fonts.sansMedium, fontSize: 13, textAlign: 'center' },
  effortLabel: { fontFamily: fonts.sans, fontSize: 10, marginBottom: 4, opacity: 0.8 },
  effort: { fontFamily: fonts.sansSemiBold, fontSize: 18 },
  pillHitArea: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 5 },
  plus: { position: 'absolute', width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  plusText: { fontFamily: fonts.sans, fontSize: 28, lineHeight: 34 },
  titleBlock: { paddingHorizontal: 22, gap: 8 },
  category: { fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 1.6, color: colors.brand },
  learn: { fontFamily: fonts.sansBold, fontSize: 34, letterSpacing: -1.5, color: colors.ink },
  learnSerif: { fontFamily: fonts.serifRegular },
  courseTitle: { fontFamily: fonts.serifItalic, fontSize: 25, lineHeight: 33, letterSpacing: -0.5, color: colors.ink },
  hint: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 20, color: colors.muted },
  controls: { paddingHorizontal: 22, paddingVertical: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  counter: { fontFamily: fonts.sansMedium, fontSize: 14, fontVariant: ['tabular-nums'], color: colors.ink },
  counterTotal: { color: colors.muted },
  arrows: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  arrow: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.ink, justifyContent: 'center', alignItems: 'center' },
  arrowPressed: { backgroundColor: colors.ink },
  arrowText: { fontSize: 22, color: colors.ink },
  playButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  playText: { fontSize: 18, color: colors.brand },
  explore: { marginHorizontal: 20, marginBottom: 20, minHeight: 52, borderRadius: 26, backgroundColor: '#FFFFFF', paddingHorizontal: 20,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  exploreText: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.brand },
})
