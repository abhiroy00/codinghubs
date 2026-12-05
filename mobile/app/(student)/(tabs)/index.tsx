import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { Text, View } from 'react-native'
import { useAuth } from '../../../src/auth'
import { EnrollmentCard } from '../../../src/EnrollmentCard'
import { enrollments } from '../../../src/learning'
import { Button, Screen, Status, styles } from '../../../src/ui'

export default function Home() {
  const { user } = useAuth()
  const router = useRouter()
  const learning = useQuery({ queryKey: ['enrollments'], queryFn: enrollments })
  const resume = learning.data?.find(entry => entry.availability === 'ready')
  return <Screen>
    <Text style={styles.title} accessibilityRole="header">Hi, {user?.first_name || user?.username}</Text>
    <Button label="Classes & notifications" secondary onPress={() => router.push('/notifications')} />
    <Button label="Certificates" secondary onPress={() => router.push('/certificates')} />
    <Button label="Payments" secondary onPress={() => router.push('/payments')} />
    <Status pending={learning.isPending} error={learning.error} retry={() => void learning.refetch()} />
    {resume ? <>
      <Text style={styles.heading} accessibilityRole="header">Continue learning</Text>
      <EnrollmentCard entry={resume} />
    </> : learning.data && <View style={styles.card}>
      <Text style={styles.heading}>Start learning</Text>
      <Text style={styles.text}>{learning.data.length ? 'Published lessons will appear here when your course is ready.' : 'Find a learning path in the catalog.'}</Text>
      <Button label="Browse catalog" onPress={() => router.push('/catalog')} />
    </View>}
    <Button label="View my courses" secondary onPress={() => router.push('/courses')} />
  </Screen>
}
