import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native'
import { SafeAreaView, useSafeAreaInsets, type Edge } from 'react-native-safe-area-context'
import { errorMessage } from './api'

import { Icon } from './icons'
import { colors, fonts, type IconName } from './theme'
export { colors, fonts } from './theme'

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: 20, paddingBottom: 32, gap: 16, width: '100%', maxWidth: 760, alignSelf: 'center' },
  card: { padding: 20, borderRadius: 16, backgroundColor: colors.surface, gap: 12, borderWidth: 1, borderColor: colors.line,
    shadowColor: colors.brand, shadowOpacity: 0.05, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  title: { fontFamily: fonts.sansMedium, fontSize: 30, lineHeight: 35, letterSpacing: -1.2, color: colors.brand },
  heading: { fontFamily: fonts.sansSemiBold, fontSize: 17, lineHeight: 23, letterSpacing: -0.3, color: colors.brand },
  text: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 24, color: colors.ink },
  muted: { fontFamily: fonts.sans, color: colors.muted, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  button: { minHeight: 50, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.blue, paddingHorizontal: 18, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  buttonInner: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 6, paddingLeft: 8, paddingRight: 20 },
  buttonArrow: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.45)', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  secondary: { minHeight: 48, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 12, shadowOpacity: 0, elevation: 0, paddingHorizontal: 18, paddingVertical: 12, justifyContent: 'center', alignItems: 'center' },
  buttonLabel: { fontFamily: fonts.sansMedium, fontSize: 14, lineHeight: 20, color: colors.onPrimary, flexShrink: 1 },
  secondaryLabel: { color: colors.brand, textAlign: 'center' },
  field: { gap: 7 },
  fieldLabel: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.ink },
  input: { minHeight: 50, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.subtle, borderRadius: 12, padding: 13,
    color: colors.ink, fontSize: 16, fontFamily: fonts.sans },
  error: { color: colors.error, fontSize: 15, lineHeight: 22, fontFamily: fonts.sansMedium },
  errorCard: { padding: 16, borderRadius: 16, backgroundColor: 'rgba(185,28,28,0.08)', borderWidth: 1, borderColor: 'rgba(185,28,28,0.25)', gap: 12 },
  progress: { height: 5, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.blue, borderRadius: 3 },
  heroCard: { borderRadius: 20, backgroundColor: colors.surface, overflow: 'hidden',
    borderWidth: 1, borderColor: colors.line, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 12, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  heroBanner: { height: 90, backgroundColor: colors.blueTint, borderBottomWidth: 1, borderBottomColor: colors.line },
  heroAvatarWrap: { marginTop: -34, marginLeft: 20 },
  heroBody: { padding: 20, paddingTop: 10, gap: 10 },
  avatar: { backgroundColor: colors.brandTint, borderWidth: 3, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.brand, fontFamily: fonts.sansSemiBold },
  statRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statPill: { flexGrow: 1, flexBasis: '45%', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 18, paddingVertical: 16, paddingHorizontal: 12, alignItems: 'center', gap: 5 },
  statNumber: { fontFamily: fonts.sansMedium, fontSize: 26, letterSpacing: -0.8, color: colors.brand },
  statLabel: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted, textAlign: 'center' },
  statTile: { flexGrow: 1, flexBasis: '45%', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 14, gap: 6 },
  statTileIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  statTileValue: { fontFamily: fonts.sansMedium, fontSize: 22, letterSpacing: -0.6, color: colors.ink },
  badge: { alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: 10, borderRadius: 999 },
  badgeText: { fontFamily: fonts.sansSemiBold, fontSize: 11 },
  heroCardDark: { borderRadius: 24, backgroundColor: colors.deep, padding: 22, gap: 18,
    shadowColor: '#000', shadowOpacity: 0.32, shadowRadius: 22, shadowOffset: { width: 0, height: 12 }, elevation: 8 },
  avatarGlow: { shadowColor: colors.accent, shadowOpacity: 0.65, shadowRadius: 16, shadowOffset: { width: 0, height: 0 }, elevation: 10 },
  heroGreeting: { fontFamily: fonts.sansMedium, fontSize: 14, color: 'rgba(255,255,255,0.68)' },
  heroName: { fontFamily: fonts.serifItalic, fontSize: 32, lineHeight: 38, color: colors.white,
    textShadowColor: 'rgba(244,197,66,0.35)', textShadowRadius: 18, textShadowOffset: { width: 0, height: 0 } },
  statPillDark: { flexGrow: 1, flexBasis: '45%', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12,
    paddingVertical: 10, paddingHorizontal: 12, alignItems: 'center', gap: 2, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  statNumberDark: { fontSize: 20, fontFamily: fonts.sansBold, color: colors.white },
  statLabelDark: { fontSize: 12, color: 'rgba(255,255,255,0.72)', fontFamily: fonts.sansSemiBold, textAlign: 'center' },
  pillButton: { minHeight: 52, borderRadius: 26, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 8, backgroundColor: colors.blue,
    shadowColor: '#000', shadowOpacity: 0.28, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 5 },
  pillButtonLabel: { fontSize: 16, fontFamily: fonts.sansSemiBold, color: colors.onPrimary },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 },
  quickItem: { width: '23%', alignItems: 'center', gap: 6 },
  quickIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  quickIconText: { fontSize: 22 },
  quickLabel: { fontSize: 12, color: colors.ink, fontFamily: fonts.sansSemiBold, textAlign: 'center' },
  weekRow: { flexDirection: 'row', gap: 6, justifyContent: 'space-between' },
  dayChip: { flex: 1, aspectRatio: 1, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line },
  dayChipActive: { backgroundColor: colors.blue, borderColor: colors.blue },
  dayChipText: { fontSize: 13, fontFamily: fonts.sansBold, color: colors.muted },
  dayChipTextActive: { color: colors.onPrimary },
  tag: { alignSelf: 'flex-start', paddingVertical: 5, paddingHorizontal: 11, borderRadius: 6, backgroundColor: colors.blueTint },
  tagWarning: { backgroundColor: colors.accentTint },
  tagText: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.ink },
  listRow: { gap: 4, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
  linkText: { color: colors.blue, fontFamily: fonts.sansSemiBold, fontSize: 14 },

  appHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4, paddingBottom: 17, gap: 8 },
  appBrand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  appWordmark: { fontFamily: fonts.sansBold, fontSize: 19, letterSpacing: -0.6, color: colors.ink },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  streakPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.accentTint, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7 },
  streakPillText: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.ink },
  avatarButton: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1,
    borderColor: colors.line, alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.brand, shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 },

  goalBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface,
    borderRadius: 16, padding: 16 },
  goalIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  goalEyebrow: { fontFamily: fonts.sansMedium, fontSize: 10, color: colors.muted, letterSpacing: 0.6 },
  goalText: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink, marginTop: 2 },
  chevron: { fontSize: 20, color: colors.muted, fontFamily: fonts.sansBold },

  heroBannerBlue: { backgroundColor: colors.surface, borderRadius: 20, padding: 22, minHeight: 170, overflow: 'hidden',
    flexDirection: 'row', justifyContent: 'space-between' },
  heroBannerCopy: { flex: 1, justifyContent: 'space-between', paddingRight: 10 },
  heroBannerEyebrow: { fontSize: 12, fontFamily: fonts.sansBold, color: 'rgba(255,255,255,0.68)', letterSpacing: 0.4 },
  heroBannerTitle: { fontFamily: fonts.sansBold, fontSize: 24, lineHeight: 29, color: colors.white, marginTop: 6 },
  heroBannerLink: { fontSize: 15, fontFamily: fonts.sansBold, color: colors.blue },
  coverTilt: { width: 92, height: 126, borderRadius: 14, padding: 12, justifyContent: 'flex-end',
    transform: [{ rotate: '8deg' }], shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } },
  coverTiltText: { fontFamily: fonts.sansBold, fontSize: 13, lineHeight: 16, color: colors.white },

  sectionHeading: { fontFamily: fonts.sansMedium, fontSize: 30, letterSpacing: -1, lineHeight: 36, color: colors.brand },
  sectionSubtitle: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 22, color: colors.muted, marginTop: 4, marginBottom: 8 },
  rail: { flexDirection: 'row', gap: 14 },
  railCard: { width: 132, height: 176, borderRadius: 16, padding: 12, justifyContent: 'space-between' },
  railBookmark: { alignSelf: 'flex-end', width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center', justifyContent: 'center' },
  railTitle: { fontFamily: fonts.sansBold, fontSize: 15, lineHeight: 19 },
  railMeta: { fontSize: 11, fontFamily: fonts.sansBold, marginTop: 4 },

  searchPill: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: 999,
    paddingHorizontal: 16, minHeight: 50, borderWidth: 1, borderColor: colors.line },
  searchInput: { flex: 1, fontSize: 16, color: colors.ink, paddingVertical: 10 },

  listCover: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  listCoverText: { fontFamily: fonts.sansBold, fontSize: 20 },

  stickyFooter: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line,
    paddingHorizontal: 20, paddingTop: 12, alignItems: 'center' },
  tabBar: { backgroundColor: colors.chrome, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8, elevation: 0 },
  tabLabel: { fontFamily: fonts.sansSemiBold, fontSize: 11 },
  tabIconWrap: { width: 48, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  tabIconWrapActive: { backgroundColor: colors.blue },
  tabIconText: { fontSize: 18 },
})

