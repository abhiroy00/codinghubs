import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Icon } from './icons'
import { colors, fonts } from './ui'

export function LearningHero({ action, onPress }: { action: string; onPress: () => void }) {
  return <View style={s.hero}>
    <View style={s.top}><View style={s.badge}><Text style={s.badgeText}>CODING HUB SCHOOL OF AI</Text></View><Icon name="code" color={colors.white} size={28} /></View>
    <Text accessibilityRole="header" style={s.title}>Build skills. Build your future.</Text>
    <Text style={s.subtitle}>Learn AI and coding with lessons, practice and real projects.</Text>
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.button, pressed && { opacity: .8 }]}>
      <Text style={s.buttonText}>{action}</Text><Icon name="arrow_forward" color={colors.brand} size={18} />
    </Pressable>
  </View>
}

const s = StyleSheet.create({
  hero: { backgroundColor: colors.brand, borderRadius: 20, padding: 20, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  badge: { backgroundColor: colors.accent, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 6, flexShrink: 1 },
  badgeText: { fontFamily: fonts.sansBold, color: colors.ink, fontSize: 9, letterSpacing: .5 },
  title: { fontFamily: fonts.sansBold, fontSize: 27, lineHeight: 34, color: colors.white, letterSpacing: -.6, maxWidth: 290 },
  subtitle: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 21, color: 'rgba(255,255,255,.82)', maxWidth: 300 },
  button: { flexDirection: 'row', gap: 16, minHeight: 48, paddingVertical: 12, paddingHorizontal: 16, backgroundColor: colors.white, borderRadius: 10, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  buttonText: { fontFamily: fonts.sansSemiBold, color: colors.brand, fontSize: 13, flexShrink: 1 },
})
