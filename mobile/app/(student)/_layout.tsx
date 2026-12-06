import { Stack } from 'expo-router'

export default function StudentLayout() {
  return <Stack>
    <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    <Stack.Screen name="course/[course]" options={{ title: 'Course overview' }} />
    <Stack.Screen name="lesson/[course]/[lesson]" options={{ title: 'Lesson workspace' }} />
    <Stack.Screen name="series/[course]" options={{ title: 'Video series' }} />
    <Stack.Screen name="notifications" options={{ title: 'Classes & notifications' }} />
    <Stack.Screen name="certificates" options={{ title: 'Certificates' }} />
    <Stack.Screen name="payments" options={{ title: 'Payments' }} />
    <Stack.Screen name="career-profile" options={{ title: 'Career profile' }} />
  </Stack>
}
