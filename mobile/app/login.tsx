import { useState } from 'react'
import { Linking, Pressable, StyleSheet, Text } from 'react-native'
import { ApiError, errorMessage } from '../src/api'
import { useAuth } from '../src/auth'
import { GoogleSignIn } from '../src/GoogleSignIn'
import { LoginShell } from '../src/LoginShell'
import { Button, Field, colors, fonts, styles } from '../src/ui'
import { DemoLogin } from '../src/DemoLogin'
import { DEMO_LOGIN_ENABLED } from '../src/demo-mode'

function AccountLogin({ onDemo }: { onDemo?: () => void }) {
  const { login, loginWithGoogle, register } = useAuth()
  const [isRegister, setIsRegister] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [googleCredential, setGoogleCredential] = useState<string | null>(null)
  const valid = !!username.trim() && !!password && (!isRegister || !!email.trim())

  async function signInWithGoogle(credential: string, linkingPassword?: string) {
    if (linkingPassword === undefined) setGoogleCredential(null)
    setError('')
    setBusy(true)
    try {
      await loginWithGoogle(credential, linkingPassword)
    } catch (failure) {
      const body = failure instanceof ApiError && failure.body && typeof failure.body === 'object'
        ? failure.body as { code?: string; detail?: string; email?: string } : undefined
      if (body?.code === 'account_link_required') {
        setGoogleCredential(credential)
        if (body.email) setUsername(body.email)
      }
      setError(body?.detail || errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  async function submit() {
    if (busy) return
    if (googleCredential) { await signInWithGoogle(googleCredential, password); return }
    if (!valid) return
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
    {!isRegister && <GoogleSignIn disabled={busy} onCredential={credential => void signInWithGoogle(credential)} />}
    <Field label="Email or username" keyboardType="email-address" autoCapitalize="none" autoComplete="username" autoCorrect={false}
      value={username} onChangeText={setUsername} editable={!busy} />
    {isRegister && <Field label="Email" keyboardType="email-address" autoComplete="email" autoCapitalize="none"
      value={email} onChangeText={setEmail} editable={!busy} />}
    <Field label="Password" autoComplete={isRegister ? 'new-password' : 'current-password'}
      secureTextEntry value={password} onChangeText={setPassword} editable={!busy} returnKeyType="go" onSubmitEditing={() => void submit()} />
    {!isRegister && <Pressable accessibilityRole="link" disabled={busy} accessibilityState={{ disabled: busy }} style={s.recovery} onPress={() => {
      void Linking.openURL('https://codinghubs.in/forgot-password').catch(() => setError('The recovery page could not be opened.'))
    }}><Text style={s.link}>Forgot password?</Text></Pressable>}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <Button label={busy ? 'Please wait…' : googleCredential ? 'Link Google & sign in' : isRegister ? 'Create account' : 'Sign in'}
      disabled={busy || (!googleCredential && !valid)} onPress={() => void submit()} />
    {googleCredential && <Button label="Use password login instead" secondary disabled={busy}
      onPress={() => { setGoogleCredential(null); setError(''); setPassword('') }} />}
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
