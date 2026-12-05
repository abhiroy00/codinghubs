import { useState } from 'react'
import { KeyboardAvoidingView, Linking, Platform, Text, View } from 'react-native'
import { ApiError, errorMessage } from '../src/api'
import { useAuth } from '../src/auth'
import { Button, Field, Screen, styles } from '../src/ui'

export default function Login() {
  const { login, register } = useAuth()
  const [isRegister, setIsRegister] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (busy) return
    setError('')
    setBusy(true)
    try {
      if (isRegister) await register({ username: username.trim(), email: email.trim(), password })
      else await login(username.trim(), password)
    } catch (failure) {
      setError(failure instanceof ApiError && failure.status === 401 ? 'Check your username and password.' : errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <Screen>
      <Text style={styles.title} accessibilityRole="header">{isRegister ? 'Create an account' : 'Welcome to Coding Hub Learn'}</Text>
      <Text style={styles.muted}>{isRegister ? 'Create an account to keep your learning progress.' : 'Sign in with the account you use on Coding Hubs.'}</Text>
      <View style={styles.card}>
        <Field label="Username" autoCapitalize="none" autoComplete="username" autoCorrect={false}
          value={username} onChangeText={setUsername} editable={!busy} />
        {isRegister && <Field label="Email" keyboardType="email-address" autoComplete="email" autoCapitalize="none"
          value={email} onChangeText={setEmail} editable={!busy} />}
        <Field label="Password" autoComplete={isRegister ? 'new-password' : 'current-password'}
          secureTextEntry value={password} onChangeText={setPassword} editable={!busy} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Button label={busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          disabled={busy || !username.trim() || !password || (isRegister && !email.trim())}
          onPress={() => void submit()} />
      </View>
      <Button label={isRegister ? 'Back to sign in' : 'Create an account'} disabled={busy} secondary
        onPress={() => { setError(''); setIsRegister(!isRegister) }} />
      {!isRegister && <Button label="Reset password on the website" secondary disabled={busy} onPress={() => {
        void Linking.openURL('https://codinghubs.in/forgot-password').catch(() => setError('The recovery page could not be opened.'))
      }} />}
    </Screen>
  </KeyboardAvoidingView>
}
