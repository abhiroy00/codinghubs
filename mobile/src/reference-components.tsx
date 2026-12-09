import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native'
import { Icon } from './icons'
import { colors, fonts, type IconName } from './theme'

export function DashedRule() {
  return <View accessible={false} style={s.rule}>{Array.from({ length: 48 }, (_, index) => <View key={index} style={s.dash} />)}</View>
}

export function BrandMark() {
  return <View style={s.brand} accessibilityLabel="Coding Hub Learn">
    <View style={s.brandIcon}><Icon name="school" size={21} color={colors.onPrimary} /></View>
    <View style={{ flexShrink: 1 }}><Text style={s.brandTitle}>Coding Hubs</Text><Text style={s.brandMeta}>SCHOOL OF AI</Text></View>
  </View>
}

export function FloatingAccent({ icon, children }: { icon: IconName; children?: ReactNode }) {
  const [reduced, setReduced] = useState(true)
  const value = useRef(new Animated.Value(0)).current
  useEffect(() => {
    let active = true
    AccessibilityInfo.isReduceMotionEnabled().then(result => { if (active) setReduced(result) }).catch(() => undefined)
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced)
    return () => { active = false; subscription.remove() }
  }, [])
  useEffect(() => {
    if (reduced) { value.setValue(0); return }
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(value, { toValue: 1, duration: 2500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(value, { toValue: 0, duration: 2500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]))
    animation.start()
    return () => animation.stop()
  }, [reduced, value])
  return <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) }, { rotate: value.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '3deg'] }) }] }}>
    <LinearGradient colors={[colors.surface, colors.blueTint, colors.sky]} style={s.accent}>
      <Icon name={icon} size={25} color={colors.blue} />{children}
    </LinearGradient>
  </Animated.View>
}

export function NavigationCard({ icon, title, subtitle, onPress, tint = colors.brandTint, compact = false }: {
  icon: IconName; title: string; subtitle: string; onPress: () => void; tint?: string; compact?: boolean
}) {
  return <Pressable accessibilityRole="button" onPress={onPress} accessibilityLabel={`${title}. ${subtitle}`}
    style={({ pressed }) => [s.navCard, compact && s.navCardCompact, pressed && { transform: [{ translateY: -2 }], shadowOpacity: 0.08 }]}>
    <View style={[s.navIcon, { backgroundColor: tint }, compact && { width: 36, height: 36, borderRadius: 18 }]}><Icon name={icon} size={compact ? 20 : 23} /></View>
    <View style={[s.navCopy, compact && { gap: 3 }]}><Text style={[s.navTitle, compact && { fontSize: 14 }]}>{title}</Text><Text style={[s.navSubtitle, compact && { fontSize: 11, lineHeight: 16 }]}>{subtitle}</Text></View>
    <Icon name="chevron_right" size={compact ? 18 : 22} color={colors.muted} />
  </Pressable>
}

const s = StyleSheet.create({
  rule: { flexDirection: 'row', width: '100%', justifyContent: 'space-between', height: 1 },
  dash: { width: 2, height: 1, backgroundColor: colors.line },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  brandIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  brandTitle: { fontFamily: fonts.sansBold, fontSize: 18, color: colors.brand, letterSpacing: -0.65 },
  brandMeta: { fontFamily: fonts.sansMedium, color: colors.muted, fontSize: 8, letterSpacing: 1.6, marginTop: 1 },
  accent: { width: 47, height: 47, borderRadius: 18, borderWidth: 3, borderColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' },
  navCard: { flexDirection: 'row', gap: 14, alignItems: 'center', minHeight: 90, paddingVertical: 18, paddingHorizontal: 19,
    backgroundColor: colors.surface, borderRadius: 18,
    shadowColor: colors.brand, shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  navIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  navCardCompact: { minHeight: 72, paddingVertical: 12, paddingHorizontal: 12, gap: 10, borderRadius: 12, shadowOpacity: 0, elevation: 0 },
  navCopy: { flex: 1, gap: 5 },
  navTitle: { fontFamily: fonts.sansSemiBold, fontSize: 15, color: colors.brand },
  navSubtitle: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 18, color: colors.muted },
})
