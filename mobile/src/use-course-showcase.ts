import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, AppState, Easing } from 'react-native'
import { wrapCourse } from './course-showcase-model'

export function useCourseShowcase(total: number) {
  const [index, setIndex] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const [playing, setPlaying] = useState(true)
  const [reduced, setReduced] = useState(true)
  const [reader, setReader] = useState(true)
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(AppState.currentState === 'active')
  const slide = useRef(new Animated.Value(0)).current
  const fade = useRef(new Animated.Value(1)).current
  const open = useRef(new Animated.Value(0)).current
  const busy = useRef(false)
  const queued = useRef(0)
  const mounted = useRef(true)
  const stepRef = useRef<(direction: number) => void>(() => undefined)
  const current = wrapCourse(index, total)

  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false) }, []))
  useLayoutEffect(() => { slide.setValue(0) }, [index, total, slide])

  useEffect(() => {
    mounted.current = true
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted.current) setReduced(value) }).catch(() => undefined)
    void AccessibilityInfo.isScreenReaderEnabled().then(value => { if (mounted.current) setReader(value) }).catch(() => undefined)
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced)
    const screenReader = AccessibilityInfo.addEventListener('screenReaderChanged', setReader)
    const app = AppState.addEventListener('change', value => setActive(value === 'active'))
    return () => {
      mounted.current = false
      motion.remove(); screenReader.remove(); app.remove()
      slide.stopAnimation(); fade.stopAnimation(); open.stopAnimation()
    }
  }, [slide, fade, open])

  function step(direction: number) {
    if (total < 2 || expanded) return
    if (busy.current) { queued.current = direction; return }
    if (reduced) { slide.setValue(0); setIndex(current + direction); return }
    busy.current = true
    Animated.timing(fade, { toValue: 0, duration: 160, useNativeDriver: false }).start(({ finished }) => {
      if (!finished || !mounted.current) return
      Animated.timing(slide, { toValue: direction, duration: 580,
        easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start(({ finished: moved }) => {
        if (!moved || !mounted.current) return
        setIndex(current + direction)
        Animated.timing(fade, { toValue: 1, duration: 240, useNativeDriver: false }).start(() => {
          busy.current = false
          if (queued.current && mounted.current) {
            const next = queued.current
            queued.current = 0
            stepRef.current(next)
          }
        })
      })
    })
  }
  stepRef.current = step

  useEffect(() => {
    if (!playing || reduced || reader || expanded || !active || !focused || total < 2) return
    const timer = setInterval(() => stepRef.current(1), 6500)
    return () => clearInterval(timer)
  }, [playing, reduced, reader, expanded, active, focused, total])

  function toggleDetails(value: boolean) {
    if (busy.current) return
    setPlaying(false)
    setExpanded(value)
    Animated.timing(open, { toValue: value ? 1 : 0, duration: reduced ? 0 : value ? 650 : 450,
      easing: Easing.out(Easing.cubic), useNativeDriver: false }).start()
  }

  function drag(offset: number) {
    if (busy.current || expanded || reduced) return
    slide.setValue(Math.max(-0.95, Math.min(0.95, offset)))
    fade.setValue(Math.max(0, 1 - Math.abs(offset) * 2))
  }

  function cancelDrag() {
    if (busy.current) return
    Animated.parallel([
      Animated.timing(slide, { toValue: 0, duration: reduced ? 0 : 250, useNativeDriver: false }),
      Animated.timing(fade, { toValue: 1, duration: reduced ? 0 : 250, useNativeDriver: false }),
    ]).start()
  }

  return { index: current, expanded, playing: playing && !reduced && !reader, slide, fade, open,
    toggleDetails, pause: () => setPlaying(false),
    navigate: (direction: number) => { setPlaying(false); step(direction) },
    togglePlaying: () => setPlaying(value => !value), drag, cancelDrag, reduced, reader }
}
