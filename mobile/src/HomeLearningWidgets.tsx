import { Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import { useState } from 'react'
import { api, errorMessage } from './api'
import type { Dashboard, DashboardClass, ScheduledClass } from './learning'
import { Icon } from './icons'
import { colors, fonts } from './theme'

const classDate = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata',
})

export function ContinueLearningCard({ title, detail, progress, isContinue, onPress }: {
  title: string; detail: string; progress: number; isContinue: boolean; onPress: () => void
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${isContinue ? 'Continue learning' : 'Start learning'}: ${title}. ${detail}`}
    onPress={onPress} style={({ pressed }) => [s.continueCard, pressed && s.pressed]}>
    <View style={s.continueTop}>
      <View style={s.continueIcon}><Icon name="auto_stories" size={20} color={colors.brand} /></View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={s.eyebrow}>{isContinue ? 'PICK UP WHERE YOU LEFT OFF' : 'YOUR LEARNING STARTS HERE'}</Text>
        <Text accessibilityRole="header" numberOfLines={2} style={s.continueTitle}>{title}</Text>
      </View>
      <Icon name="arrow_forward" size={20} color={colors.blue} />
    </View>
    <Text style={s.detail} numberOfLines={1}>{detail}</Text>
    <View style={s.progressTrack} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: progress }}>
      <View style={[s.progressFill, { width: `${Math.max(0, Math.min(100, progress))}%` }]} />
    </View>
    <Text style={s.link}>{isContinue ? 'Continue learning' : 'Explore courses'}</Text>
  </Pressable>
}

export function AskAiTutorCard({ onPress }: { onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel="Ask the AI Tutor about your current lesson"
    onPress={onPress} style={({ pressed }) => [s.tutorCard, pressed && s.pressed]}>
    <View style={s.tutorIcon}><Icon name="auto_awesome" size={18} color={colors.brand} /></View>
    <View style={{ flex: 1, gap: 2 }}>
      <Text accessibilityRole="header" style={s.tutorTitle}>Ask AI Tutor</Text>
      <Text style={s.detail} numberOfLines={1}>Get a grounded explanation from your current lesson</Text>
    </View>
    <Icon name="arrow_forward" size={18} color={colors.blue} />
  </Pressable>
}

export function NextClassCard({ session, onPress }: { session?: DashboardClass; onPress: () => void }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  if (!session) return null
  const sessionId = session.id
  const location = session.mode === 'online' ? 'Online class' : session.classroom?.name ?? 'In-person class'
  async function joinClass() {
    setBusy(true)
    setMessage('')
    try {
      const details = await api<ScheduledClass>(`/lms/v1/sessions/${sessionId}/join/`)
      if (details.join_url && /^https:\/\//i.test(details.join_url)) await Linking.openURL(details.join_url)
      else setMessage(details.join_state === 'upcoming' ? 'Joining opens 15 minutes before class.' : 'This meeting is unavailable right now.')
    } catch (error) { setMessage(errorMessage(error)) }
    finally { setBusy(false) }
  }
  return <View style={s.classCard}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Upcoming class: ${session.title}, ${classDate.format(new Date(session.starts_at))}. Open timetable`}
      onPress={onPress} style={({ pressed }) => [s.classInfo, pressed && s.pressed]}>
      <View style={s.classIcon}><Icon name="schedule" size={20} color={colors.brand} /></View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={s.eyebrow}>UP NEXT</Text>
        <Text accessibilityRole="header" style={s.classTitle} numberOfLines={1}>{session.title}</Text>
        <Text style={s.detail} numberOfLines={1}>{classDate.format(new Date(session.starts_at))} · {location}</Text>
      </View>
      <Icon name="chevron_right" size={20} color={colors.blue} />
    </Pressable>
    <View style={s.classActions}>
      {session.mode === 'online' && <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy}
        onPress={() => void joinClass()} style={({ pressed }) => [s.joinButton, (pressed || busy) && s.pressed]}>
        <Text style={s.joinButtonText}>{busy ? 'Opening class…' : 'Join class'}</Text>
        <Icon name="arrow_forward" size={16} color={colors.onPrimary} />
      </Pressable>}
      {session.mode === 'offline' && <Pressable accessibilityRole="button" onPress={onPress} style={s.timetableLink}>
        <Text style={s.classActionText}>Class details</Text><Icon name="chevron_right" size={16} color={colors.blue} />
      </Pressable>}
    </View>
    {message ? <Text accessibilityLiveRegion="polite" style={s.detail}>{message}</Text> : null}
  </View>
}

