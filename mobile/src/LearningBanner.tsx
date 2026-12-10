import { useQuery } from '@tanstack/react-query'
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { api } from './api'
import { bannerTarget, safeBannerPhoto, type LearningBannerData } from './banners'
import { Icon } from './icons'
import type { DashboardClass } from './learning'
import { colors, fonts } from './theme'

const localPhotos: Record<string, number> = {
  'https://images.unsplash.com/photo-1516321497487-e288fb19713f': require('../assets/images/editorial/stock-learning-team.jpg'),
  'https://images.pexels.com/photos/177598/pexels-photo-177598.jpeg': require('../assets/images/editorial/stock-code-workspace.jpg'),
}

function BannerCard({ banner, width }: { banner: LearningBannerData; width: number }) {
  const router = useRouter()
  const [failed, setFailed] = useState(false)
  const target = bannerTarget(banner)
  const photo = safeBannerPhoto(banner.photo_url)
  if (!target) return null
  return <Pressable accessibilityRole="button" accessibilityLabel={`${banner.headline}. ${banner.photo_alt}`}
    onPress={() => router.push(target)} style={({ pressed }) => [s.bannerWrap, { width }, pressed && { opacity: .85 }]}>
    <View style={s.banner}>
      <View style={s.copy}><Text style={s.kicker}>CODING HUBS</Text><Text style={s.title} numberOfLines={2}>{banner.headline}</Text>
        <View style={s.action}><Text style={s.actionText}>Explore</Text><Icon name="arrow_forward" color={colors.brand} size={17} /></View>
      </View>
      {photo && !failed && <Image source={localPhotos[photo] ?? { uri: photo }} resizeMode="cover" style={s.photo} accessible={false} onError={() => setFailed(true)} />}
    </View>
  </Pressable>
}

export function LearningBanner({ nextClass }: { nextClass?: DashboardClass }) {
  const router = useRouter()
  const [width, setWidth] = useState(320)
  const [index, setIndex] = useState(0)
  const query = useQuery({ queryKey: ['banners'], queryFn: () => api<LearningBannerData[]>('/learning/banners/') })
  const banners = (query.data ?? []).filter(banner => bannerTarget(banner))
  const when = nextClass ? new Date(nextClass.starts_at).toLocaleString('en-IN', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : ''
  return <View style={s.stack} onLayout={event => setWidth(Math.max(1, event.nativeEvent.layout.width))}>
    {banners.length > 0 && <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={width + 12} decelerationRate="fast"
        onMomentumScrollEnd={event => setIndex(Math.round(event.nativeEvent.contentOffset.x / (width + 12)))} contentContainerStyle={s.rail}>
        {banners.map(banner => <BannerCard key={`${banner.id}-${banner.photo_url}`} banner={banner} width={width} />)}
      </ScrollView>
      {banners.length > 1 && <View style={s.dots} accessibilityLabel={`Banner ${Math.min(index + 1, banners.length)} of ${banners.length}`}>
        {banners.map((banner, position) => <View key={banner.id} style={[s.dot, position === Math.min(index, banners.length - 1) && s.activeDot]} />)}
      </View>}
    </>}
    {nextClass && <Pressable accessibilityRole="button" accessibilityLabel={`${nextClass.title}. ${when}. View class`} onPress={() => router.push('/notifications')} style={s.classCard}>
      <Icon name="play_circle" size={25} color={colors.blue} />
      <View style={{ flex: 1, gap: 3 }}><Text style={s.classTitle} numberOfLines={2}>{nextClass.title}</Text><Text style={s.when}>{when}</Text></View>
      <Icon name="chevron_right" size={20} color={colors.brand} />
    </Pressable>}
  </View>
}
const s = StyleSheet.create({
  stack: { gap: 8 },
  rail: { gap: 12 },
  bannerWrap: { borderRadius: 12, shadowColor: colors.brand, shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  banner: { minHeight: 112, backgroundColor: colors.subtle, borderRadius: 12, overflow: 'hidden', flexDirection: 'row' },
  copy: { flex: 1, padding: 12, gap: 4, justifyContent: 'space-between' },
  kicker: { fontFamily: fonts.sansSemiBold, color: colors.muted, fontSize: 8, letterSpacing: 1.1 },
  title: { color: colors.brand, fontFamily: fonts.sansSemiBold, fontSize: 18, lineHeight: 23, letterSpacing: -.4 },
  action: { minHeight: 20, flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionText: { fontFamily: fonts.sansSemiBold, color: colors.brand, fontSize: 11 },
  photo: { width: '45%', minHeight: 112 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 5 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.line },
  activeDot: { width: 16, backgroundColor: colors.blue },
  classCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: colors.surface, borderRadius: 12,
    shadowColor: colors.brand, shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  classTitle: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 13, lineHeight: 19 },
  when: { color: colors.muted, fontFamily: fonts.sans, fontSize: 11 },
})
