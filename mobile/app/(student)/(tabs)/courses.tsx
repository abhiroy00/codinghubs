import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useRouter } from 'expo-router'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { AppHeader } from '../../../src/app-header'
import { ExploreChip } from '../../../src/ExploreControls'
import { LmsLibrary } from '../../../src/LmsLibrary'
import { EnrollmentCard } from '../../../src/EnrollmentCard'
import { Icon } from '../../../src/icons'
import { enrollments } from '../../../src/learning'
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
  useLearningRefresh()
  const query = useQuery({ queryKey: ['enrollments'], queryFn: enrollments })
  const refresh = () => { void query.refetch(); void queries.refetchQueries({ queryKey: ['catalog'], type: 'active' }) }
  return <Screen compact topInset bottomInset={false} refreshing={query.isFetching && !query.isPending} onRefresh={refresh}>
    <Reveal><AppHeader compact /></Reveal>
    <View style={s.header}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text accessibilityRole="header" style={s.title}>My learning</Text>
        {view === 'enrolled' && query.data && <Text style={s.meta}>{query.data.length} enrolled {query.data.length === 1 ? 'course' : 'courses'}</Text>}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Refresh learning content" disabled={query.isFetching}
        accessibilityState={{ disabled: query.isFetching }} onPress={refresh} style={s.refresh}>
        {query.isFetching ? <ActivityIndicator color={colors.blue} size="small" /> : <Icon name="download" size={18} />}
      </Pressable>
    </View>
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <ExploreChip label="All content" active={view === 'library'} onPress={() => setView('library')} />
      <ExploreChip label={demo ? 'Demo classroom' : 'My courses'} active={view === 'enrolled'} onPress={() => setView('enrolled')} />
    </View>
    {view === 'library' ? <LmsLibrary /> : <>
      <Status pending={query.isPending} error={query.error} retry={refresh} />
      {query.data?.map((entry, index) => <Reveal key={entry.enrollment_id} delay={60 + Math.min(index, 6) * 40}>
        <EnrollmentCard compact entry={entry} />
      </Reveal>)}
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
  title: { fontFamily: fonts.sansSemiBold, fontSize: 22, lineHeight: 28, color: colors.brand },
  heading: { fontFamily: fonts.sansSemiBold, fontSize: 14, lineHeight: 20, color: colors.brand },
  meta: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 18, color: colors.muted },
  text: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 20, color: colors.ink },
  refresh: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.brand, shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  empty: { padding: 12, gap: 8, borderRadius: 12, backgroundColor: colors.surface,
    shadowColor: colors.brand, shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
})
