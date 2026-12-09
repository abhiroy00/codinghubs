import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { Icon } from './icons'
import { colors, fonts } from './theme'

export function HomeClassBanner({ title, demo, onPress }: { title: string; demo: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`Watch ${demo ? 'sample' : 'recorded'} class: ${title}`} onPress={onPress}
    style={({ pressed }) => [s.card, pressed && { opacity: .9 }]}>
    <Image source={require('../assets/images/editorial/stock-code-workspace.jpg')} accessible={false} style={s.photo} resizeMode="cover" />
    <View pointerEvents="none" style={s.shade} />
    <View style={s.content}>
      <Text style={s.eyebrow}>{demo ? 'SAMPLE CLASS' : 'YOUR CLASSROOM'}</Text>
      <Text style={s.title} numberOfLines={3}>{title}</Text>
      <View style={s.action}><Icon name="play_circle" color={colors.ink} size={20} /><Text style={s.actionText}>Watch class</Text></View>
    </View>
    <View pointerEvents="none" style={s.play}><Icon name="play_circle" color={colors.white} size={32} /></View>
  </Pressable>
}
const s = StyleSheet.create({
  card: { minHeight: 172, borderRadius: 18, backgroundColor: colors.brand, overflow: 'hidden', justifyContent: 'center' },
  photo: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '46%', opacity: .55 },
  shade: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '46%', backgroundColor: 'rgba(21,59,115,.3)' },
  content: { width: '74%', padding: 20, gap: 12 },
  eyebrow: { color: '#D9E6FF', fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 1.5 },
  title: { color: colors.white, fontFamily: fonts.sansSemiBold, fontSize: 23, lineHeight: 29, letterSpacing: -.5 },
  action: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.accent, paddingHorizontal: 12, minHeight: 40, borderRadius: 9 },
  actionText: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 12 },
  play: { position: 'absolute', right: 18, width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,.5)', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,.14)' },
})
