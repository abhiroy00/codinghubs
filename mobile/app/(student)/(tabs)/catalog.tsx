import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useRouter } from 'expo-router'
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { AppHeader } from '../../../src/app-header'
import { ExploreChip, ExploreLoading } from '../../../src/ExploreControls'
import { ExploreCourseCard } from '../../../src/ExploreCourseCard'
import { defaultExploreFilters, exploreCategories, exploreCourses, type ExploreCollection, type ExploreSort } from '../../../src/explore-model'
import { Icon } from '../../../src/icons'
import { adminCourseCatalog, catalog, type AdminCoursePage } from '../../../src/learning'
import { useAuth } from '../../../src/auth'
import { discoveryCourses } from '../../../src/public-library'
import { useLearningRefresh } from '../../../src/use-learning-refresh'
import { Button, Screen, Status, colors, fonts } from '../../../src/ui'
import { publicAssetUrl } from '../../../src/api'
import { readSavedCourses, toggleSavedCourse } from '../../../src/saved-courses'

const collections: { value: ExploreCollection; label: string }[] = [
  { value: 'all', label: 'All' }, { value: 'video', label: 'Video' },
  { value: 'written', label: 'Written' }, { value: 'ready', label: 'Ready to learn' },
]
const sorts: { value: ExploreSort; label: string }[] = [
  { value: 'suggested', label: 'Suggested' }, { value: 'lessons', label: 'Most lessons' }, { value: 'title', label: 'A–Z' },
]

