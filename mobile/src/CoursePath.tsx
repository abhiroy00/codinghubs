import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Icon } from './icons'
import type { Outline, Progress } from './learning'
import { nextPractice } from './learning-workspace'
import { colors, fonts } from './ui'

export function CoursePath({ course, outline, progress }: { course: string; outline: Outline[]; progress: Progress[] }) {
  const next = nextPractice(outline, progress)
  const initial = outline.find(module => module.chapters.some(chapter => chapter.concepts.some(lesson => lesson.slug === next?.slug)))?.slug
  const [expanded, setExpanded] = useState<string | undefined>(initial ?? outline[0]?.slug)
  const router = useRouter()
  useEffect(() => setExpanded(initial ?? outline[0]?.slug), [initial])
  return <View style={{ gap: 12 }}>{outline.map(module => {
    const lessons = module.chapters.flatMap(chapter => chapter.concepts)
    const available = lessons.filter(lesson => lesson.available)
    const done = available.filter(lesson => progress.some(row => row.slug === lesson.slug && row.completed)).length
    const open = expanded === module.slug
    return <View key={module.slug} style={s.moduleWrap}>
     <View style={s.module}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setExpanded(open ? undefined : module.slug)} style={s.header}>
        <View style={s.number}><Text style={s.numberText}>{String(module.number).padStart(2, '0')}</Text></View>
        <View style={s.copy}><Text style={s.title}>{module.title}</Text><Text style={s.meta}>{available.length ? `${done}/${available.length} lessons complete` : 'In preparation'}</Text></View>
        <Text style={s.expand}>{open ? '−' : '+'}</Text>
      </Pressable>
      {open && module.chapters.map((chapter, index) => <View key={`${chapter.title}-${index}`} style={s.chapter}>
        <Text style={s.chapterTitle}>{chapter.title}</Text>
        {chapter.concepts.map(lesson => {
          const completed = progress.some(row => row.slug === lesson.slug && row.completed)
          return <Pressable key={lesson.slug} disabled={!lesson.available} accessibilityRole="button"
            accessibilityState={{ disabled: !lesson.available }} accessibilityLabel={`${lesson.title}, ${!lesson.available ? 'in preparation' : completed ? 'complete' : 'open lesson'}`}
            onPress={() => router.push({ pathname: '/lesson/[course]/[lesson]', params: { course, lesson: lesson.slug } })}
            style={[s.lesson, next?.slug === lesson.slug && s.current]}>
            <Icon name={!lesson.available ? 'lock' : completed ? 'check_circle' : 'play_circle'} size={22} color={lesson.available ? colors.blue : colors.muted} />
            <View style={s.copy}><Text style={[s.lessonTitle, !lesson.available && { color: colors.muted }]}>{lesson.title}</Text>
              {!lesson.available && <Text style={s.meta}>In preparation</Text>}</View>
            {lesson.available && <Icon name="chevron_right" size={18} color={colors.muted} />}
          </Pressable>
        })}
      </View>)}
     </View>
    </View>
  })}</View>
}

const s = StyleSheet.create({
  moduleWrap: { borderRadius: 14, shadowColor: colors.brand, shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  module: { backgroundColor: colors.surface, borderRadius: 14, overflow: 'hidden' },
  header: { minHeight: 72, flexDirection: 'row', gap: 12, alignItems: 'center', padding: 16 },
  number: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.blueTint, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.blue },
  copy: { flex: 1, gap: 4 },
  title: { fontFamily: fonts.sansSemiBold, fontSize: 15, lineHeight: 21, color: colors.brand },
  meta: { fontFamily: fonts.sans, fontSize: 11, lineHeight: 17, color: colors.muted },
  expand: { fontFamily: fonts.sans, fontSize: 24, color: colors.muted },
  chapter: { paddingHorizontal: 12, paddingBottom: 12, gap: 4 },
  chapterTitle: { fontFamily: fonts.sansMedium, fontSize: 11, lineHeight: 18, color: colors.muted, paddingHorizontal: 8, paddingTop: 8 },
  lesson: { minHeight: 56, padding: 12, gap: 10, flexDirection: 'row', alignItems: 'center', borderRadius: 10 },
  current: { backgroundColor: colors.blueTint },
  lessonTitle: { fontFamily: fonts.sansMedium, fontSize: 13, lineHeight: 20, color: colors.ink },
})
