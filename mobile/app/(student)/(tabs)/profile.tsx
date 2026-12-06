import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { api, change, errorMessage, type User } from '../../../src/api'
import { useAuth } from '../../../src/auth'
import { Button, Field, Screen, Status, styles } from '../../../src/ui'

type Certificates = { certificates: { code: string; course_name: string; issued_on: string; status: string }[] }

export default function Profile() {
  const { user, logout, updateUser } = useAuth()
  const router = useRouter()
  const [first, setFirst] = useState(user?.first_name ?? '')
  const [last, setLast] = useState(user?.last_name ?? '')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>()
  const certificates = useQuery({ queryKey: ['certificates'], queryFn: () => api<Certificates>('/certificates/mine/') })

  async function save() {
    setBusy(true)
    setNotice(undefined)
    try {
      const data = await change<{ user: User }>('/auth/profile/', 'PATCH', { first_name: first, last_name: last })
      updateUser(data.user)
      setFirst(data.user.first_name)
      setLast(data.user.last_name)
      setNotice({ text: 'Profile saved.' })
    } catch (error) {
      setNotice({ text: errorMessage(error), error: true })
    } finally {
      setBusy(false)
    }
  }

  return <Screen>
    <Text style={styles.title} accessibilityRole="header">Profile</Text>
    <View style={styles.card}>
      <Text style={styles.heading}>{user?.username}</Text>
      {user?.email ? <Text style={styles.text}>{user.email}</Text> : null}
      {user?.phone ? <Text style={styles.text}>{user.phone}</Text> : null}
      <Field label="First name" autoComplete="given-name" maxLength={150} value={first} onChangeText={setFirst} editable={!busy} />
      <Field label="Last name" autoComplete="family-name" maxLength={150} value={last} onChangeText={setLast} editable={!busy} />
      {notice && <Text accessibilityLiveRegion="polite" style={notice.error ? styles.error : styles.text}>{notice.text}</Text>}
      <Button label={busy ? 'Saving…' : 'Save profile'} onPress={() => void save()} disabled={busy} />
    </View>
    <Button label="Career profile: education, skills, photo and resume" secondary onPress={() => router.push('/career-profile')} />
    <Text style={styles.heading} accessibilityRole="header">Institute certificates</Text>
    <Status pending={certificates.isPending} error={certificates.error} retry={() => void certificates.refetch()} />
    {certificates.data?.certificates.length === 0 && <Text style={styles.muted}>No institute certificates yet.</Text>}
    {certificates.data?.certificates.map(certificate => <View key={certificate.code} style={styles.card}>
      <Text style={styles.heading}>{certificate.course_name}</Text>
      <Text style={styles.text}>{certificate.code}</Text>
      <Text style={styles.muted}>{certificate.status} · Issued {certificate.issued_on}</Text>
    </View>)}
    <Button label="Sign out" secondary disabled={busy} onPress={() => { void logout().catch(() => undefined) }} />
  </Screen>
}
