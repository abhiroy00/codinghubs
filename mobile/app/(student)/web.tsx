import { useCallback, useRef, type ComponentType, type ReactElement, type RefObject } from 'react'
import { ActivityIndicator, BackHandler, Linking, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { WebView as NativeWebView } from 'react-native-webview'
import { Button, colors, styles } from '../../src/ui'

type WebViewHandle = InstanceType<typeof NativeWebView>
type WebViewAdapterProps = {
  ref: RefObject<WebViewHandle | null>
  source: { uri: string }
  style: StyleProp<ViewStyle>
  originWhitelist: string[]
  sharedCookiesEnabled: boolean
  cacheEnabled: boolean
  javaScriptEnabled: boolean
  domStorageEnabled: boolean
  startInLoadingState: boolean
  renderLoading: () => ReactElement
  renderError: (domain: string | undefined, code: number, description: string) => ReactElement
  onNavigationStateChange: (state: { canGoBack: boolean }) => void
  onShouldStartLoadWithRequest: (request: { url: string; isTopFrame: boolean }) => boolean
  onOpenWindow: (event: { nativeEvent: { targetUrl: string } }) => void
}

// WebView 14's declaration currently resolves to `never` with this React Native type set.
// Keep the adapter limited to the props this screen uses and preserve runtime behavior.
const WebView = NativeWebView as unknown as ComponentType<WebViewAdapterProps>

function codingHubsUrl(value?: string) {
  if (!value) return null
  try {
    const target = new URL(value)
    if (target.protocol !== 'https:' || !['codinghubs.in', 'www.codinghubs.in'].includes(target.hostname.toLowerCase())
      || target.username || target.password) return null
    target.hostname = 'codinghubs.in'
    return target.href
  } catch {
    return null
  }
}

function Loading() {
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.canvas }}>
    <ActivityIndicator color={colors.blue} />
    <Text style={styles.muted}>Loading Coding Hubs content…</Text>
  </View>
}

function Failed({ onRetry, label = 'Try again' }: { onRetry: () => void; label?: string }) {
  return <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: colors.canvas }}>
    <Text accessibilityRole="header" style={styles.heading}>Content could not be loaded</Text>
    <Text style={styles.muted}>Check your connection, then try again.</Text>
    <Button label={label} secondary onPress={onRetry} />
  </View>
}

export default function WebContentScreen() {
  const { url: requestedUrl } = useLocalSearchParams<{ url?: string }>()
  const router = useRouter()
  const web = useRef<WebViewHandle>(null)
  const canGoBack = useRef(false)
  const source = codingHubsUrl(requestedUrl)

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack.current) return false
      web.current?.goBack()
      return true
    })
    return () => subscription.remove()
  }, []))

  const openDestination = useCallback((value: string) => {
    const internal = codingHubsUrl(value)
    if (internal) router.push({ pathname: '/web', params: { url: internal } })
    else void Linking.openURL(value).catch(() => undefined)
  }, [router])

  if (!source) return <Failed label="Go back" onRetry={() => router.back()} />

  return <WebView
    ref={web}
    source={{ uri: source }}
    style={{ flex: 1, backgroundColor: colors.canvas }}
    originWhitelist={['https://codinghubs.in', 'https://www.codinghubs.in']}
    sharedCookiesEnabled
    cacheEnabled={false}
    javaScriptEnabled
    domStorageEnabled
    startInLoadingState
    renderLoading={() => <Loading />}
    renderError={(_errorDomain: string | undefined, _errorCode: number, _errorDescription: string) =>
      <Failed onRetry={() => web.current?.reload()} />}
    onNavigationStateChange={state => { canGoBack.current = state.canGoBack }}
    onShouldStartLoadWithRequest={request => {
      if (request.url === 'about:blank') return true
      const internal = codingHubsUrl(request.url)
      if (internal) return true
      if (request.isTopFrame) void Linking.openURL(request.url).catch(() => undefined)
      return false
    }}
    onOpenWindow={event => openDestination(event.nativeEvent.targetUrl)}
  />
}
