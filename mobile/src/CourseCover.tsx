import { Image, StyleSheet, Text, View } from 'react-native'
import { publicAssetUrl } from './api'
import { courseTheme } from './course-showcase-model'
import type { Course } from './learning'
import { fonts } from './theme'

const marks = [
  { name: 'AI', detail: 'IDEAS → MODELS', code: ['data', '  ↓', 'model → insight'] },
  { name: '</>', detail: 'LEARN TO BUILD', code: ['def learn():', '  build()', '  return progress'] },
  { name: 'SQL', detail: 'MAKE DATA USEFUL', code: ['SELECT skills', 'FROM learning', 'WHERE practice = true;'] },
  { name: 'Cloud', detail: 'BUILD · SHIP · SCALE', code: ['code → build', '       ↓', '     deploy'] },
  { name: 'Security', detail: 'THINK. TEST. PROTECT.', code: ['identify()', 'protect()', 'verify()'] },
]

/** Native typesetting and code motifs, not generated stock illustration. */
export function CourseCover({ course, small = false, imageFit }: {
  course: Pick<Course, 'title' | 'category' | 'skills'> & Partial<Pick<Course, 'cover_url' | 'cover_small_url'>>
  small?: boolean; imageFit?: 'cover' | 'contain'
}) {
  const theme = courseTheme(course)
  const mark = marks[theme.art]!
  const artwork = publicAssetUrl(small ? course.cover_small_url || course.cover_url : course.cover_url || course.cover_small_url)
  if (artwork) return <Image source={{ uri: artwork }} accessibilityLabel={`${course.title} course thumbnail`} resizeMode={imageFit ?? (small ? 'contain' : 'cover')}
    style={[s.cover, small && s.small, { backgroundColor: theme.panel }]} />
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={[s.cover, { backgroundColor: theme.panel }, small && s.small]}>
    <View style={s.top}><Text style={[s.brand, { color: theme.on }]}>CH / LEARN</Text><View style={[s.square, { backgroundColor: theme.accent }]} /></View>
    <View style={s.body}><Text style={[s.mark, { color: theme.on }, small && { fontSize: 29 }]}>{/python/i.test(course.title) ? 'Python' : mark.name}</Text>
      {!small && <View style={s.code}>{mark.code.map((line, index) => <Text key={index} style={[s.codeLine, { color: theme.on }]}>{line}</Text>)}</View>}
    </View>
    <Text style={[s.detail, { color: theme.on }]}>{mark.detail}</Text>
  </View>
}

const s = StyleSheet.create({
  cover: { width: '100%', aspectRatio: 4 / 3, minHeight: 148, padding: 18, justifyContent: 'space-between', gap: 16 },
  small: { minHeight: 0, padding: 14, gap: 8 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { fontFamily: fonts.sansBold, fontSize: 9, letterSpacing: 1.6 },
  square: { width: 13, height: 13, borderRadius: 2 },
  body: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  mark: { fontFamily: fonts.sansBold, fontSize: 34, letterSpacing: -1.4, flexShrink: 1 },
  code: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,.25)', paddingLeft: 12, gap: 4 },
  codeLine: { fontFamily: 'monospace', fontSize: 9 },
  detail: { fontFamily: fonts.sansSemiBold, fontSize: 8, letterSpacing: 1.3 },
})
