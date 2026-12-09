import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { Dashboard } from './learning'
import { Icon } from './icons'
import { colors, fonts, styles } from './ui'

const longDay = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })
const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' })
const shortDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' })

/** Classes in the next 14 days and assignments needing the learner, merged into one short list. */
export function UpcomingWork({ data, limit = 4 }: { data: Dashboard; limit?: number }) {
  const router = useRouter()
  const items = [
    ...data.resubmit.map(item => ({ key: `r-${item.slug}`, icon: 'check_circle' as const, tint: colors.accentTint,
      title: item.title, detail: `Resubmit assignment · scored ${item.score}%`,
      onPress: item.course_slug ? () => router.push({ pathname: '/lesson/[course]/[lesson]', params: { course: item.course_slug!, lesson: item.slug } }) : undefined })),
    ...data.upcoming_classes.map(session => ({ key: `c-${session.id}`, icon: 'schedule' as const, tint: colors.blueTint,
      title: session.title, detail: `${longDay.format(new Date(session.starts_at))}, ${time.format(new Date(session.starts_at))} · ${session.mode === 'online' ? 'Online' : session.classroom?.name ?? 'Classroom'}`,
      onPress: () => router.push('/notifications') })),
    ...data.awaiting_review.map(item => ({ key: `a-${item.slug}`, icon: 'auto_stories' as const, tint: colors.brandTint,
      title: item.title, detail: `Assignment awaiting review since ${shortDate.format(new Date(item.submitted_at))}`,
      onPress: item.course_slug ? () => router.push({ pathname: '/lesson/[course]/[lesson]', params: { course: item.course_slug!, lesson: item.slug } }) : undefined })),
  ].slice(0, limit)
  if (!items.length) return null
  return <View style={styles.card}>
    <View style={s.head}>
      <Text style={styles.heading} accessibilityRole="header">Coming up</Text>
      <Pressable accessibilityRole="button" onPress={() => router.push('/notifications')}><Text style={styles.linkText}>All classes</Text></Pressable>
    </View>
    {items.map(item => {
      const Row = item.onPress ? Pressable : View
      return <Row key={item.key} accessibilityRole={item.onPress ? 'button' : undefined} style={s.row} onPress={item.onPress}>
        <View style={[s.icon, { backgroundColor: item.tint }]}><Icon name={item.icon} size={20} color={colors.brand} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.text, { fontFamily: fonts.sansSemiBold }]} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.muted} numberOfLines={2}>{item.detail}</Text>
        </View>
      </Row>
    })}
  </View>
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, minHeight: 48 },
  icon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
})
