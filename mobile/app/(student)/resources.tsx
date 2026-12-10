import { Text, View } from 'react-native'
import { Icon } from '../../src/icons'
import { ResourceLink } from '../../src/LessonPartContent'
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
    <Text accessibilityRole="header" style={styles.title}>Learning resources</Text>
    <Text style={styles.muted}>More from your LMS. These pages stay current with codinghubs.in.</Text>
    {resources.map(resource => <View key={resource.url} style={styles.card}>
      <Icon name={resource.icon} color={colors.blue} size={24} />
      <ResourceLink title={`${resource.title} ↗`} url={resource.url} />
    </View>)}
  </Screen>
}
