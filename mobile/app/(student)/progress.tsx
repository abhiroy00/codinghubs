import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { Pressable, Text, View } from 'react-native'
import { GoalCard, plural } from '../../src/GoalCard'
import { DashedRule } from '../../src/reference-components'
import { EnrollmentCard } from '../../src/EnrollmentCard'
import { LmsLibrary } from '../../src/LmsLibrary'
import { useLearningRefresh } from '../../src/use-learning-refresh'
import { dashboard, enrollments, type LessonRef } from '../../src/learning'
import { Reveal } from '../../src/reveal'
import { Button, Screen, StatPill, Status, fonts, styles } from '../../src/ui'

const shortDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' })
const classTime = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

function LessonLink({ item, suffix, router }: { item: LessonRef; suffix?: string; router: ReturnType<typeof useRouter> }) {
  const body = <>
    <Text style={[styles.text, { fontFamily: fonts.sansSemiBold }]}>{item.title}</Text>
    {suffix ? <Text style={styles.muted}>{suffix}</Text> : null}
  </>
  if (!item.course_slug) return <View style={styles.listRow}>{body}</View>
  return <Pressable accessibilityRole="button" style={styles.listRow}
    onPress={() => router.push({ pathname: '/lesson/[course]/[lesson]', params: { course: item.course_slug!, lesson: item.slug } })}>
    {body}
  </Pressable>
}

export default function MyProgress() {
  const router = useRouter()
  useLearningRefresh()
  const queries = useQueryClient()
  const learning = useQuery({ queryKey: ['enrollments'], queryFn: enrollments })
  const dash = useQuery({ queryKey: ['dashboard'], queryFn: dashboard })
  const resume = learning.data?.find(entry => entry.availability === 'ready')
  const enrolledCount = learning.data?.length ?? 0
  const watchedHours = dash.data?.watched_seconds !== undefined ? Number((dash.data.watched_seconds / 3600).toFixed(1)) : undefined
  const work = (dash.data?.awaiting_review.length ?? 0) + (dash.data?.resubmit.length ?? 0)

  return <Screen>
    <Text accessibilityRole="header" style={styles.title}>Your learning progress.</Text>
    <Reveal delay={150} style={{ gap: 22, paddingTop: 12 }}>
      <DashedRule />
      <Text style={[styles.muted, { fontSize: 10, letterSpacing: 1.5 }]}>YOUR LEARNING, AT A GLANCE</Text>
    </Reveal>

    <Reveal delay={170}>
      <View style={styles.statRow}>
        <StatPill number={enrolledCount} label="Enrolled courses" />
        <StatPill number={dash.data?.completed_courses ?? 0} label="Courses completed" />
        <StatPill number={watchedHours ?? 0} label="Hours watched" />
        <StatPill number={dash.data?.streak.current ?? 0} label="Day streak" />
      </View>
    </Reveal>

    {dash.data && <Reveal delay={190}><GoalCard data={dash.data} refresh={() => void queries.invalidateQueries({ queryKey: ['dashboard'] })} /></Reveal>}

    <Status pending={learning.isPending} error={learning.error} retry={() => void learning.refetch()} />

    {resume && <Reveal delay={220}><EnrollmentCard entry={resume} /></Reveal>}

    <Reveal delay={260}><LmsLibrary /></Reveal>

    <Status pending={dash.isPending} error={dash.error} retry={() => void dash.refetch()} />
    {dash.data && <>
      <Reveal delay={320}>
        <View style={styles.card}>
          <Text style={styles.heading} accessibilityRole="header">Records</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/certificates')}>
            <Text style={styles.linkText}>{plural(dash.data.certificates, 'certificate')}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push('/notifications')}>
            <Text style={styles.linkText}>{plural(dash.data.unread_notifications, 'unread class notice')}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push('/analytics')}>
            <Text style={styles.linkText}>Detailed learning analytics</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push('/discussions')}>
            <Text style={styles.linkText}>Doubts & discussion</Text>
          </Pressable>
        </View>
      </Reveal>

      <Reveal delay={380}>
        <View style={styles.card}>
          <Text style={styles.heading} accessibilityRole="header">Continue lessons</Text>
          {dash.data.continue.length
            ? dash.data.continue.map(item => <LessonLink key={item.slug} item={item} router={router}
              suffix={`${item.parts_done} of 4 parts${item.best_score ? ` · quiz best ${item.best_score}%` : ''}`} />)
            : <Text style={styles.muted}>No lessons in progress. Open a course to start one.</Text>}
        </View>
      </Reveal>

      <Reveal delay={440}>
        <View style={styles.card}>
          <Text style={styles.heading} accessibilityRole="header">Assignments</Text>
          {work ? <>
            {dash.data.resubmit.map(item => <View key={`r-${item.slug}`} style={styles.listRow}>
              <LessonLink item={item} router={router} />
              <View style={[styles.tag, styles.tagWarning]}><Text style={styles.tagText}>Resubmit · scored {item.score}%</Text></View>
            </View>)}
            {dash.data.awaiting_review.map(item => <View key={`a-${item.slug}`} style={styles.listRow}>
              <LessonLink item={item} router={router} />
              <View style={styles.tag}><Text style={styles.tagText}>Awaiting review since {shortDate.format(new Date(item.submitted_at))}</Text></View>
            </View>)}
          </> : <Text style={styles.muted}>Nothing waiting. Submitted assignments and those needing another attempt appear here.</Text>}
        </View>
      </Reveal>

      <Reveal delay={500}>
        <View style={styles.card}>
          <Text style={styles.heading} accessibilityRole="header">Next 14 days</Text>
          {dash.data.upcoming_classes.length ? dash.data.upcoming_classes.map(session => <View key={session.id} style={styles.listRow}>
            <Text style={[styles.text, { fontFamily: fonts.sansSemiBold }]}>{classTime.format(new Date(session.starts_at))}</Text>
            <Text style={styles.text}>{session.title}</Text>
            <Text style={styles.muted}>{session.batch} · {session.mode === 'online' ? 'Online' : session.classroom?.name ?? 'Classroom'}</Text>
          </View>) : <Text style={styles.muted}>No classes scheduled in the next two weeks.</Text>}
          <Button label="All classes" secondary onPress={() => router.push('/notifications')} />
        </View>
      </Reveal>

      <Reveal delay={560}>
        <View style={styles.card}>
          <Text style={styles.heading} accessibilityRole="header">Recent activity</Text>
          {dash.data.recent_activity.length ? dash.data.recent_activity.map((event, index) => <View key={index} style={styles.listRow}>
            <Text style={styles.text}>{event.title}</Text>
            <Text style={styles.muted}>{event.detail} · {shortDate.format(new Date(event.at))}</Text>
          </View>) : <Text style={styles.muted}>Your quizzes, assignments and completed videos will appear here.</Text>}
        </View>
      </Reveal>
    </>}

    <Button label="View my courses" secondary onPress={() => router.push('/courses')} />
  </Screen>
}
