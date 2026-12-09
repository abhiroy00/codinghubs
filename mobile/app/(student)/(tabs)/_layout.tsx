import { Tabs } from 'expo-router'
import { useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from '../../../src/icons'
import type { IconName } from '../../../src/theme'
import { colors, styles } from '../../../src/ui'

function TabIcon({ icon, focused }: { icon: IconName; focused: boolean }) {
  return <View style={[styles.tabIconWrap, focused && styles.tabIconWrapActive]}>
    <Icon name={icon} size={21} color={focused ? colors.onPrimary : colors.muted} />
  </View>
}

export default function StudentTabs() {
  const insets = useSafeAreaInsets()
  const { fontScale } = useWindowDimensions()
  return <Tabs screenOptions={{
    headerShown: false, sceneStyle: { backgroundColor: colors.canvas }, tabBarActiveTintColor: colors.blue, tabBarInactiveTintColor: colors.muted,
    tabBarStyle: [styles.tabBar, { height: 62 + Math.max(0, fontScale - 1) * 28 + Math.max(insets.bottom, 8), paddingBottom: Math.max(insets.bottom, 8) }],
    tabBarLabelStyle: styles.tabLabel, tabBarItemStyle: { paddingTop: 2 },
  }}>
    <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ focused }) => <TabIcon icon="home" focused={focused} /> }} />
    <Tabs.Screen name="catalog" options={{ title: 'Courses', tabBarIcon: ({ focused }) => <TabIcon icon="auto_stories" focused={focused} /> }} />
    <Tabs.Screen name="courses" options={{ title: 'My learning', tabBarIcon: ({ focused }) => <TabIcon icon="school" focused={focused} /> }} />
    <Tabs.Screen name="practice" options={{ title: 'Practice', tabBarIcon: ({ focused }) => <TabIcon icon="bolt" focused={focused} /> }} />
    <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ focused }) => <TabIcon icon="person" focused={focused} /> }} />
  </Tabs>
}
