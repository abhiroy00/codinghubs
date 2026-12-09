import { exchangeCodeAsync, makeRedirectUri, useAuthRequest, useAutoDiscovery } from 'expo-auth-session'
import * as WebBrowser from 'expo-web-browser'
import { useEffect, useState } from 'react'
import { Platform, Text } from 'react-native'
import { Button, styles } from './ui'

WebBrowser.maybeCompleteAuthSession()

const CLIENT_ID = Platform.select({
  ios: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  android: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  default: undefined,
})

/** Native Google sign-in: exchanges an authorization code for an id_token "credential",
 * the same shape the website posts to /auth/google/. Requires EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID /
 * EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID (native OAuth client ids, not the website's web client id). */
export function GoogleSignIn({ onCredential, disabled = false }: { onCredential: (credential: string) => void; disabled?: boolean }) {
  const discovery = useAutoDiscovery('https://accounts.google.com')
  const redirectUri = makeRedirectUri({ scheme: 'codinghubs-learn' })
  const [request, response, promptAsync] = useAuthRequest(
    { clientId: CLIENT_ID ?? '', scopes: ['openid', 'profile', 'email'], redirectUri },
    discovery,
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!request || !discovery || !CLIENT_ID || !response) return
    if (response.type !== 'success') {
      if (response.type === 'error') setError('Google sign-in failed. Please try again.')
      return
    }
    let active = true
    setBusy(true)
    setError('')
    exchangeCodeAsync({
      clientId: CLIENT_ID,
      code: response.params.code,
      redirectUri,
      extraParams: request.codeVerifier ? { code_verifier: request.codeVerifier } : undefined,
    }, discovery)
      .then(result => {
        if (!active) return
        if (result.idToken) onCredential(result.idToken)
        else setError('Google did not return an identity token.')
      })
      .catch(() => { if (active) setError('Google sign-in failed. Please try again.') })
      .finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [response])

  if (!CLIENT_ID) return null

  return <>
    <Button label={busy ? 'Signing in…' : 'Continue with Google'} secondary disabled={disabled || busy || !request}
      onPress={() => void promptAsync()} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
  </>
}
