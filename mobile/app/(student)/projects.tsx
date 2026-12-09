import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { api } from '../../src/api'
import { catalog, curriculum, progress, type Lesson } from '../../src/learning'
import { LessonAssessment } from '../../src/LessonAssessment'
import { publishedLessons } from '../../src/learning-workspace'
import { WorkspaceTabs } from '../../src/WorkspaceTabs'
import { useLearningRefresh } from '../../src/use-learning-refresh'
import { Button, Screen, Status, styles } from '../../src/ui'

export default function ProjectsScreen() {
  const params = useLocalSearchParams<{ course?: string }>()
  const router = useRouter()
  const [courseSlug, setCourseSlug] = useState(params.course ?? '')
  const [lessonSlug, setLessonSlug] = useState('')
  const [selectedProject, setSelectedProject] = useState('')
  useLearningRefresh()
  const courses = useQuery({ queryKey: ['catalog'], queryFn: catalog })
  const saved = useQuery({ queryKey: ['progress'], queryFn: progress })
  const available = courses.data ?? []
  const current = available.find(course => course.slug === courseSlug)
    ?? available.find(course => (course.can_study ?? !course.requires_enrollment) && (course.projects.length > 0 || course.published_count > 0))
    ?? available.find(course => course.projects.length > 0 || course.published_count > 0) ?? available[0]
  const canStudy = current && (current.can_study ?? !current.requires_enrollment)
  const outline = useQuery({ queryKey: ['curriculum', current?.slug], queryFn: () => curriculum(current!.slug), enabled: !!canStudy })
  const lessons = publishedLessons(outline.data ?? [])
  const selected = lessons.find(lesson => lesson.slug === lessonSlug) ?? lessons[0]
  const lesson = useQuery({ queryKey: ['lesson', current?.slug, selected?.slug], enabled: !!current && !!selected && !!canStudy,
    queryFn: () => api<Lesson>(`/learning/concepts/${encodeURIComponent(selected!.slug)}/?course=${encodeURIComponent(current!.slug)}`) })
  const project = current?.projects.find(item => item.name === selectedProject) ?? current?.projects[0]
  const reviewed = lessons.filter(item => saved.data?.some(record => record.slug === item.slug && record.assignment_passed))
  return <Screen>
    <Text accessibilityRole="header" style={styles.title}>Projects</Text>
    <Status pending={courses.isPending} error={courses.error} retry={() => void courses.refetch()} />
    {available.length > 0 && <WorkspaceTabs items={available.map(course => ({ value: course.slug, label: course.title }))} value={current?.slug ?? ''} onChange={slug => { setCourseSlug(slug); setLessonSlug(''); setSelectedProject('') }} />}
    {current && <>
      {!!current.projects.length && <>
        <Text accessibilityRole="header" style={styles.heading}>Project briefs</Text>
        <WorkspaceTabs items={current.projects.map(item => ({ value: item.name, label: item.name }))} value={project?.name ?? ''} onChange={setSelectedProject} />
        {project && <View style={styles.card}>
          <Text style={styles.heading}>{project.name}</Text><Text style={styles.text}>{project.brief}</Text>
          {project.deliverables.map(item => <Text key={item} style={styles.muted}>• {item}</Text>)}
        </View>}
      </>}
      {!current.projects.length && <Text style={styles.muted}>No course project briefs published yet.</Text>}
      <Text accessibilityRole="header" style={styles.heading}>Lesson submissions</Text>
      {!canStudy ? <View style={styles.card}><Text style={styles.muted}>{current.catalog_source === 'public' ? 'LMS sign-in is required for this course’s submissions.' : 'Enroll in this course to open its submission workspaces.'}</Text>
        <Button label="Course details" onPress={() => router.push({ pathname: '/course/[course]', params: { course: current.slug } })} /></View> : <>
        <Status pending={outline.isPending} error={outline.error} retry={() => void outline.refetch()} />
        {lessons.length > 0 && <WorkspaceTabs items={lessons.map(item => ({ value: item.slug, label: item.title }))} value={selected?.slug ?? ''} onChange={setLessonSlug} />}
        {selected && <Status pending={lesson.isPending} error={lesson.error} retry={() => void lesson.refetch()} />}
        {lesson.data?.content.assessment.assignment ? <LessonAssessment key={`${lesson.data.slug}-${lesson.data.version}`} lesson={lesson.data} mode="assignment" />
          : !outline.isPending && !lesson.isFetching && !lesson.error && <Text style={styles.muted}>No assignment published for this lesson yet.</Text>}
      </>}
      {reviewed.length > 0 && <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>Reviewed work</Text>
        {reviewed.map(item => <Button key={item.slug} label={item.title} secondary onPress={() => router.push({ pathname: '/lesson/[course]/[lesson]', params: { course: current.slug, lesson: item.slug, part: 'assessment' } })} />)}
      </View>}
    </>}
    {courses.data?.length === 0 && <Text style={styles.muted}>Projects will appear with your course catalog.</Text>}
  </Screen>
}
