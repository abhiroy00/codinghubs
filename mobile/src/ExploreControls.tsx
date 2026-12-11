import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fonts } from './ui'

export function ExploreChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}
    style={({ pressed }) => [s.target, pressed && { opacity: 0.8 }]}>
    <View style={[s.chip, active && s.active]}><Text style={[s.label, active && s.activeLabel]}>{label}</Text></View>
  </Pressable>
}

export function ExploreLoading() {
  return <View accessibilityLabel="Loading courses" accessibilityState={{ busy: true }} style={{ gap: 8 }}>
    {[0, 1, 2].map(item => <View key={item} style={s.loadingCard} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[s.placeholder, s.loadingCover]} />
      <View style={s.loadingBody}>
        <View style={[s.placeholder, { width: '68%', height: 16 }]} />
        <View style={[s.placeholder, { width: '88%', height: 12 }]} />
        <View style={[s.placeholder, { width: '48%', height: 12 }]} />
      </View>
    </View>)}
  </View>
}

const s = StyleSheet.create({
  target: { minHeight: 48, justifyContent: 'center' },
  chip: { minHeight: 32, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1,
    borderColor: colors.line, backgroundColor: colors.surface, justifyContent: 'center' },
  active: { backgroundColor: colors.blue, borderColor: colors.blue },
  label: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.brand },
  activeLabel: { color: colors.onPrimary },
  loadingCard: { borderRadius: 12, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  loadingCover: { width: '100%', aspectRatio: 4 / 3, borderRadius: 0 },
  loadingBody: { padding: 14, gap: 8 },
  placeholder: { backgroundColor: colors.blueTint, borderRadius: 6 },
})
