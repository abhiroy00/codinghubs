import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { Text, View } from 'react-native'
import { learningSummary } from './learning'
import { Button, ProgressBar, Status, styles } from './ui'

export function LearningEvidence({ course }: { course: string }) {
  const router = useRouter()
  const query = useQuery({ queryKey: ['learning-summary', course], queryFn: () => learningSummary(course) })
  const data = query.data
  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.heading}>Your learning evidence</Text>
    <Status pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {data && <>
      <Text style={styles.text}>{data.mastered_concepts} of {data.total_concepts} concepts mastered ({data.percent_mastered}%). {data.published_concepts} published.</Text>
      <ProgressBar completed={data.mastered_concepts} total={data.total_concepts} />
      <Text style={styles.muted}>Mastery combines all four learning parts, a passing quiz and a passing reviewed assignment for the current lesson version.</Text>
      {data.modules.map(module => <View key={module.slug} style={styles.field}>
        <Text style={styles.heading}>{module.number}. {module.title}</Text>
        <Text style={styles.muted}>{module.published_concepts}/{module.total_concepts} published · {module.reading_and_quiz_complete} reading/quiz complete · {module.assignments_passed} assignments passed · {module.mastered_concepts} mastered</Text>
      </View>)}
      <Text style={styles.text}>Certificate eligibility: {data.certificate_eligible ? 'Eligible' : 'Not eligible'}</Text>
      {data.certificate_blockers.map(reason => <Text key={reason} style={styles.muted}>• {reason}</Text>)}
      {data.certificate_eligible && <Button label="View certificate" onPress={() => router.push('/certificates')} />}
      <Button label="Refresh learning evidence" secondary disabled={query.isFetching} onPress={() => void query.refetch()} />
    </>}
  </View>
}
