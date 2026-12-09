import { Redirect } from 'expo-router'
import { Text } from 'react-native'
import { useAuth } from '../../src/auth'
import { DEMO_LOGIN_ENABLED } from '../../src/demo-mode'
import { demoClass } from '../../src/home-class'
import { ResourceLink } from '../../src/LessonPartContent'
import { YouTubePlayer } from '../../src/YouTubePlayer'
import { Screen, styles } from '../../src/ui'

export default function SampleClass() {
  const { user } = useAuth()
  if (!DEMO_LOGIN_ENABLED || !user || user.id >= 0) return <Redirect href="/" />
  return <Screen>
    <Text accessibilityRole="header" style={styles.title}>{demoClass.title}</Text>
    <YouTubePlayer id={demoClass.youtubeId} title={demoClass.title} />
    <Text style={styles.muted}>Sample class · {demoClass.author}</Text>
    <Text style={styles.text}>Public demo video. This does not count towards LMS progress or a Coding Hub certificate.</Text>
    <ResourceLink title="Watch on YouTube" url={demoClass.source} />
  </Screen>
}