export default function Catalog() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  useLearningRefresh()
  const [filters, setFilters] = useState(defaultExploreFilters)
  const [showFilters, setShowFilters] = useState(false)
  const [savingSlug, setSavingSlug] = useState<string | null>(null)
  const [saveMessage, setSaveMessage] = useState('')
  const query = useQuery({ queryKey: ['catalog'], queryFn: catalog })
  const adminCourses = useQuery({ queryKey: ['admin-courses'], queryFn: adminCourseCatalog })
  const savedQueryKey = ['saved-course-slugs', user?.id, user?.email, user?.phone]
  const savedQuery = useQuery({ queryKey: savedQueryKey, queryFn: () => user ? readSavedCourses(user) : [], enabled: !!user, staleTime: Infinity })
  const savedSlugs = new Set(savedQuery.data ?? [])
  const courses = discoveryCourses(query.data ?? [])
  const customPages = (adminCourses.data ?? []).filter(row => !courses.some(course => course.slug === row.slug))
  const categories = [...exploreCategories(courses), ...[...new Set(customPages.map(course => course.category).filter(Boolean))]
    .filter(name => !courses.some(course => course.category === name)).map(name => ({ name, count: customPages.filter(course => course.category === name).length }))]
    .sort((a, b) => a.name.localeCompare(b.name, 'en-IN'))
  const levels = [...new Set([...courses.map(course => course.level), ...customPages.map(course => course.level)].filter(Boolean))].sort()
  const results = exploreCourses(courses, filters, savedSlugs)
  const catalogRefreshing = query.isFetching || adminCourses.isFetching || savedQuery.isFetching
  const search = filters.search.trim().toLocaleLowerCase('en-IN')
  const adminPageCourses = customPages.filter(course => (filters.collection === 'all' || filters.collection === 'saved' && savedSlugs.has(course.slug))
    && (!filters.category || course.category === filters.category)
    && (!filters.level || course.level === filters.level)
    && [course.name, course.summary, course.category, course.level].some(value => value.toLocaleLowerCase('en-IN').includes(search)))
    .sort((a, b) => filters.sort === 'lessons'
      ? b.module_count - a.module_count || a.name.localeCompare(b.name, 'en-IN')
      : a.name.localeCompare(b.name, 'en-IN'))
  const filterCount = [filters.category, filters.level, filters.collection !== 'all', filters.sort !== 'suggested'].filter(Boolean).length
  const canReset = !!(filters.search || filterCount)
  const reset = () => setFilters({ ...defaultExploreFilters })
  const refresh = () => { void Promise.all([query.refetch(), adminCourses.refetch(), savedQuery.refetch()]) }
  function toggleSaved(slug: string, title: string) {
    if (!user || savingSlug) return
    setSavingSlug(slug)
    setSaveMessage('')
    try {
      const next = toggleSavedCourse(user, slug)
      queryClient.setQueryData(savedQueryKey, next)
      setSaveMessage(next.includes(slug) ? `${title} saved on this device.` : `${title} removed from saved courses.`)
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : 'Could not update saved courses.')
    } finally { setSavingSlug(null) }
  }
  const collectionLabel = filters.collection === 'saved' ? 'Saved courses' : collections.find(item => item.value === filters.collection)?.label
  const resultCount = results.length + adminPageCourses.length

  return <Screen compact topInset bottomInset={false} refreshing={catalogRefreshing && !query.isPending && !adminCourses.isPending} onRefresh={refresh}>
    <AppHeader compact />
    <Text accessibilityRole="header" style={s.title}>Explore courses</Text>
    {user && user.id < 0 && <Text style={s.resultsCount}>Live LMS library · Demo login</Text>}
    <View style={s.search}>
      <Icon name="search" size={19} color={colors.muted} />
      <TextInput value={filters.search} onChangeText={search => setFilters(current => ({ ...current, search }))}
        placeholder="Search courses or skills" placeholderTextColor={colors.muted} keyboardAppearance="light" autoCorrect={false} returnKeyType="search"
        accessibilityLabel="Search courses and skills" style={s.input} />
      {!!filters.search && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setFilters(current => ({ ...current, search: '' }))} style={s.iconButton}><Icon name="close" size={18} /></Pressable>}
      <Pressable accessibilityRole="button" accessibilityLabel={`Course filters and sorting${filterCount ? `, ${filterCount} active` : ''}`}
        accessibilityState={{ expanded: showFilters }} onPress={() => setShowFilters(value => !value)} style={s.iconButton}>
        <Icon name="tune" size={20} color={showFilters || filterCount ? colors.blue : colors.muted} />
        {filterCount > 0 && <View style={s.activeDot} />}
      </Pressable>
    </View>

    {!!categories.length || !!user ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
      <ExploreChip label="All" active={!filters.category && filters.collection !== 'saved'}
        onPress={() => setFilters(current => ({ ...current, category: '', collection: 'all' }))} />
      {categories.map(({ name }) => <ExploreChip key={name} label={name} active={filters.category === name}
        onPress={() => setFilters(current => ({ ...current, category: current.category === name ? '' : name }))} />)}
      {user && <ExploreChip label={`Saved${savedQuery.data?.length ? ` · ${savedQuery.data.length}` : ''}`} active={filters.collection === 'saved'}
        onPress={() => setFilters(current => ({ ...current, collection: current.collection === 'saved' ? 'all' : 'saved' }))} />}
    </ScrollView> : null}
    {saveMessage ? <Text accessibilityLiveRegion="polite" style={s.saveMessage}>{saveMessage}</Text> : null}

    {showFilters && <View style={s.filters}>
      <Text style={s.label}>Course type</Text>
      <View style={s.chipsWrap}>{collections.map(item => <ExploreChip key={item.value} label={item.label} active={filters.collection === item.value}
        onPress={() => setFilters(current => ({ ...current, collection: item.value }))} />)}</View>
      {!!levels.length && <><Text style={s.label}>Level</Text><View style={s.chipsWrap}>
        <ExploreChip label="All levels" active={!filters.level} onPress={() => setFilters(current => ({ ...current, level: '' }))} />
        {levels.map(level => <ExploreChip key={level} label={level} active={filters.level === level}
          onPress={() => setFilters(current => ({ ...current, level: current.level === level ? '' : level }))} />)}
      </View></>}
      <Text style={s.label}>Sort</Text>
      <View style={s.chipsWrap}>{sorts.map(item => <ExploreChip key={item.value} label={item.label} active={filters.sort === item.value}
        onPress={() => setFilters(current => ({ ...current, sort: item.value }))} />)}</View>
      <Pressable accessibilityRole="button" onPress={() => setShowFilters(false)} style={s.textButton}><Text style={s.link}>Done</Text></Pressable>
    </View>}

    {query.isPending && <ExploreLoading />}
    <Status error={query.error} retry={refresh} />
    {filters.collection === 'saved' && <Status pending={savedQuery.isPending} error={savedQuery.error} retry={() => void savedQuery.refetch()} />}
    {query.data && <>
      <View style={s.resultsHeader}>
        <Text accessibilityLiveRegion="polite" style={s.resultsCount}>{resultCount} {resultCount === 1 ? 'course' : 'courses'} · {sorts.find(item => item.value === filters.sort)?.label}{filters.level ? ` · ${filters.level}` : ''}{filters.collection !== 'all' ? ` · ${collectionLabel}` : ''}</Text>
        {canReset && <Pressable accessibilityRole="button" onPress={reset} style={s.textButton}><Text style={s.link}>Clear</Text></Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="Refresh course catalog" disabled={catalogRefreshing} accessibilityState={{ disabled: catalogRefreshing }} onPress={refresh} style={s.iconButton}>
          {catalogRefreshing ? <ActivityIndicator size="small" color={colors.blue} /> : <Icon name="download" size={18} />}
        </Pressable>
      </View>
      {results.length === 0 && adminPageCourses.length === 0 && !(filters.collection === 'saved' && savedQuery.isPending) && <View style={s.empty}>
        <Text style={s.label}>{filters.collection === 'saved' ? 'No saved courses yet' : courses.length ? 'No matching courses' : 'Courses are on their way'}</Text>
        <Text style={s.emptyText}>{filters.collection === 'saved' ? 'Use the bookmark on a course to keep it here for later.' : courses.length ? 'Try another skill or clear your filters.' : 'Pull down to check for new courses.'}</Text>
        <Button label={filters.collection === 'saved' ? 'Browse courses' : courses.length ? 'Clear filters' : 'Check again'} secondary
          onPress={filters.collection === 'saved' ? () => setFilters(current => ({ ...current, collection: 'all' })) : courses.length ? reset : refresh} disabled={catalogRefreshing} />
      </View>}
      {results.map(course => <ExploreCourseCard key={course.slug} course={course} saved={savedSlugs.has(course.slug)} saving={savingSlug === course.slug}
        onToggleSaved={() => toggleSaved(course.slug, course.title)} />)}
    </>}

    <View style={s.adminCourses}>
      <Text accessibilityRole="header" style={s.adminCoursesTitle}>More Coding Hubs courses</Text>
      <Status pending={adminCourses.isPending} error={adminCourses.error} retry={() => void adminCourses.refetch()} />
      {adminPageCourses.map(course => <AdminCourseCard key={course.slug} course={course} saved={savedSlugs.has(course.slug)} saving={savingSlug === course.slug}
        onToggleSaved={() => toggleSaved(course.slug, course.name)} onOpen={() => router.push({
        pathname: '/web', params: { url: `https://codinghubs.in/courses/${encodeURIComponent(course.slug)}/` },
      })} />)}
      {adminCourses.data && customPages.length === 0 && <Text style={s.emptyText}>New course pages published by the team will appear here.</Text>}
      {adminCourses.data && customPages.length > 0 && adminPageCourses.length === 0 && <Text style={s.emptyText}>No admin course pages match these filters.</Text>}
    </View>

    <Pressable accessibilityRole="link" style={s.programLink} onPress={() => {
      router.push({ pathname: '/web', params: { url: 'https://codinghubs.in/courses/' } })
    }}><Text style={s.link}>Programs & pricing</Text><Icon name="north_east" size={16} color={colors.blue} /></Pressable>
  </Screen>
}

