import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { setWeeklyGoal, type Dashboard } from './learning'
import { Icon } from './icons'
import { Button, colors, styles } from './ui'

const dayLetter = new Intl.DateTimeFormat('en-IN', { weekday: 'narrow' })
const longDay = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** The learner's weekly study goal and streak, shared by Home and My Progress. */
export function GoalCard({ data, refresh, defaultExpanded = false }: { data: Dashboard; refresh: () => void; defaultExpanded?: boolean }) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const [editing, setEditing] = useState(false)
  const [target, setTarget] = useState(data.goal.days_per_week)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const met = data.goal.active_days >= data.goal.days_per_week

  async function save() {
    setBusy(true)
    setError('')
    try {
      await setWeeklyGoal(target)
      setEditing(false)
      refresh()
    } catch {
      setError('The goal was not saved. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return <View style={[styles.card, { padding: 0, overflow: 'hidden' }]}>
    <Pressable accessibilityRole="button" style={styles.goalBanner} onPress={() => setExpanded(current => !current)}>
      <View style={[styles.goalIcon, { backgroundColor: colors.accentTint }]}><Icon name="bolt" size={21} /></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.goalEyebrow}>{data.streak.current ? 'YOUR STREAK' : 'FIRST FOR TODAY'}</Text>
        <Text style={styles.goalText}>{data.streak.current ? `${plural(data.streak.current, 'day')} streak · keep going` : 'Start a streak'}</Text>
      </View>
      <Text style={styles.chevron}>{expanded ? '⌄' : '›'}</Text>
    </Pressable>
    {expanded && <View style={{ padding: 16, paddingTop: 0, gap: 10 }}>
      <Text style={styles.muted}>
        {data.streak.active_today ? 'You studied today.' : data.streak.current ? 'Study today to keep your streak.' : 'Complete a lesson, quiz or video to start a streak.'}
        {' '}Longest: {plural(data.streak.longest, 'day')}.
      </Text>
      <View style={[styles.listRow, { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }]}>
        <Text style={styles.text}>This week: {data.goal.active_days} of {data.goal.days_per_week} days</Text>
        <View style={styles.weekRow}>
          {data.goal.week.map(entry => <View key={entry.date} style={[styles.dayChip, entry.active && styles.dayChipActive]}
            accessibilityLabel={`${longDay.format(new Date(entry.date))}: ${entry.active ? 'studied' : 'not studied'}`}>
            <Text style={[styles.dayChipText, entry.active && styles.dayChipTextActive]}>{dayLetter.format(new Date(entry.date))}</Text>
          </View>)}
        </View>
        <Text style={styles.muted}>{met ? 'Weekly goal reached.' : `${plural(data.goal.days_per_week - data.goal.active_days, 'more day')} to reach your goal.`}</Text>
        {editing ? <>
          <View style={styles.row}>
            {[1, 2, 3, 4, 5, 6, 7].map(n => <Pressable key={n} accessibilityRole="button" accessibilityState={{ selected: n === target }}
              onPress={() => setTarget(n)} style={[styles.dayChip, { flex: undefined, width: 40 }, n === target && styles.dayChipActive]}>
              <Text style={[styles.dayChipText, n === target && styles.dayChipTextActive]}>{n}</Text>
            </Pressable>)}
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.row}>
            <Button label={busy ? 'Saving…' : 'Save goal'} disabled={busy} onPress={() => void save()} />
            <Button label="Cancel" secondary disabled={busy} onPress={() => setEditing(false)} />
          </View>
        </> : <Pressable accessibilityRole="button" onPress={() => { setTarget(data.goal.days_per_week); setEditing(true) }}>
          <Text style={styles.linkText}>Change weekly goal</Text>
        </Pressable>}
      </View>
    </View>}
  </View>
}