export function Screen({ children, topInset = false, bottomInset = true, refreshing = false, onRefresh, compact = false, footer }: {
  children: ReactNode; topInset?: boolean; bottomInset?: boolean; refreshing?: boolean; onRefresh?: () => void; compact?: boolean; footer?: ReactNode
}) {
  const insets = useSafeAreaInsets()
  const edges: Edge[] = ['left', 'right']
  if (topInset) edges.push('top')
  if (bottomInset && !footer) edges.push('bottom')
  return <SafeAreaView style={styles.screen} edges={edges}>
      <ScrollView contentContainerStyle={[styles.content, compact && { padding: 16, paddingBottom: 24, gap: 8 }, !!footer && { paddingBottom: 100 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.blue} colors={[colors.blue]} /> : undefined}>{children}</ScrollView>
      {footer && <View style={[styles.stickyFooter, { paddingBottom: Math.max(insets.bottom, 16) }]}>{footer}</View>}
  </SafeAreaView>
}

export function Button({ label, onPress, disabled, secondary, compact = false }: {
  label: string; onPress: () => void; disabled?: boolean; secondary?: boolean; compact?: boolean
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, { paddingHorizontal: 0, paddingVertical: 0, alignItems: 'stretch' }, secondary && styles.secondary,
      compact && { minHeight: 48, shadowOpacity: 0, elevation: 0 }, compact && secondary && { paddingHorizontal: 12, paddingVertical: 10 },
      disabled && { opacity: 0.5 }, pressed && !disabled && { opacity: 0.85, transform: [{ scale: 0.985 }] }]}>
    {secondary ? <Text style={[styles.buttonLabel, styles.secondaryLabel, compact && { fontSize: 13, lineHeight: 18 }]}>{label}</Text>
      : <View style={[styles.buttonInner, compact && { minHeight: 48, gap: 8, paddingRight: 16 }]}>
        <Text style={[styles.buttonLabel, compact && { fontSize: 13, lineHeight: 18 }]}>{label}</Text>
        <Icon name="arrow_forward" color={colors.onPrimary} size={18} />
      </View>}
  </Pressable>
}

