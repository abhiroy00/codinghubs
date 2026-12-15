import { Stack } from 'expo-router'
import { View } from 'react-native'
import { DrawerProvider } from '../../src/drawer'
import { colors, fonts } from '../../src/theme'

export default function StudentLayout() {
  return <View style={{ flex: 1, backgroundColor: colors.canvas }}>
    <DrawerProvider>
    <Stack screenOptions={{ contentStyle: { backgroundColor: colors.canvas }, headerStyle: { backgroundColor: colors.chrome }, headerShadowVisible: false, headerTintColor: colors.ink, headerTitleStyle: { fontFamily: fonts.sansSemiBold, fontSize: 17 } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="downloads" options={{ title: 'Saved offline' }} />
      <Stack.Screen name="projects" options={{ title: 'Projects' }} />
      <Stack.Screen name="sample-class" options={{ title: 'Sample class' }} />
      <Stack.Screen name="lms-sign-in" options={{ title: 'LMS sign-in' }} />
      <Stack.Screen name="resources" options={{ title: 'Learning resources' }} />
      <Stack.Screen name="progress" options={{ title: 'My progress' }} />
      <Stack.Screen name="analytics" options={{ title: 'Learning analytics' }} />
      <Stack.Screen name="notebook" options={{ title: 'Learning notebook' }} />
      <Stack.Screen name="discussions" options={{ title: 'Doubts & discussion' }} />
      <Stack.Screen name="discussions/[id]" options={{ title: 'Discussion' }} />
      <Stack.Screen name="course/[course]" options={{ title: 'Course overview' }} />
      <Stack.Screen name="lesson/[course]/[lesson]" options={{ title: 'Lesson workspace' }} />
      <Stack.Screen name="series/[course]" options={{ title: 'Video series' }} />
      <Stack.Screen name="notifications" options={{ title: 'Classes & notifications' }} />
      <Stack.Screen name="ai-tutor" options={{ title: 'AI Tutor' }} />
      <Stack.Screen name="certificates" options={{ title: 'Certificates' }} />
      <Stack.Screen name="payments" options={{ title: 'Payments' }} />
      <Stack.Screen name="career-profile" options={{ title: 'Career profile' }} />
      <Stack.Screen name="web" options={{ title: 'Coding Hubs' }} />
    </Stack>
    </DrawerProvider>
  </View>
}
