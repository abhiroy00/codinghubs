import { Pressable, ScrollView, StyleSheet, Text } from 'react-native'
import { colors, fonts } from './ui'

export function WorkspaceTabs<T extends string>({ items, value, onChange }: {
  items: { value: T; label: string }[]; value: T; onChange: (value: T) => void
}) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
    {items.map(item => <Pressable key={item.value} accessibilityRole="tab" accessibilityState={{ selected: item.value === value }}
      onPress={() => onChange(item.value)} style={[s.tab, item.value === value && s.selected]}>
      <Text style={[s.label, item.value === value && s.activeLabel]}>{item.label}</Text>
    </Pressable>)}
  </ScrollView>
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  tab: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  selected: { backgroundColor: colors.brand, borderColor: colors.brand },
  label: { fontFamily: fonts.sansMedium, fontSize: 13, lineHeight: 20, color: colors.muted },
  activeLabel: { color: colors.white },
})
