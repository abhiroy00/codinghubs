import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { learningAnalytics, type AnalyticsBucket, type AnalyticsInterval } from '../../src/learning'
import { useLearningRefresh } from '../../src/use-learning-refresh'
import { Button, ProgressBar, Screen, Status, StatTile, colors, fonts, styles } from '../../src/ui'

const shortDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' })

function duration(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`
}

function IntervalToggle({ value, onChange }: { value: AnalyticsInterval; onChange: (next: AnalyticsInterval) => void }) {
  const options: { key: AnalyticsInterval; label: string }[] = [{ key: 'day', label: 'Daily' }, { key: 'week', label: 'Weekly' }, { key: 'month', label: 'Monthly' }]
  return <View style={styles.row}>
    {options.map(option => <Pressable key={option.key} accessibilityRole="button" accessibilityState={{ selected: option.key === value }}
      onPress={() => onChange(option.key)}
      style={[styles.tag, option.key === value && { backgroundColor: colors.blue }]}>
      <Text style={[styles.tagText, option.key === value && { color: colors.onPrimary }]}>{option.label}</Text>
    </Pressable>)}
  </View>
}

/** A compact, native stand-in for the web dashboard's SVG trend chart: one row of bars per period. */
function ActivityRow({ bucket, maxStudySeconds }: { bucket: AnalyticsBucket; maxStudySeconds: number }) {
  return <View style={[styles.listRow, { gap: 8 }]}>
    <Text style={[styles.text, { fontFamily: fonts.sansSemiBold }]}>{bucket.label}</Text>
    <View style={{ gap: 6 }}>
      <View style={styles.progress}><View style={[styles.progressFill, { backgroundColor: colors.blue, width: `${maxStudySeconds ? Math.min(100, bucket.study_seconds / maxStudySeconds * 100) : 0}%` }]} /></View>
      <Text style={styles.muted}>{duration(bucket.study_seconds)} studied · {bucket.lessons_completed} lessons · {bucket.quiz_attempts} quiz attempts{bucket.average_score !== null ? ` (avg ${bucket.average_score}%)` : ''}</Text>
    </View>
  </View>
}

export default function LearningAnalyticsScreen() {
  const router = useRouter()
  useLearningRefresh()
  const [interval, setInterval] = useState<AnalyticsInterval>('day')
  const analytics = useQuery({ queryKey: ['learning-analytics', interval], queryFn: () => learningAnalytics(interval) })
  const data = analytics.data

  const maxStudySeconds = Math.max(1, ...(data?.activity.map(bucket => bucket.study_seconds) ?? [0]))

  return <Screen onRefresh={() => void analytics.refetch()} refreshing={analytics.isRefetching}>
    <Text accessibilityRole="header" style={styles.title}>Learning analytics.</Text>
    <Text style={styles.muted}>Track study time, course progress and quiz results from your verified activity.</Text>

    <Status pending={analytics.isPending} error={analytics.error} retry={() => void analytics.refetch()} />

    {data && <>
      <View style={styles.statRow}>
        <StatTile icon="schedule" tint={colors.blueTint} value={duration(data.overview.total_study_seconds)} label="Study time" />
        <StatTile icon="auto_stories" tint={colors.brandTint} value={`${data.overview.lessons_completed}/${data.overview.total_lessons}`} label="Lessons completed" />
        <StatTile icon="check_circle" tint={colors.sky} value={data.overview.quiz_average === null ? '—' : `${data.overview.quiz_average}%`} label="Quiz average" />
        <StatTile icon="layers" tint={colors.lilac} value={data.overview.active_courses} label="Active courses" />
        <StatTile icon="local_fire_department" tint={colors.accentTint} value={`${data.overview.current_streak}d`} label="Learning streak" />
        <StatTile icon="workspace_premium" tint={colors.pink} value={data.overview.quiz_highest === null ? '—' : `${data.overview.quiz_highest}%`} label="Highest quiz score" />
      </View>

      <View style={styles.card}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={styles.heading} accessibilityRole="header">Learning activity</Text>
          <IntervalToggle value={interval} onChange={setInterval} />
        </View>
        {data.activity.length
          ? data.activity.map(bucket => <ActivityRow key={bucket.start} bucket={bucket} maxStudySeconds={maxStudySeconds} />)
          : <Text style={styles.muted}>No activity in the last 30 days.</Text>}
        <Text style={styles.muted}>{data.tracking_note}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.heading} accessibilityRole="header">Course progress</Text>
        {data.courses.length ? data.courses.map(course => <View key={course.slug ?? 'independent'} style={styles.listRow}>
          <Pressable disabled={!course.slug} accessibilityRole={course.slug ? 'button' : undefined}
            onPress={() => course.slug && router.push({ pathname: '/course/[course]', params: { course: course.slug } })}>
            <Text style={[styles.text, { fontFamily: fonts.sansSemiBold }, course.slug && styles.linkText]}>{course.title}</Text>
          </Pressable>
          <ProgressBar completed={course.completed_lessons} total={course.total_lessons} label={`${course.title}: ${course.progress_percent}%`} />
          <Text style={styles.muted}>{course.completed_lessons}/{course.total_lessons} lessons · {course.last_activity ? `last active ${shortDate.format(new Date(course.last_activity))}` : 'no recorded activity'}</Text>
        </View>) : <Text style={styles.muted}>Start a course to see its progress here.</Text>}
      </View>

      <View style={styles.card}>
        <Text style={styles.heading} accessibilityRole="header">Learning insights</Text>
        {data.insights.map((insight, index) => <Text key={index} style={styles.text}>• {insight}</Text>)}
        {data.weak_topics.length > 0 && <>
          <Text style={[styles.text, { fontFamily: fonts.sansSemiBold, marginTop: 8 }]}>Topics to revisit</Text>
          {data.weak_topics.map(topic => <View key={topic.slug} style={styles.listRow}>
            <Text style={styles.text}>{topic.title}</Text>
            <Text style={styles.muted}>Average {topic.average_score}% · {topic.attempts} attempts</Text>
          </View>)}
        </>}
      </View>

      <View style={styles.card}>
        <Text style={styles.heading} accessibilityRole="header">Assessment history</Text>
        <Text style={styles.muted}>{data.assessment_history_count} quiz attempts in this date range.</Text>
        {data.assessment_history.length ? data.assessment_history.map(attempt => <View key={attempt.id} style={styles.listRow}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={[styles.text, { fontFamily: fonts.sansSemiBold }]}>{attempt.lesson_title}</Text>
            <Text style={[styles.text, { fontFamily: fonts.sansSemiBold }]}>{attempt.score}%</Text>
          </View>
          <Text style={styles.muted}>{attempt.course_title} · {shortDate.format(new Date(attempt.created_at))}</Text>
        </View>) : <Text style={styles.muted}>Quiz results will appear here after your first attempt.</Text>}
        {data.assessment_history_count > data.assessment_history.length && <Text style={styles.muted}>Showing the latest {data.assessment_history.length} attempts.</Text>}
      </View>
    </>}

    <Button label="Back to progress" secondary onPress={() => router.back()} />
  </Screen>
}
