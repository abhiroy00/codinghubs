import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Linking, Text, View } from 'react-native'
import { upcomingClasses, type ScheduledClass } from '../../src/learning'
import { scheduleReminder } from '../../src/reminders'
import { Button, Screen, Status, styles } from '../../src/ui'

const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })

function ClassCard({ session }: { session: ScheduledClass }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function remind() {
    setBusy(true)
    try {
      await scheduleReminder(session)
      setMessage('Reminder set on this device.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not set a reminder.')
    } finally {
      setBusy(false)
    }
  }
  const url = session.join_url
  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.heading}>{session.title}</Text>
    <Text style={styles.text}>{dateFormat.format(new Date(session.starts_at))} IST</Text>
    <Text style={styles.muted}>{session.batch.name} · {session.batch.mode}</Text>
    {session.batch.classroom && <Text style={styles.text}>{session.batch.classroom.name} · {session.batch.classroom.address}</Text>}
    {url && /^https:\/\//i.test(url) && <Button label="Open meeting" secondary
      onPress={() => void Linking.openURL(url).catch(() => setMessage('The meeting could not be opened.'))} />}
    {Date.parse(session.starts_at) > Date.now() && <Button label={busy ? 'Setting reminder…' : 'Set reminder'} disabled={busy} onPress={() => void remind()} />}
    {message ? <Text style={styles.muted} accessibilityLiveRegion="polite">{message}</Text> : null}
  </View>
}

export default function NotificationsScreen() {
  const query = useQuery({ queryKey: ['upcoming-classes'], queryFn: upcomingClasses })
  return <Screen>
    <Text style={styles.title} accessibilityRole="header">Upcoming classes</Text>
    <Status pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {query.data?.length === 0 && <Text style={styles.text}>No upcoming classes are scheduled.</Text>}
    {query.data?.map(session => <ClassCard key={session.id} session={session} />)}
  </Screen>
}
