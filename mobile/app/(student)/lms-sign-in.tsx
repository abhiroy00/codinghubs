import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { Text } from 'react-native'
import { ApiError, errorMessage } from '../../src/api'
import { useAuth } from '../../src/auth'
import { lmsDestination } from '../../src/lms-destination'
import { Button, Field, Screen, styles } from '../../src/ui'

export default function LmsSignIn() {
  const params = useLocalSearchParams<{ course?: string; destination?: string }>()
  const router = useRouter()
  const { login, user } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)
  const target = lmsDestination(params.course, params.destination)
  async function submit() {
    if (submitting.current || !username.trim() || !password) return
    submitting.current = true; setBusy(true); setError('')
    try {
      await login(username.trim(), password)
      setPassword('')
      router.replace(target)
    } catch (failure) {
      setError(failure instanceof ApiError && failure.status === 401 ? 'Check your LMS username and password.' : errorMessage(failure))
    } finally { submitting.current = false; setBusy(false) }
  }
  if (user && user.id >= 0) return <Redirect href={target} />
  return <Screen>
    <Text accessibilityRole="header" style={styles.title}>Your LMS account</Text>
      <Text style={styles.muted}>Use your existing account. Your courses and videos stay inside this app.</Text>
      <Field label="LMS username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} autoComplete="username" editable={!busy} />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" editable={!busy} returnKeyType="go" onSubmitEditing={() => void submit()} />
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Button label={busy ? 'Signing in…' : 'Sign in & continue'} disabled={busy || !username.trim() || !password} onPress={() => void submit()} />
      <Button label="Keep browsing demo" secondary disabled={busy} onPress={() => router.back()} />
  </Screen>
}
