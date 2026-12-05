import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Linking, Text, View } from 'react-native'
import { api, certificateDownloadUrl, change, errorMessage } from '../../src/api'
import { Button, Screen, Status, styles } from '../../src/ui'

type Records = {
  certificates: { code: string; course_name: string; status: 'valid' | 'revoked' }[]
  applications: { id: number; course_name: string; status: 'pending' | 'approved' | 'rejected'; staff_note: string }[]
}

export default function CertificatesScreen() {
  const records = useQuery({ queryKey: ['certificates'], queryFn: () => api<Records>('/certificates/mine/') })
  const [downloading, setDownloading] = useState('')
  const [error, setError] = useState('')

  async function download(code: string) {
    setDownloading(code)
    setError('')
    try {
      const { url } = await change<{ url: string }>(`/certificates/${encodeURIComponent(code)}/link/`, 'POST', {})
      await Linking.openURL(certificateDownloadUrl(url))
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setDownloading('')
    }
  }

  return <Screen>
    <Text accessibilityRole="header" style={styles.title}>Institute certificates</Text>
    <Status pending={records.isPending} error={records.error} retry={() => void records.refetch()} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {records.data && <>
      {records.data.certificates.length === 0 && <Text style={styles.muted}>No institute certificates issued yet.</Text>}
      {records.data.certificates.map(record => <View key={record.code} style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>{record.course_name}</Text>
        <Text selectable style={styles.text}>{record.code}</Text>
        {record.status === 'valid' ? <Button label={downloading === record.code ? 'Preparing PDF…' : 'Download PDF'}
          disabled={!!downloading} onPress={() => void download(record.code)} /> : <Text style={styles.muted}>Revoked</Text>}
      </View>)}
      <Text accessibilityRole="header" style={styles.heading}>Applications</Text>
      {records.data.applications.length === 0 && <Text style={styles.muted}>No applications yet.</Text>}
      {records.data.applications.map(record => <View key={record.id} style={styles.card}>
        <Text style={styles.heading}>{record.course_name}</Text>
        <Text style={styles.text}>{record.status === 'pending' ? 'Awaiting review' : record.status === 'approved' ? 'Approved' : 'Rejected'}</Text>
        {record.staff_note ? <Text style={styles.muted}>{record.staff_note}</Text> : null}
      </View>)}
      <Button label="Refresh certificates" secondary disabled={records.isFetching} onPress={() => void records.refetch()} />
    </>}
  </Screen>
}
