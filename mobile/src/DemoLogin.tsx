import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useAuth } from './auth'
import { LoginShell } from './LoginShell'
import { demoIdentifier, DEMO_CONTACTS, DEMO_OTP, DEMO_PASSWORD, type DemoChannel, type DemoMethod } from './demo-session'
import { Button, Field, colors, fonts, styles } from './ui'

const channels: { key: DemoChannel; label: string }[] = [{ key: 'email', label: 'Email' }, { key: 'mobile', label: 'Mobile number' }]

export function DemoLogin({ onLmsSignIn }: { onLmsSignIn?: () => void }) {
  const { loginDemo } = useAuth()
  const [channel, setChannel] = useState<DemoChannel>('email')
  const [method, setMethod] = useState<DemoMethod>('password')
  const [identifier, setIdentifier] = useState(DEMO_CONTACTS.email)
  const [secret, setSecret] = useState(DEMO_PASSWORD)
  const [requested, setRequested] = useState(false)
  const [error, setError] = useState('')

  function reset() { setSecret(''); setRequested(false); setError('') }
  function requestCode() {
    try { demoIdentifier(channel, identifier); setRequested(true); setSecret(''); setError('') }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Check the contact you entered.') }
  }
  function submit() {
    try { setError(''); loginDemo(channel, identifier, method, secret) }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Demo sign-in failed.') }
  }
  const needsSecret = method === 'password' || requested
  return <LoginShell demo>
    <View style={s.tabs}>{channels.map(item => <Pressable key={item.key} accessibilityRole="button"
      accessibilityState={{ selected: channel === item.key }}
      onPress={() => { setChannel(item.key); setIdentifier(DEMO_CONTACTS[item.key]); setSecret(method === 'password' ? DEMO_PASSWORD : ''); setRequested(false); setError('') }} style={[s.tab, channel === item.key && s.selectedTab]}>
      <Text style={[s.tabText, channel === item.key && s.selectedText]}>{item.label}</Text>
    </Pressable>)}</View>
    <Field label={channel === 'email' ? 'Email address' : 'Mobile number'}
      value={identifier} onChangeText={value => { setIdentifier(value); reset() }}
      keyboardType={channel === 'email' ? 'email-address' : 'phone-pad'}
      placeholder={DEMO_CONTACTS[channel]}
      autoCapitalize="none" autoCorrect={false} maxLength={channel === 'email' ? 254 : 24} />
    <View style={s.methodRow}>{(['otp', 'password'] as const).map(value => <Pressable key={value} accessibilityRole="button"
      accessibilityState={{ selected: method === value }} onPress={() => { setMethod(value); setSecret(value === 'password' ? DEMO_PASSWORD : ''); setRequested(false); setError('') }} style={s.method}>
      <Text style={[s.methodText, method === value && s.methodSelected]}>{value === 'otp' ? 'Use OTP' : 'Use password'}</Text>
    </Pressable>)}</View>
    {needsSecret && <Field label={method === 'otp' ? 'Demo OTP' : 'Demo password'} value={secret} onChangeText={setSecret}
      keyboardType={method === 'otp' ? 'number-pad' : 'default'} secureTextEntry={method === 'password'} autoCapitalize="none" autoCorrect={false}
      maxLength={method === 'otp' ? 6 : 128} placeholder={method === 'otp' ? '6-digit code' : 'Enter demo password'} />}
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <Button label={method === 'otp' && !requested ? 'Get demo OTP' : 'Sign in'}
      disabled={!identifier.trim() || (needsSecret && !secret)} onPress={method === 'otp' && !requested ? requestCode : submit} />
    {onLmsSignIn && <Button label="Use my LMS account" secondary onPress={onLmsSignIn} />}
    <View style={s.demoNote}>
      <Text style={s.hint}>{channel === 'email' ? 'Email' : 'Mobile'}: {DEMO_CONTACTS[channel]}</Text>
      <Text accessibilityLiveRegion="polite" style={s.hint}>{method === 'otp' ? `Demo OTP: ${DEMO_OTP}` : `Password: ${DEMO_PASSWORD}`}</Text>
      <Text style={s.disclosure}>{method === 'otp' ? 'Demo only. No OTP is sent.' : 'Local demo account.'}</Text>
    </View>
  </LoginShell>
}

const s = StyleSheet.create({
  tabs: { flexDirection: 'row', padding: 4, borderRadius: 12, backgroundColor: colors.subtle, borderWidth: 1, borderColor: colors.line },
  tab: { flex: 1, minHeight: 48, paddingHorizontal: 4, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  selectedTab: { backgroundColor: colors.blue },
  tabText: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.muted },
  selectedText: { fontFamily: fonts.sansSemiBold, color: colors.onPrimary },
  methodRow: { flexDirection: 'row', gap: 24 },
  method: { minHeight: 48, justifyContent: 'center' },
  methodText: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  methodSelected: { color: colors.blue, textDecorationLine: 'underline', fontFamily: fonts.sansSemiBold },
  demoNote: { backgroundColor: colors.blueTint, padding: 12, borderRadius: 10, gap: 5 },
  hint: { fontFamily: fonts.sansSemiBold, fontSize: 12, lineHeight: 18, color: colors.brand },
  disclosure: { fontFamily: fonts.sans, fontSize: 11, lineHeight: 17, color: colors.muted },
})