function AdminCourseCard({ course, onOpen, saved, saving, onToggleSaved }: {
  course: AdminCoursePage; onOpen: () => void; saved: boolean; saving: boolean; onToggleSaved: () => void
}) {
  const cover = publicAssetUrl(course.brochure_cover_url)
  return <View style={s.adminCourseWrap}>
    <Pressable accessibilityRole="button" accessibilityLabel={`View ${course.name} course page`} onPress={onOpen}
      style={({ pressed }) => [s.adminCourseCard, pressed && { opacity: 0.88 }]}>
      {cover
        ? <Image source={{ uri: cover }} accessibilityLabel={`${course.name} course cover`} resizeMode="contain" style={s.adminCourseCover} />
        : <View style={s.adminCourseCoverFallback}><Text style={s.coverCategory}>{course.category || 'CODING HUBS'}</Text><Text style={s.coverName} numberOfLines={2}>{course.name}</Text></View>}
      <View style={s.adminCourseCardContent}>
        <View style={{ flex: 1, gap: 5 }}>
          <Text style={s.adminCourseName}>{course.name}</Text>
          <Text style={s.adminCourseMeta}>{[course.category, course.level, course.duration].filter(Boolean).join(' · ')}</Text>
          {!!course.summary && <Text numberOfLines={3} style={s.emptyText}>{course.summary}</Text>}
        </View>
        <Icon name="north_east" size={19} color={colors.blue} />
      </View>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={saved ? `Remove ${course.name} from saved courses` : `Save ${course.name} for later`}
      accessibilityState={{ selected: saved, disabled: saving }} disabled={saving} onPress={onToggleSaved} style={({ pressed }) => [s.adminSaveButton, (pressed || saving) && { opacity: 0.72 }]}>
      <Icon name={saved ? 'bookmark' : 'bookmark_border'} size={21} color={saved ? colors.blue : colors.brand} />
    </Pressable>
  </View>
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.sansSemiBold, color: colors.brand, fontSize: 22, lineHeight: 28, marginTop: 4, marginBottom: 4 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, paddingRight: 2, minHeight: 48,
    borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface },
  input: { flex: 1, minWidth: 0, fontFamily: fonts.sans, fontSize: 14, color: colors.ink, paddingVertical: 10 },
  chips: { flexDirection: 'row', gap: 6, paddingRight: 4 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  iconButton: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  activeDot: { position: 'absolute', right: 10, top: 8, width: 5, height: 5, borderRadius: 3, backgroundColor: colors.blue },
  filters: { padding: 12, gap: 4, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  label: { fontFamily: fonts.sansSemiBold, color: colors.brand, fontSize: 13, lineHeight: 18 },
  resultsHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resultsCount: { flex: 1, fontFamily: fonts.sans, color: colors.muted, fontSize: 12, lineHeight: 17 },
  saveMessage: { fontFamily: fonts.sans, color: colors.brand, fontSize: 12, lineHeight: 18 },
  textButton: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  link: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.blue },
  empty: { padding: 16, gap: 10, borderRadius: 12, backgroundColor: colors.surface },
  emptyText: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 20, color: colors.muted },
  programLink: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, alignSelf: 'flex-start', marginTop: 4 },
  adminCourses: { gap: 10, marginTop: 10 },
  adminCoursesTitle: { fontFamily: fonts.sansSemiBold, color: colors.brand, fontSize: 16, lineHeight: 22 },
  adminCourseWrap: { borderRadius: 12 },
  adminCourseCard: { borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  adminSaveButton: { position: 'absolute', top: 8, right: 8, width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.96)', borderWidth: 1, borderColor: colors.line },
  adminCourseCover: { width: '100%', aspectRatio: 4 / 3, backgroundColor: colors.blueTint },
  adminCourseCoverFallback: { width: '100%', aspectRatio: 4 / 3, justifyContent: 'space-between', padding: 18, backgroundColor: colors.brand },
  coverCategory: { color: colors.accent, fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 1 },
  coverName: { color: colors.onPrimary, fontFamily: fonts.sansSemiBold, fontSize: 20, lineHeight: 26 },
  adminCourseCardContent: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 76 },
  adminCourseName: { fontFamily: fonts.sansSemiBold, color: colors.ink, fontSize: 14, lineHeight: 20 },
  adminCourseMeta: { fontFamily: fonts.sansMedium, color: colors.blue, fontSize: 11, lineHeight: 16 },
})
