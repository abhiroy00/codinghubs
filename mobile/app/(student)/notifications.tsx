import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Linking, Text, View } from 'react-native'
import { api, change, errorMessage, list } from '../../src/api'
import { upcomingClasses, type ScheduledClass } from '../../src/learning'
import { storedPushDevice } from '../../src/push-device'
import { disablePush, enablePush, scheduleReminder } from '../../src/reminders'
import { Reveal } from '../../src/reveal'
import { Badge, Button, Screen, Status, styles, type BadgeTone } from '../../src/ui'

const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
interface Notice { id: number; label: string; title: string; starts_at: string; read_at: string | null }
interface Settings { email_enabled: boolean; email_available: boolean; push_available: boolean }

const joinStates: Record<string, { label: string; tone: BadgeTone }> = {
  available: { label: 'Live now', tone: 'success' },
  upcoming: { label: 'Upcoming', tone: 'info' },
  ended: { label: 'Ended', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  in_person: { label: 'In person', tone: 'info' },
  no_link: { label: 'Link pending', tone: 'neutral' },
}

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
  async function join() {
    setBusy(true)
    setMessage('')
    try {
      const details = await api<ScheduledClass>(`/lms/v1/sessions/${session.id}/join/`)
      if (details.join_url && /^https:\/\//i.test(details.join_url)) await Linking.openURL(details.join_url)
      else setMessage(details.join_state === 'upcoming' ? 'Joining opens 15 minutes before class.' : 'This meeting is unavailable.')
    } catch (error) { setMessage(errorMessage(error)) }
    finally { setBusy(false) }
  }
  const state = joinStates[session.join_state] ?? joinStates.no_link
  return <View style={styles.card}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <Text accessibilityRole="header" style={[styles.heading, { flex: 1 }]}>{session.title}</Text>
      <Badge tone={state.tone}>{state.label}</Badge>
    </View>
    <Text style={styles.text}>{dateFormat.format(new Date(session.starts_at))} IST</Text>
    <Text style={styles.muted}>{session.batch} · {session.provider ?? session.mode}</Text>
    {session.classroom && <Text style={styles.text}>{session.classroom.name} · {session.classroom.address}</Text>}
    {session.mode === 'online' && session.join_state !== 'ended' && session.join_state !== 'cancelled' &&
      <Button label="Join class" secondary disabled={busy} onPress={() => void join()} />}
    {Date.parse(session.starts_at) > Date.now() && <Button label={busy ? 'Setting reminder…' : 'Set reminder'} disabled={busy} onPress={() => void remind()} />}
    {message ? <Text style={styles.muted} accessibilityLiveRegion="polite">{message}</Text> : null}
  </View>
}

function NotificationSettings() {
  const settings = useQuery({ queryKey: ['notification-settings'], queryFn: () => api<Settings>('/lms/v1/notifications/settings/') })
  const device = useQuery({ queryKey: ['push-device'], queryFn: storedPushDevice })
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function update(kind: 'push' | 'email') {
    setBusy(true)
    setMessage('')
    try {
      if (kind === 'push') {
        await (device.data ? disablePush() : enablePush())
        await device.refetch()
      } else {
        await change('/lms/v1/notifications/settings/', 'PATCH', { email_enabled: !settings.data?.email_enabled })
        await settings.refetch()
      }
      setMessage('Notification preference saved.')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save your preference.') }
    finally { setBusy(false) }
  }

  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.heading}>Delivery preferences</Text>
    <Status pending={settings.isPending || device.isPending} error={settings.error || device.error}
      retry={() => { void settings.refetch(); void device.refetch() }} />
    {settings.data && <>
      {(settings.data.push_available || device.data) ? <Button secondary
        label={device.data ? 'Turn off push on this device' : 'Turn on push notifications'}
        disabled={busy || device.isPending} onPress={() => void update('push')} /> : null}
      {(settings.data.email_available || settings.data.email_enabled) && <Button secondary
        label={settings.data.email_enabled ? 'Turn off class emails' : 'Turn on class emails'}
        disabled={busy} onPress={() => void update('email')} />}
      {!settings.data.push_available && !settings.data.email_available && <Text style={styles.muted}>In-app notices and device reminders are available.</Text>}
    </>}
    {message ? <Text accessibilityLiveRegion="polite" style={styles.muted}>{message}</Text> : null}
  </View>
}

export default function NotificationsScreen() {
  const query = useQuery({ queryKey: ['upcoming-classes'], queryFn: upcomingClasses })
  const inbox = useQuery({ queryKey: ['class-inbox'], queryFn: () => list<Notice>('/lms/v1/notifications/') })
  const [marking, setMarking] = useState<number>()
  const [error, setError] = useState('')
  async function read(id: number) {
    setMarking(id)
    setError('')
    try {
      await change(`/lms/v1/notifications/${id}/read/`, 'POST', {})
      await inbox.refetch()
    } catch (failure) { setError(errorMessage(failure)) }
    finally { setMarking(undefined) }
  }
  return <Screen>
    <Reveal>
      <View>
        <Text style={styles.sectionHeading} accessibilityRole="header">Upcoming classes</Text>
        <Text style={styles.sectionSubtitle}>Your live sessions, reminders and notices</Text>
      </View>
    </Reveal>
    <Status pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {query.data?.length === 0 && <Text style={styles.text}>No upcoming classes are scheduled.</Text>}
    {query.data?.map((session, index) => <Reveal key={session.id} delay={60 + Math.min(index, 6) * 50}>
      <ClassCard session={session} />
    </Reveal>)}
    {query.data && <Button label="Refresh timetable" secondary onPress={() => void query.refetch()} disabled={query.isFetching} />}
    <Reveal delay={120}><NotificationSettings /></Reveal>
    <Reveal delay={160}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={styles.heading} accessibilityRole="header">Notifications</Text>
        {(inbox.data?.filter(item => !item.read_at).length ?? 0) > 0 &&
          <Badge tone="warning">{inbox.data!.filter(item => !item.read_at).length} unread</Badge>}
      </View>
    </Reveal>
    <Status pending={inbox.isPending} error={inbox.error} retry={() => void inbox.refetch()} />
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {inbox.data?.length === 0 && <Text style={styles.muted}>No class notifications yet.</Text>}
    {inbox.data?.map((item, index) => <Reveal key={item.id} delay={180 + Math.min(index, 6) * 50}>
      <View style={styles.card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text style={[styles.heading, { flex: 1 }]}>{item.label}</Text>
          {!item.read_at ? null : <Badge tone="neutral">Read</Badge>}
        </View>
        <Text style={styles.text}>{item.title}</Text>
        <Text style={styles.muted}>{dateFormat.format(new Date(item.starts_at))} IST</Text>
        {!item.read_at && <Button label="Mark as read" disabled={marking !== undefined} secondary onPress={() => void read(item.id)} />}
      </View>
    </Reveal>)}
    {inbox.data && <Button label="Refresh notifications" secondary disabled={inbox.isFetching} onPress={() => void inbox.refetch()} />}
  </Screen>
}
