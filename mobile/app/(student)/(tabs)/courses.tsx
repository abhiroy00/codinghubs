import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useRouter } from 'expo-router'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native'
import { AppHeader } from '../../../src/app-header'
import { ExploreChip } from '../../../src/ExploreControls'
import { enrollmentProgress, enrollmentStatus, enrollmentTarget, type EnrollmentStatus } from '../../../src/course-navigation'
import { CourseCover } from '../../../src/CourseCover'
import { LmsLibrary } from '../../../src/LmsLibrary'
import { Icon } from '../../../src/icons'
import { enrollments } from '../../../src/learning'
import { MyLearningCourseCard } from '../../../src/MyLearningCourseCard'
import { useAuth } from '../../../src/auth'
import { Reveal } from '../../../src/reveal'
import { useLearningRefresh } from '../../../src/use-learning-refresh'
import { Button, Screen, Status, colors, fonts } from '../../../src/ui'

export default function MyCourses() {
  const { user } = useAuth()
  const demo = !!user && user.id < 0
  const router = useRouter()
  const queries = useQueryClient()
  const [view, setView] = useState<'library' | 'enrolled'>(demo ? 'library' : 'enrolled')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<EnrollmentStatus | ''>('')
  const [layout, setLayout] = useState<'grid' | 'list'>('grid')
  const { width } = useWindowDimensions()
  useLearningRefresh()
  const query = useQuery({ queryKey: ['enrollments'], queryFn: enrollments })
  const rows = (query.data ?? []).filter(entry => (!status || enrollmentStatus(entry) === status)
    && entry.course_title.toLocaleLowerCase('en-IN').includes(search.trim().toLocaleLowerCase('en-IN')))
  const enrolledCount = query.data?.length ?? 0
  const inProgressCount = query.data?.filter(entry => enrollmentStatus(entry) === 'in-progress').length ?? 0
  const completedCount = query.data?.filter(entry => enrollmentStatus(entry) === 'completed').length ?? 0
  const recentlyAccessed = rows.filter(entry => entry.last_activity_at && enrollmentTarget(entry))
    .sort((a, b) => Date.parse(b.last_activity_at!) - Date.parse(a.last_activity_at!)).slice(0, 3)
  const cardWidth = layout === 'grid' && width >= 640 ? (width - 52) / 2 : undefined
  const refresh = () => { void query.refetch(); void queries.refetchQueries({ queryKey: ['catalog'], type: 'active' }) }
  return <Screen compact topInset bottomInset={false} refreshing={query.isFetching && !query.isPending} onRefresh={refresh}>
    <Reveal><AppHeader compact /></Reveal>
    <View style={s.header}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text accessibilityRole="header" style={s.title}>My learning</Text>
        <Text style={s.meta}>{view === 'library' ? 'Discover lessons, practice and learning resources.' : 'Your courses, progress and saved learning.'}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Refresh learning content" disabled={query.isFetching}
        accessibilityState={{ disabled: query.isFetching }} onPress={refresh} style={s.refresh}>
        {query.isFetching ? <ActivityIndicator color={colors.blue} size="small" /> : <Icon name="refresh" size={19} color={colors.brand} />}
      </Pressable>
    </View>
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <ExploreChip label="All content" active={view === 'library'} onPress={() => setView('library')} />
      <ExploreChip label={demo ? 'Demo classroom' : 'My courses'} active={view === 'enrolled'} onPress={() => setView('enrolled')} />
    </View>
    {view === 'library' ? <LmsLibrary /> : <>
      <Status pending={query.isPending} error={query.error} retry={refresh} />
      {query.data && query.data.length > 0 && <>
        <View style={s.summary}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${enrolledCount} enrolled courses`} onPress={() => setStatus('')} style={s.summaryCell}>
            <Text style={s.summaryValue}>{enrolledCount}</Text><Text style={s.summaryLabel}>Courses</Text>
          </Pressable>
          <View style={s.summaryDivider} />
          <Pressable accessibilityRole="button" accessibilityLabel={`${inProgressCount} courses in progress`} onPress={() => setStatus('in-progress')} style={s.summaryCell}>
            <Text style={[s.summaryValue, { color: colors.blue }]}>{inProgressCount}</Text><Text style={s.summaryLabel}>In progress</Text>
          </Pressable>
          <View style={s.summaryDivider} />
          <Pressable accessibilityRole="button" accessibilityLabel={`${completedCount} completed courses`} onPress={() => setStatus('completed')} style={s.summaryCell}>
            <Text style={[s.summaryValue, { color: '#16804A' }]}>{completedCount}</Text><Text style={s.summaryLabel}>Completed</Text>
          </Pressable>
        </View>
        <View style={s.search}>
          <Icon name="search" size={19} color={colors.muted} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search my courses" placeholderTextColor={colors.muted}
            accessibilityLabel="Search my courses" returnKeyType="search" style={s.input} />
          {!!search && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setSearch('')} style={s.clear}><Icon name="close" size={18} /></Pressable>}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
          {([
            ['', 'All courses'], ['in-progress', 'In progress'], ['not-started', 'Not started'],
            ['completed', 'Completed'], ['unavailable', 'Unavailable'],
          ] as [EnrollmentStatus | '', string][]).map(([value, label]) => <ExploreChip key={value || 'all'} label={label} active={status === value} onPress={() => setStatus(value)} />)}
        </ScrollView>
        <View style={s.resultsHeader}>
          <Text style={[s.meta, { flex: 1 }]}>{rows.length} {rows.length === 1 ? 'course' : 'courses'}</Text>
          <View style={s.viewToggle} accessibilityLabel="Course layout">
            <Pressable accessibilityRole="button" accessibilityLabel="Grid view" accessibilityState={{ selected: layout === 'grid' }} onPress={() => setLayout('grid')} style={[s.viewButton, layout === 'grid' && s.viewButtonActive]}>
              <Icon name="auto_stories" size={18} color={layout === 'grid' ? colors.blue : colors.muted} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="List view" accessibilityState={{ selected: layout === 'list' }} onPress={() => setLayout('list')} style={[s.viewButton, layout === 'list' && s.viewButtonActive]}>
              <Icon name="menu" size={18} color={layout === 'list' ? colors.blue : colors.muted} />
            </Pressable>
          </View>
        </View>
        {!!recentlyAccessed.length && <View style={{ gap: 8 }}>
          <View><Text accessibilityRole="header" style={s.heading}>Recently accessed</Text><Text style={s.meta}>Pick up where you left off</Text></View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.recentRail}>
            {recentlyAccessed.map(entry => <Pressable key={`recent-${entry.enrollment_id}`} accessibilityRole="button"
              accessibilityLabel={`Continue ${entry.course_title}`} onPress={() => { const target = enrollmentTarget(entry); if (target) router.push(target) }} style={s.recentCard}>
              <CourseCover small course={{ title: entry.course_title, category: entry.category ?? '', skills: [], cover_url: entry.cover_url, cover_small_url: entry.cover_small_url }} />
              <View style={{ padding: 10, gap: 4 }}><Text style={s.recentTitle} numberOfLines={2}>{entry.course_title}</Text>
                <Text style={s.recentMeta}>{enrollmentProgress(entry).percent}% complete · Continue</Text></View>
            </Pressable>)}
          </ScrollView>
        </View>}
        <View style={[s.courseResults, layout === 'list' && s.courseResultsList]}>
          {rows.map((entry, index) => <Reveal key={entry.enrollment_id} delay={40 + Math.min(index, 6) * 30}
            style={[s.courseItem, cardWidth ? { width: cardWidth } : undefined]}>
            <MyLearningCourseCard entry={entry} layout={layout} width={cardWidth} />
          </Reveal>)}
        </View>
        {rows.length === 0 && <Text style={s.emptyText}>No courses match these filters.</Text>}
      </>}
      {query.data?.length === 0 && <View style={s.empty}>
        <Text accessibilityRole="header" style={s.heading}>No enrollments yet</Text>
        <Text style={s.text}>Find a learning path in the catalog to get started.</Text>
        <Button compact label="Browse catalog" onPress={() => router.push('/catalog')} />
      </View>}
    </>}
  </Screen>
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  title: { fontFamily: fonts.sansSemiBold, fontSize: 24, lineHeight: 30, color: colors.brand, letterSpacing: -.45 },
  heading: { fontFamily: fonts.sansSemiBold, fontSize: 14, lineHeight: 20, color: colors.brand },
  meta: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 18, color: colors.muted },
  summary: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 8,
    borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.surface,
    shadowColor: colors.brand, shadowOpacity: 0.035, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  summaryCell: { flex: 1, alignItems: 'center', gap: 2, minHeight: 42, justifyContent: 'center' },
  summaryValue: { color: colors.brand, fontFamily: fonts.sansSemiBold, fontSize: 19, lineHeight: 24 },
  summaryLabel: { color: colors.muted, fontFamily: fonts.sans, fontSize: 10, lineHeight: 15 },
  summaryDivider: { width: 1, height: 32, backgroundColor: colors.line },
  search: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, paddingRight: 4,
    borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface },
  input: { flex: 1, minWidth: 0, paddingVertical: 10, color: colors.ink, fontFamily: fonts.sans, fontSize: 14 },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  filters: { gap: 8, paddingRight: 8 },
  resultsHeader: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  viewToggle: { flexDirection: 'row', padding: 3, borderRadius: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  viewButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  viewButtonActive: { backgroundColor: colors.blueTint },
  recentRail: { gap: 10, paddingRight: 10 },
  recentCard: { width: 190, overflow: 'hidden', borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  recentTitle: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 12, lineHeight: 17 },
  recentMeta: { color: colors.blue, fontFamily: fonts.sansMedium, fontSize: 10, lineHeight: 15 },
  courseResults: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 12 },
  courseResultsList: { flexDirection: 'column' },
  courseItem: { width: '100%', flexGrow: 0, alignSelf: 'stretch' },
  text: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 20, color: colors.ink },
  emptyText: { color: colors.muted, fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, paddingVertical: 8 },
  refresh: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
    alignItems: 'center', justifyContent: 'center' },
  empty: { padding: 12, gap: 8, borderRadius: 12, backgroundColor: colors.surface,
    shadowColor: colors.brand, shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
})
