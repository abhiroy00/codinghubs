import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { Text } from 'react-native'
import { EnrollmentCard } from '../../../src/EnrollmentCard'
import { enrollments } from '../../../src/learning'
import { Button, Screen, Status, styles } from '../../../src/ui'

export default function MyCourses() {
  const router = useRouter()
  const query = useQuery({ queryKey: ['enrollments'], queryFn: enrollments })
  return <Screen>
    <Text style={styles.title} accessibilityRole="header">My courses</Text>
    <Status pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {query.data?.map(entry => <EnrollmentCard key={entry.enrollment_id} entry={entry} />)}
    {query.data?.length === 0 && <>
      <Text style={styles.text}>No enrollments yet.</Text>
      <Button label="Browse catalog" onPress={() => router.push('/catalog')} />
    </>}
    {query.data && <Button label="Refresh courses" secondary disabled={query.isFetching} onPress={() => void query.refetch()} />}
  </Screen>
}
