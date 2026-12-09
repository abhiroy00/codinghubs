import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AccessibilityInfo, Animated, Easing, type StyleProp, type ViewStyle } from 'react-native'

export function Reveal({ delay = 0, style, children }: { delay?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const [reduced, setReduced] = useState(false)
  const progress = useRef(new Animated.Value(0)).current

  useEffect(() => {
    let active = true
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduced(value) }).catch(() => undefined)
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (reduced) {
      progress.setValue(1)
      return
    }
    const animation = Animated.timing(progress, { toValue: 1, duration: 520, delay, useNativeDriver: true, easing: Easing.out(Easing.cubic) })
    animation.start()
    return () => animation.stop()
  }, [delay, progress, reduced])

  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}>
    {children}
  </Animated.View>
}
