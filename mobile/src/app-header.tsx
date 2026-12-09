import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { Pressable, View } from 'react-native'
import { useAppDrawer } from './drawer'
import { dashboard } from './learning'
import { Icon } from './icons'
import { BrandMark } from './reference-components'
import { colors, styles } from './ui'

export function AppHeader({ compact = false }: { compact?: boolean }) {
  const router = useRouter()
  const { open } = useAppDrawer()
  const dash = useQuery({ queryKey: ['dashboard'], queryFn: dashboard })
  const unread = dash.data?.unread_notifications ?? 0
  return <View style={[styles.appHeader, { borderBottomWidth: 1, borderBottomColor: colors.line }, compact && { paddingTop: 0, paddingBottom: 12 }]}>
    <BrandMark />
    <View style={styles.headerActions}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Classes and notifications${unread ? `, ${unread} unread` : ''}`}
        style={styles.avatarButton} onPress={() => router.push('/notifications')}>
        <Icon name="notifications" size={22} color={colors.brand} />
        {unread > 0 && <View style={{ position: 'absolute', top: 9, right: 11, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.blue }} />}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Open learning menu" style={styles.avatarButton} onPress={open}>
        <Icon name="menu" size={23} />
      </Pressable>
    </View>
  </View>
}
