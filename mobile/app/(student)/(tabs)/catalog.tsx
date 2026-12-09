import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { AppHeader } from '../../../src/app-header'
import { ExploreChip, ExploreLoading } from '../../../src/ExploreControls'
import { ExploreCourseCard } from '../../../src/ExploreCourseCard'
import { defaultExploreFilters, exploreCategories, exploreCourses, type ExploreCollection, type ExploreSort } from '../../../src/explore-model'
import { Icon } from '../../../src/icons'
import { catalog } from '../../../src/learning'
import { useAuth } from '../../../src/auth'
import { discoveryCourses } from '../../../src/public-library'
import { useLearningRefresh } from '../../../src/use-learning-refresh'
import { Button, Screen, Status, colors, fonts, styles } from '../../../src/ui'

const collections: { value: ExploreCollection; label: string }[] = [
  { value: 'all', label: 'All' }, { value: 'video', label: 'Video' },
  { value: 'written', label: 'Written' }, { value: 'ready', label: 'Ready to learn' },
]
const sorts: { value: ExploreSort; label: string }[] = [
  { value: 'suggested', label: 'Suggested' }, { value: 'lessons', label: 'Most lessons' }, { value: 'title', label: 'A–Z' },
]

export default function Catalog() {
  const { user } = useAuth()
  useLearningRefresh()
  const [filters, setFilters] = useState(defaultExploreFilters)
  const [showFilters, setShowFilters] = useState(false)
  const [externalError, setExternalError] = useState('')
  const query = useQuery({ queryKey: ['catalog'], queryFn: catalog })
  const courses = discoveryCourses(query.data ?? [])
  const categories = exploreCategories(courses)
  const levels = [...new Set(courses.map(course => course.level).filter(Boolean))].sort()
  const results = exploreCourses(courses, filters)
  const filterCount = [filters.category, filters.level, filters.collection !== 'all', filters.sort !== 'suggested'].filter(Boolean).length
  const canReset = !!(filters.search || filterCount)
  const reset = () => setFilters({ ...defaultExploreFilters })
  const refresh = () => { void query.refetch() }

  return <Screen compact topInset bottomInset={false} refreshing={query.isFetching && !query.isPending} onRefresh={refresh}>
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

    {!!categories.length && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
      <ExploreChip label="All" active={!filters.category} onPress={() => setFilters(current => ({ ...current, category: '' }))} />
      {categories.map(({ name }) => <ExploreChip key={name} label={name} active={filters.category === name}
        onPress={() => setFilters(current => ({ ...current, category: current.category === name ? '' : name }))} />)}
    </ScrollView>}

    {showFilters && <View style={s.filters}>
      <Text style={s.label}>Format</Text>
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
    {query.data && <>
      <View style={s.resultsHeader}>
        <Text accessibilityLiveRegion="polite" style={s.resultsCount}>{results.length} {results.length === 1 ? 'course' : 'courses'} · {sorts.find(item => item.value === filters.sort)?.label}{filters.level ? ` · ${filters.level}` : ''}{filters.collection !== 'all' ? ` · ${collections.find(item => item.value === filters.collection)?.label}` : ''}</Text>
        {canReset && <Pressable accessibilityRole="button" onPress={reset} style={s.textButton}><Text style={s.link}>Clear</Text></Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="Refresh course catalog" disabled={query.isFetching} accessibilityState={{ disabled: query.isFetching }} onPress={refresh} style={s.iconButton}>
          {query.isFetching ? <ActivityIndicator size="small" color={colors.blue} /> : <Icon name="download" size={18} />}
        </Pressable>
      </View>
      {results.length === 0 && <View style={s.empty}>
        <Text style={s.label}>{courses.length ? 'No matching courses' : 'Courses are on their way'}</Text>
        <Text style={s.emptyText}>{courses.length ? 'Try another skill or clear your filters.' : 'Pull down to check for new courses.'}</Text>
        <Button label={courses.length ? 'Clear filters' : 'Check again'} secondary onPress={courses.length ? reset : refresh} disabled={query.isFetching} />
      </View>}
      {results.map(course => <ExploreCourseCard key={course.slug} course={course} />)}
    </>}

    <Pressable accessibilityRole="link" style={s.programLink} onPress={() => {
      setExternalError('')
      void Linking.openURL('https://codinghubs.in/courses/').catch(() => setExternalError('The programs page could not be opened. Please try again.'))
    }}><Text style={s.link}>Programs & pricing</Text><Icon name="north_east" size={16} color={colors.blue} /></Pressable>
    {externalError ? <Text accessibilityRole="alert" style={styles.error}>{externalError}</Text> : null}
  </Screen>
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
  filters: { padding: 12, gap: 4, borderRadius: 12, backgroundColor: colors.surface,
    shadowColor: colors.brand, shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  label: { fontFamily: fonts.sansSemiBold, color: colors.brand, fontSize: 13, lineHeight: 18 },
  resultsHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resultsCount: { flex: 1, fontFamily: fonts.sans, color: colors.muted, fontSize: 12, lineHeight: 17 },
  textButton: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  link: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.blue },
  empty: { padding: 16, gap: 10, borderRadius: 12, backgroundColor: colors.surface },
  emptyText: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 20, color: colors.muted },
  programLink: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, alignSelf: 'flex-start', marginTop: 4 },
})
