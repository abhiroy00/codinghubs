import { usePathname, useRouter, type Href } from 'expo-router'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AccessibilityInfo, Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuth } from './auth'
import { Icon } from './icons'
import { BrandMark, DashedRule } from './reference-components'
import type { IconName } from './theme'
import { colors, fonts, styles } from './ui'

interface DrawerContext { open: () => void }
const Context = createContext<DrawerContext | null>(null)
export function useAppDrawer() {
  const drawer = useContext(Context)
  if (!drawer) throw new Error('DrawerProvider is missing.')
  return drawer
}

const menu: { icon: IconName; label: string; href: Href }[] = [
  { icon: 'home', label: 'Home', href: '/' },
  { icon: 'auto_stories', label: 'Explore courses', href: '/catalog' },
  { icon: 'school', label: 'My learning', href: '/courses' },
  { icon: 'auto_stories', label: 'Learning notebook', href: '/notebook' },
  { icon: 'bolt', label: 'Practice', href: '/practice' },
  { icon: 'code', label: 'Projects', href: '/projects' },
  { icon: 'download', label: 'Saved offline', href: '/downloads' },
  { icon: 'schedule', label: 'My progress', href: '/progress' },
  { icon: 'code', label: 'Learning resources', href: '/resources' },
  { icon: 'person', label: 'Career profile', href: '/career-profile' },
  { icon: 'workspace_premium', label: 'Certificates', href: '/certificates' },
  { icon: 'credit_card', label: 'Payments', href: '/payments' },
  { icon: 'notifications', label: 'Classes & notices', href: '/notifications' },
]

function DrawerContent({ onClose }: { onClose: () => void }) {
  const { user, logout } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const name = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.username
  return <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right', 'bottom']} accessibilityViewIsModal>
    <View style={s.header}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <BrandMark />
        <Pressable accessibilityRole="button" accessibilityLabel="Close learning menu" onPress={onClose} style={styles.avatarButton}><Icon name="close" /></Pressable>
      </View>
      <DashedRule />
      <View style={s.account}><View style={s.accountIcon}><Icon name="person" color={colors.blue} size={24} /></View><View style={{ flex: 1 }}><Text style={s.menuLabel}>{name}</Text><Text style={s.muted}>Your learning account</Text></View></View>
    </View>
    <ScrollView contentContainerStyle={s.menu} showsVerticalScrollIndicator={false}>
      <Text style={s.groupLabel}>LEARNING & ACCOUNT</Text>
      {menu.map(item => <Pressable key={item.href.toString()} accessibilityRole="button" onPress={() => { onClose(); router.push(item.href) }}
        accessibilityState={{ selected: pathname === item.href }}
        style={({ pressed }) => [s.menuRow, pathname === item.href && { backgroundColor: colors.blueTint, borderColor: colors.blueTint }, pressed && { opacity: 0.55 }]}>
        <Icon name={item.icon} size={18} color={colors.muted} />
        <Text style={s.menuLabel}>{item.label}</Text>
        <Icon name="north_east" size={15} color={colors.muted} />
      </Pressable>)}
    </ScrollView>
    <View style={s.footer}>
      <Text style={s.muted}>A little progress. Every single day.</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Sign out" onPress={() => { onClose(); void logout().catch(() => undefined) }}
        style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="logout" size={18} /><Text style={s.signOut}>Sign out</Text>
      </Pressable>
    </View>
  </SafeAreaView>
}

export function DrawerProvider({ children, onVisibilityChange }: { children: ReactNode; onVisibilityChange?: (visible: boolean) => void }) {
  const [visible, setVisible] = useState(false)
  const [reduced, setReduced] = useState(true)
  const { width } = useWindowDimensions()
  const translateX = useRef(new Animated.Value(width)).current
  useEffect(() => { onVisibilityChange?.(visible) }, [visible, onVisibilityChange])
  useEffect(() => {
    let active = true
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduced(value) }).catch(() => undefined)
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced)
    return () => { active = false; listener.remove() }
  }, [])
  function open() {
    translateX.setValue(reduced ? 0 : width)
    setVisible(true)
    if (!reduced) requestAnimationFrame(() => Animated.timing(translateX, { toValue: 0, duration: 340, easing: Easing.bezier(0.77, 0, 0.175, 1), useNativeDriver: true }).start())
  }
  function close() {
    if (reduced) { setVisible(false); return }
    Animated.timing(translateX, { toValue: width, duration: 260, easing: Easing.bezier(0.77, 0, 0.175, 1), useNativeDriver: true })
      .start(({ finished }) => { if (finished) setVisible(false) })
  }
  return <Context.Provider value={{ open }}>
    {children}
    <Modal visible={visible} animationType="none" onRequestClose={close} presentationStyle="fullScreen">
      <Animated.View style={{ flex: 1, backgroundColor: colors.canvas, transform: [{ translateX }] }}>
        <DrawerContent onClose={close} />
      </Animated.View>
    </Modal>
  </Context.Provider>
}

const s = StyleSheet.create({
  groupLabel: { fontFamily: fonts.sansBold, fontSize: 10, letterSpacing: 1.2, color: colors.muted, paddingVertical: 16 },
  account: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.blueTint, borderRadius: 12, padding: 14 },
  accountIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderRadius: 12 },
  header: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, gap: 10, backgroundColor: colors.surface },
  muted: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 18, color: colors.muted },
  menu: { paddingHorizontal: 16, paddingBottom: 12 },
  menuRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: colors.line, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.surface, marginTop: 8 },
  menuLabel: { flex: 1, fontFamily: fonts.sansMedium, fontSize: 14, lineHeight: 20, color: colors.brand },
  footer: { padding: 16, gap: 8, backgroundColor: colors.surface },
  signOut: { fontFamily: fonts.sansMedium, fontSize: 13, lineHeight: 19, color: colors.blue },
})
