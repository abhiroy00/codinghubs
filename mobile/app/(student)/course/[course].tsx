import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { CourseCover } from '../../../src/CourseCover'
import { CoursePath } from '../../../src/CoursePath'
import { canWatchCourse, courseContentLabel } from '../../../src/course-navigation'
import { catalog, curriculum, progress } from '../../../src/learning'
import { LearningEvidence } from '../../../src/LearningEvidence'
import { ResourceLink } from '../../../src/LessonPartContent'
import { nextPractice, publishedLessons } from '../../../src/learning-workspace'
import { WorkspaceTabs } from '../../../src/WorkspaceTabs'
import { useLearningRefresh } from '../../../src/use-learning-refresh'
import { Button, Screen, Status, colors, styles } from '../../../src/ui'

const sections = [{ value: 'path' as const, label: 'Learning path' }, { value: 'about' as const, label: 'About' }, { value: 'resources' as const, label: 'Resources' }]

export default function CourseOverview() {
  const { course } = useLocalSearchParams<{ course: string }>()
  const router = useRouter()
  const [section, setSection] = useState<'path' | 'about' | 'resources'>('path')
  useLearningRefresh()
  const catalogQuery = useQuery({ queryKey: ['catalog'], queryFn: catalog })
  const current = catalogQuery.data?.find(item => item.slug === course)
  const canStudy = current && (current.can_study ?? !current.requires_enrollment)
  const outline = useQuery({ queryKey: ['curriculum', course], queryFn: () => curriculum(course), enabled: !!course && !!canStudy })
  const saved = useQuery({ queryKey: ['progress'], queryFn: progress })
  const next = nextPractice(outline.data ?? [], saved.data ?? [])
  const published = publishedLessons(outline.data ?? [])
  return <Screen footer={current && canStudy && next ? <View style={s.footerInner}>
    <Button label={saved.data?.some(row => row.slug === next.slug) ? 'Continue learning' : 'Start learning'}
      onPress={() => router.push({ pathname: '/lesson/[course]/[lesson]', params: { course, lesson: next.slug } })} />
  </View> : undefined}>
    <Status pending={catalogQuery.isPending} error={catalogQuery.error} retry={() => void catalogQuery.refetch()} />
    {current ? <>
      <View style={s.coverFrame}><CourseCover course={current} imageFit="contain" /></View>
      <Text style={styles.muted}>{current.category} · {current.level}</Text>
      <Text style={[styles.title, { fontSize: 26, lineHeight: 33 }]} accessibilityRole="header">{current.title}</Text>
      <Text style={styles.muted}>{courseContentLabel(current)}</Text>
      {canWatchCourse(current) && <Button label={`Watch videos (${current.video_count})`} secondary={canStudy && !!next} onPress={() => router.push({ pathname: '/series/[course]', params: { course } })} />}
      {!canStudy && !canWatchCourse(current) && <View style={styles.card}><Text style={styles.text}>{current.catalog_source === 'public' ? current.requires_enrollment ? 'This course is not included in demo access.' : 'Lessons are in preparation.' : 'Enrollment required'}</Text>
        {current.catalog_source !== 'public' && current.commerce_course_slug && <ResourceLink title="View enrollment options" url={`https://codinghubs.in/courses/${encodeURIComponent(current.commerce_course_slug)}/`} />}</View>}
      <WorkspaceTabs items={sections} value={section} onChange={setSection} />
      {section === 'path' && <>
        {current.catalog_source === 'public' && canWatchCourse(current) && <Text style={styles.muted}>Watch the public video lessons above.</Text>}
        {canStudy && <Status pending={outline.isPending} error={outline.error} retry={() => void outline.refetch()} />}
        {canStudy && outline.data && <>
          {!published.length && <Text style={styles.muted}>Written lessons are in preparation.{current.video_count > 0 ? ' Start with the videos above.' : ''}</Text>}
          <CoursePath key={course} course={course} outline={outline.data} progress={saved.data ?? []} />
        </>}
      </>}
      {section === 'about' && <>
        <Text style={styles.text}>{current.summary}</Text>
        {!!current.skills.length && <View style={styles.row}>{current.skills.map(skill => <View key={skill} style={styles.tag}><Text style={styles.tagText}>{skill}</Text></View>)}</View>}
        {!!current.outcomes.length && <View style={styles.card}><Text style={styles.heading}>What you’ll learn</Text>{current.outcomes.map(item => <Text key={item} style={styles.text}>• {item}</Text>)}</View>}
        {!!current.prerequisites.length && <View style={styles.card}><Text style={styles.heading}>Before you begin</Text>{current.prerequisites.map(item => <Text key={item} style={styles.text}>• {item}</Text>)}</View>}
        {!!current.projects.length && <Button label={`Projects (${current.projects.length})`} secondary onPress={() => router.push({ pathname: '/projects', params: { course } })} />}
        {canStudy && published.length > 0 && <LearningEvidence course={course} />}
      </>}
      {section === 'resources' && <>
        {current.sources.length ? current.sources.map(source => <ResourceLink key={source.url} {...source} />) : <Text style={styles.muted}>No additional course resources yet.</Text>}
        <Text style={styles.muted}>Lesson-specific downloads are inside each lesson’s Resources tab.</Text>
        <Button label="Saved downloads" secondary onPress={() => router.push('/downloads')} />
      </>}
    </> : !catalogQuery.isPending && !catalogQuery.error && <Text style={styles.muted}>This course is unavailable.</Text>}
  </Screen>
}

const s = StyleSheet.create({
  coverFrame: { overflow: 'hidden', borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  footerInner: { width: '100%', maxWidth: 760 },
})
