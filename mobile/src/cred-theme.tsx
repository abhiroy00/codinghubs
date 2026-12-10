import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Icon } from './icons'
import { colors, fonts } from './theme'

/** Shared palette for the app's premium white treatments. */
export const cred = {
  plum: colors.brand, ink: colors.ink, elevated: colors.deep, text: colors.white, muted: colors.muted,
  accent: colors.accent, accentSoft: colors.accentTint, steel: colors.brand, border: colors.line,
  surface: colors.surface, canvas: colors.subtle, success: '#477B68',
}

export function CredButton({ label, onPress, disabled, secondary, compact = false }: {
  label: string; onPress: () => void; disabled?: boolean; secondary?: boolean; compact?: boolean
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.button, secondary && s.secondary, compact && s.compact, disabled && { opacity: .48 }, pressed && !disabled && { opacity: .82 }]}>
    <Text style={[s.label, secondary && s.secondaryLabel, compact && s.compactLabel]}>{label}</Text>
    {!secondary && <Icon name="arrow_forward" size={17} color={cred.plum} />}
  </Pressable>
}

export function CredProgress({ completed, total, label }: { completed: number; total: number; label: string }) {
  const percent = total ? Math.min(100, Math.max(0, completed / total * 100)) : 0
  return <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(percent) }} style={s.track}>
    <View style={[s.fill, { width: `${percent}%` }]} />
  </View>
}

const s = StyleSheet.create({
  button: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9,
    paddingHorizontal: 16, borderRadius: 12, backgroundColor: cred.accent },
  secondary: { backgroundColor: cred.surface, borderWidth: 1, borderColor: cred.border },
  compact: { minHeight: 40, paddingHorizontal: 12, borderRadius: 10 },
  label: { color: cred.plum, fontFamily: fonts.sansSemiBold, fontSize: 13, lineHeight: 18 },
  secondaryLabel: { color: cred.ink },
  compactLabel: { fontSize: 11, lineHeight: 16 },
  track: { height: 6, borderRadius: 99, backgroundColor: cred.border, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 99, backgroundColor: cred.accent },
})
