import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { clearLastNotificationResponse, useLastNotificationResponse } from 'expo-notifications'
import { Stack, useRootNavigationState, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { AppState, Text } from 'react-native'
import { AuthProvider, useAuth } from '../src/auth'
import { Button, colors, Screen, Status, styles } from '../src/ui'

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30000, retry: false } } })

function Routes() {
  const { checking, failed, retry, logout, user } = useAuth()
  const router = useRouter()
  const navigation = useRootNavigationState()
  const response = useLastNotificationResponse()
  useEffect(() => {
    if (user && navigation?.key && response?.notification.request.content.data?.screen === 'notifications') {
      clearLastNotificationResponse()
      router.push('/notifications')
    }
  }, [navigation?.key, response, router, user])
  if (checking || failed) return <Screen topInset>
    <Text style={styles.title}>Coding Hub Learn</Text>
    {checking ? <Status pending /> : <>
      <Text style={styles.error}>Your session could not be restored. Check your connection and try again.</Text>
      <Button label="Try again" onPress={retry} />
      <Button label="Sign out" secondary onPress={() => { void logout().catch(() => undefined) }} />
    </>}
  </Screen>
  return <Stack screenOptions={{ contentStyle: { backgroundColor: colors.canvas } }}>
    <Stack.Protected guard={!user}><Stack.Screen name="login" options={{ title: 'Coding Hub Learn' }} /></Stack.Protected>
    <Stack.Protected guard={!!user}><Stack.Screen name="(student)" options={{ headerShown: false }} /></Stack.Protected>
  </Stack>
}

export default function RootLayout() {
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => focusManager.setFocused(state === 'active'))
    return () => listener.remove()
  }, [])
  return <QueryClientProvider client={queryClient}><AuthProvider>
    <StatusBar style="dark" />
    <Routes />
  </AuthProvider></QueryClientProvider>
}
