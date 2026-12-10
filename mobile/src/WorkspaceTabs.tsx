import { Pressable, ScrollView, StyleSheet, Text } from 'react-native'
import { colors, fonts } from './ui'
import { cred } from './cred-theme'

export function WorkspaceTabs<T extends string>({ items, value, onChange, tone = 'brand' }: {
  items: { value: T; label: string }[]; value: T; onChange: (value: T) => void
  tone?: 'brand' | 'cred'
}) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
    {items.map(item => <Pressable key={item.value} accessibilityRole="tab" accessibilityState={{ selected: item.value === value }}
      onPress={() => onChange(item.value)} style={[s.tab, tone === 'cred' && s.credTab, item.value === value && (tone === 'cred' ? s.credSelected : s.selected)]}>
      <Text style={[s.label, tone === 'cred' && s.credLabel, item.value === value && (tone === 'cred' ? s.credActiveLabel : s.activeLabel)]}>{item.label}</Text>
    </Pressable>)}
  </ScrollView>
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  tab: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  selected: { backgroundColor: colors.brand, borderColor: colors.brand },
  label: { fontFamily: fonts.sansMedium, fontSize: 13, lineHeight: 20, color: colors.muted },
  activeLabel: { color: colors.white },
  credTab: { backgroundColor: cred.surface, borderColor: cred.border, borderRadius: 999 },
  credSelected: { backgroundColor: cred.plum, borderColor: cred.plum },
  credLabel: { color: cred.ink },
  credActiveLabel: { color: cred.text },
})