export function WeeklyProgressCard({ goal, streak, activeToday, onStart }: {
  goal?: Dashboard['goal']; streak: number; activeToday: boolean; onStart: () => void
}) {
  if (!goal) return null
  const days = goal.week.map(day => ({ ...day, label: new Date(`${day.date}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'narrow' }) }))
  const goalDays = Math.max(1, goal.days_per_week)
  const progress = Math.min(100, Math.round(goal.active_days / goalDays * 100))
  return <View style={s.weekCard}>
    <View style={s.weekHeader}>
      <View style={{ flex: 1, gap: 2 }}>
      <Text accessibilityRole="header" style={s.weekTitle}>Weekly learning goal</Text>
        <Text style={s.detail}>Track your learning consistency</Text>
      </View>
      <View style={s.streak}><Icon name="local_fire_department" size={16} color={colors.ink} /><Text style={s.streakText}>{streak} day{streak === 1 ? '' : 's'}</Text></View>
    </View>
    <View style={s.weekDays} accessibilityLabel={`${goal.active_days} of ${goal.days_per_week} goal days complete`}>
      {days.map(day => <View key={day.date} style={s.dayItem}>
        <View accessibilityLabel={`${day.label}${day.active ? ', learning activity recorded' : ''}`} style={[s.dayDot, day.active && s.dayDotActive]}>
          {day.active && <Icon name="check_circle" size={17} color={colors.onPrimary} />}
        </View>
        <Text style={s.dayCaption}>{day.label}</Text>
      </View>)}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={activeToday ? 'Continue learning today' : 'Start a lesson to meet today’s learning goal'}
      onPress={onStart} style={({ pressed }) => [s.todayRow, pressed && s.pressed]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.todayLabel}>TODAY</Text>
        <Text style={s.goalTitle}>{activeToday ? 'Learning activity recorded' : 'Complete one lesson step'}</Text>
      </View>
      <Text style={s.classActionText}>{activeToday ? 'Continue' : 'Start lesson'}</Text>
      <Icon name="chevron_right" size={18} color={colors.blue} />
    </Pressable>
    <View style={s.weekSummary}>
      <Text style={s.weekCount}>{goal.active_days} of {goal.days_per_week} goal days</Text>
      <Text style={s.weekPercent}>{progress}%</Text>
    </View>
    <View style={s.progressTrack} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: progress }}>
      <View style={[s.progressFill, { width: `${progress}%` }]} />
    </View>
  </View>
}

const s = StyleSheet.create({
  continueCard: { padding: 14, gap: 10, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  continueTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  continueIcon: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { color: colors.muted, fontFamily: fonts.sansMedium, fontSize: 10, letterSpacing: 0.45 },
  continueTitle: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 16, lineHeight: 21 },
  detail: { color: colors.muted, fontFamily: fonts.sans, fontSize: 11, lineHeight: 16 },
  progressTrack: { height: 6, borderRadius: 4, backgroundColor: colors.line, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: colors.blue },
  link: { color: colors.blue, fontFamily: fonts.sansSemiBold, fontSize: 12, lineHeight: 18 },
  tutorCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, backgroundColor: colors.lilac, borderWidth: 1, borderColor: colors.line },
  tutorIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  tutorTitle: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 14, lineHeight: 19 },
  classCard: { padding: 12, gap: 9, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  classInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  classIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center' },
  classTitle: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 14, lineHeight: 19 },
  classActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  joinButton: { minHeight: 38, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 8, backgroundColor: colors.blue },
  joinButtonText: { color: colors.onPrimary, fontFamily: fonts.sansSemiBold, fontSize: 12 },
  timetableLink: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 2 },
  classActionText: { color: colors.blue, fontFamily: fonts.sansSemiBold, fontSize: 11 },
  goalTitle: { color: colors.ink, fontFamily: fonts.sansMedium, fontSize: 12, lineHeight: 17 },
  weekCard: { padding: 14, gap: 11, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  weekHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  weekTitle: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 15, lineHeight: 20 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, backgroundColor: colors.canvas },
  streakText: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 11 },
  weekDays: { flexDirection: 'row', justifyContent: 'space-between', gap: 7 },
  dayItem: { flex: 1, alignItems: 'center', gap: 5 },
  dayDot: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line },
  dayDotActive: { backgroundColor: colors.blue, borderColor: colors.blue },
  dayCaption: { color: colors.muted, fontFamily: fonts.sans, fontSize: 9 },
  todayRow: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  todayLabel: { color: colors.muted, fontFamily: fonts.sansMedium, fontSize: 9, letterSpacing: 0.4 },
  weekSummary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  weekCount: { color: colors.ink, fontFamily: fonts.sansMedium, fontSize: 12 },
  weekPercent: { color: colors.blue, fontFamily: fonts.sansSemiBold, fontSize: 12 },
  pressed: { opacity: 0.84 },
})
