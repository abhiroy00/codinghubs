import { useState } from 'react'
import { Linking, Pressable, StyleSheet, Text } from 'react-native'
import { ApiError, errorMessage } from '../src/api'
import { useAuth } from '../src/auth'
import { LoginShell } from '../src/LoginShell'
import { Button, Field, colors, fonts, styles } from '../src/ui'
import { DemoLogin } from '../src/DemoLogin'
import { DEMO_LOGIN_ENABLED } from '../src/demo-mode'

function AccountLogin({ onDemo }: { onDemo?: () => void }) {
  const { login, register } = useAuth()
  const [isRegister, setIsRegister] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const valid = !!username.trim() && !!password && (!isRegister || !!email.trim())

  async function submit() {
    if (busy || !valid) return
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

  return <LoginShell register={isRegister}>
    <Field label="Username" autoCapitalize="none" autoComplete="username" autoCorrect={false}
      value={username} onChangeText={setUsername} editable={!busy} />
    {isRegister && <Field label="Email" keyboardType="email-address" autoComplete="email" autoCapitalize="none"
      value={email} onChangeText={setEmail} editable={!busy} />}
    <Field label="Password" autoComplete={isRegister ? 'new-password' : 'current-password'}
      secureTextEntry value={password} onChangeText={setPassword} editable={!busy} returnKeyType="go" onSubmitEditing={() => void submit()} />
    {!isRegister && <Pressable accessibilityRole="link" disabled={busy} accessibilityState={{ disabled: busy }} style={s.recovery} onPress={() => {
      void Linking.openURL('https://codinghubs.in/forgot-password').catch(() => setError('The recovery page could not be opened.'))
    }}><Text style={s.link}>Forgot password?</Text></Pressable>}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <Button label={busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
      disabled={busy || !valid} onPress={() => void submit()} />
    <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy }} style={s.switchAccount}
      onPress={() => { setError(''); setIsRegister(!isRegister) }}>
      <Text style={s.prompt}>{isRegister ? 'Already registered? ' : 'New here? '}<Text style={s.link}>{isRegister ? 'Sign in' : 'Create account'}</Text></Text>
    </Pressable>
    {onDemo && <Button label="Try demo instead" secondary disabled={busy} onPress={onDemo} />}
  </LoginShell>
}

export default function Login() {
  const [realAccount, setRealAccount] = useState(false)
  return DEMO_LOGIN_ENABLED && !realAccount
    ? <DemoLogin onLmsSignIn={() => setRealAccount(true)} />
    : <AccountLogin onDemo={DEMO_LOGIN_ENABLED ? () => setRealAccount(false) : undefined} />
}

const s = StyleSheet.create({
  recovery: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-end', marginTop: -12, marginBottom: -8 },
  switchAccount: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingTop: 4, borderTopWidth: 1, borderColor: colors.line },
  prompt: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 21, color: colors.muted, textAlign: 'center' },
  link: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.blue },
})
