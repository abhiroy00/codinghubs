import { Tabs } from 'expo-router'
import { Text } from 'react-native'
import { colors } from '../../../src/ui'

export default function StudentTabs() {
  return <Tabs screenOptions={{ tabBarActiveTintColor: colors.brand, tabBarInactiveTintColor: colors.muted }}>
    <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color }) => <Text style={{ color }}>⌂</Text> }} />
    <Tabs.Screen name="catalog" options={{ title: 'Catalog', tabBarIcon: ({ color }) => <Text style={{ color }}>▤</Text> }} />
    <Tabs.Screen name="courses" options={{ title: 'My courses', tabBarIcon: ({ color }) => <Text style={{ color }}>▣</Text> }} />
    <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ color }) => <Text style={{ color }}>◎</Text> }} />
  </Tabs>
}
