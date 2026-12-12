import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useFonts } from 'expo-font'
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter'
import { clearLastNotificationResponse, useLastNotificationResponse } from 'expo-notifications'
import { DefaultTheme, Stack, ThemeProvider, useRootNavigationState, useRouter } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { AppState, Text } from 'react-native'
import { AuthProvider, useAuth } from '../src/auth'
import { configureLearningSync } from '../src/learning-sync'
import { appEntryStage } from '../src/app-entry'
import { LaunchScreen } from '../src/LaunchScreen'
import { Button, colors, Screen, styles } from '../src/ui'

const queryClient = configureLearningSync(new QueryClient({ defaultOptions: { queries: { staleTime: 30000, retry: false } } }))
const navigationTheme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, primary: colors.blue, background: colors.canvas, card: colors.chrome, text: colors.ink, border: colors.line } }
void SplashScreen.preventAutoHideAsync().catch(() => undefined)

function Routes({ startupMinimumElapsed }: { startupMinimumElapsed: boolean }) {
  const { checking, failed, retry, logout, user } = useAuth()
  const stage = appEntryStage({ checking, failed, authenticated: !!user })
  const router = useRouter()
  const navigation = useRootNavigationState()
  const response = useLastNotificationResponse()
  useEffect(() => {
    if (stage === 'app' && navigation?.key && response?.notification.request.content.data?.screen === 'notifications') {
      clearLastNotificationResponse()
      router.push('/notifications')
    }
  }, [navigation?.key, response, router, stage])
  if (checking || !startupMinimumElapsed) return <LaunchScreen />
  if (stage === 'restoring') return <Screen topInset>
    <Text style={styles.title}>Coding Hub Learn</Text>
    <Text style={styles.error}>Your session could not be restored. Check your connection and try again.</Text>
    <Button label="Try again" onPress={retry} />
    <Button label="Sign out" secondary onPress={() => { void logout().catch(() => undefined) }} />
  </Screen>
  return <Stack screenOptions={{ contentStyle: { backgroundColor: colors.canvas } }}>
    <Stack.Protected guard={stage === 'login'}><Stack.Screen name="login" options={{ headerShown: false }} /></Stack.Protected>
    <Stack.Protected guard={stage === 'app'}><Stack.Screen name="(student)" options={{ headerShown: false }} /></Stack.Protected>
  </Stack>
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold,
    MaterialSymbolsRounded: require('../assets/fonts/MaterialSymbolsRounded.ttf'),
  })
  const fontsReady = fontsLoaded || !!fontError
  const [startupMinimumElapsed, setStartupMinimumElapsed] = useState(false)
  useEffect(() => {
    if (!fontsReady) return
    const timer = setTimeout(() => setStartupMinimumElapsed(true), 900)
    return () => clearTimeout(timer)
  }, [fontsReady])
  useEffect(() => {
    if (AppState.currentState) focusManager.setFocused(AppState.currentState === 'active')
    const listener = AppState.addEventListener('change', state => focusManager.setFocused(state === 'active'))
    return () => listener.remove()
  }, [])
  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync()
  }, [fontsLoaded, fontError])
  if (!fontsLoaded && !fontError) return null
  return <QueryClientProvider client={queryClient}><ThemeProvider value={navigationTheme}><AuthProvider>
    <StatusBar style="dark" />
    <Routes startupMinimumElapsed={startupMinimumElapsed} />
  </AuthProvider></ThemeProvider></QueryClientProvider>
}
