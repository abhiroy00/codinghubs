import { StyleSheet, Text, View } from 'react-native'
import { Icon } from '../../src/icons'
import { ResourceLink } from '../../src/LessonPartContent'
import { Reveal } from '../../src/reveal'
import type { IconName } from '../../src/theme'
import { Screen, colors, styles } from '../../src/ui'

// The same live website destinations linked from the web LMS. Coding Hubs pages open inside the app.
const resources: { title: string; url: string; icon: IconName }[] = [
  { title: 'Interactive visual lab', url: 'https://codinghubs.in/visual-lab/', icon: 'auto_awesome' },
  { title: 'Interview preparation', url: 'https://codinghubs.in/interview/', icon: 'school' },
  { title: 'Projects', url: 'https://codinghubs.in/projects/', icon: 'code' },
  { title: 'Jobs & internships', url: 'https://codinghubs.in/latest-jobs/', icon: 'person' },
  { title: 'Newsletter', url: 'https://codinghubs.in/newsletter/', icon: 'auto_stories' },
]

export default function LearningResourcesScreen() {
  return <Screen>
    <Reveal>
      <View>
        <Text style={styles.sectionHeading} accessibilityRole="header">Learning resources</Text>
        <Text style={styles.sectionSubtitle}>More from your LMS. These pages stay current with codinghubs.in.</Text>
      </View>
    </Reveal>
    {resources.map((resource, index) => <Reveal key={resource.url} delay={60 + index * 50}>
      <View style={[styles.card, s.row]}>
        <View style={s.icon}><Icon name={resource.icon} color={colors.brand} size={22} /></View>
        <View style={{ flex: 1 }}><ResourceLink title={resource.title} url={resource.url} /></View>
      </View>
    </Reveal>)}
  </Screen>
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  icon: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.blueTint, alignItems: 'center', justifyContent: 'center' },
})
