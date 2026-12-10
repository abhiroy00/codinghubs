import { Image, Pressable, StyleSheet, View } from 'react-native'
import { publicAssetUrl } from './api'
import { Icon } from './icons'
import { colors } from './theme'

export function HomeClassBanner({ title, thumbnailUrl, onPress }: { title: string; thumbnailUrl?: string | null; onPress: () => void }) {
  const thumbnail = publicAssetUrl(thumbnailUrl)
  return <Pressable accessibilityRole="button" accessibilityLabel={`Play video: ${title}`} onPress={onPress}
    style={({ pressed }) => [s.card, pressed && { opacity: .9 }]}>
    <Image source={thumbnail ? { uri: thumbnail } : require('../assets/images/editorial/stock-code-workspace.jpg')}
      accessibilityIgnoresInvertColors accessible={false} style={s.thumbnail} resizeMode="cover" />
    <View pointerEvents="none" style={s.brand}><Image source={require('../assets/images/logo-wide.png')} style={s.logo} resizeMode="contain" /></View>
    <View pointerEvents="none" style={s.play}><Icon name="play_circle" color={colors.white} size={38} /></View>
  </Pressable>
}

const s = StyleSheet.create({
  card: { width: '100%', aspectRatio: 16 / 9, borderRadius: 16, backgroundColor: colors.brand, overflow: 'hidden' },
  thumbnail: { width: '100%', height: '100%' },
  brand: { position: 'absolute', right: 10, bottom: 10, paddingHorizontal: 7, paddingVertical: 4,
    borderRadius: 6, backgroundColor: 'rgba(255,255,255,.94)' },
  logo: { width: 86, height: 25 },
  play: { position: 'absolute', left: '50%', top: '50%', marginLeft: -28, marginTop: -28, width: 56, height: 56,
    borderRadius: 28, borderWidth: 1, borderColor: 'rgba(255,255,255,.8)', alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(21,59,115,.58)' },
})