export function PillButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.pillButton, (disabled || pressed) && { opacity: 0.8 }]}>
    <Text style={styles.pillButtonLabel}>{label}</Text>
    <Text style={[styles.pillButtonLabel, { fontSize: 18 }]}>→</Text>
  </Pressable>
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return <View style={styles.field}><Text style={styles.fieldLabel}>{label}</Text>
    <TextInput keyboardAppearance="light" {...props} placeholderTextColor={colors.muted} accessibilityLabel={label}
      style={[styles.input, props.multiline && { minHeight: 112, textAlignVertical: 'top' }]} />
  </View>
}

export function Status({ pending, error, retry }: { pending?: boolean; error?: unknown; retry?: () => void }) {
  if (pending) return <ActivityIndicator color={colors.brand} accessibilityLabel="Loading" />
  if (!error) return null
  return <View style={styles.errorCard}>
    <Text accessibilityRole="alert" style={styles.error}>{errorMessage(error)}</Text>
    {retry && <Button label="Try again" onPress={retry} secondary />}
  </View>
}

export function ProgressBar({ completed, total, label }: { completed: number; total: number; label?: string }) {
  return <View accessibilityRole="progressbar" accessibilityLabel={label ?? `${completed} of ${total} lessons complete`} style={styles.progress}>
    <View style={[styles.progressFill, { width: `${total ? Math.min(100, completed / total * 100) : 0}%` }]} />
  </View>
}

export function Avatar({ label, size = 64 }: { label: string; size?: number }) {
  return <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
    <Text style={[styles.avatarText, { fontSize: size * 0.36 }]}>{label}</Text>
  </View>
}

export function StatPill({ number, label }: { number: number; label: string }) {
  return <View style={styles.statPill} accessibilityLabel={`${number} ${label}`}>
    <Text style={styles.statNumber}>{number}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
}

const badgeTones = {
  neutral: { bg: colors.canvas, fg: colors.muted },
  success: { bg: '#DCF5E9', fg: '#065F36' },
  warning: { bg: '#FDF3D3', fg: '#7A4A00' },
  danger: { bg: '#FDE2E2', fg: '#9B1C1C' },
  info: { bg: colors.blueTint, fg: colors.blue },
} as const
export type BadgeTone = keyof typeof badgeTones

export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  const { bg, fg } = badgeTones[tone]
  return <View style={[styles.badge, { backgroundColor: bg }]}><Text style={[styles.badgeText, { color: fg }]}>{children}</Text></View>
}

export function StatTile({ icon, value, label, tint }: { icon: IconName; value?: string | number; label: string; tint: string }) {
  return <View style={styles.statTile} accessibilityLabel={`${value ?? 'Not available'} ${label}`}>
    <View style={[styles.statTileIcon, { backgroundColor: tint }]}><Icon name={icon} size={19} color={colors.brand} /></View>
    <Text style={styles.statTileValue}>{value ?? '—'}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
}

export function QuickAction({ icon, label, tint, onPress }: { icon: string; label: string; tint: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [styles.quickItem, pressed && { opacity: 0.65 }]}>
    <View style={[styles.quickIcon, { backgroundColor: tint }]}><Text style={styles.quickIconText}>{icon}</Text></View>
    <Text style={styles.quickLabel}>{label}</Text>
  </Pressable>
}
