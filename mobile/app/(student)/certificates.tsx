import { useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Linking, Text, View } from 'react-native'
import { ApiError, api, certificateDownloadUrl, change, errorMessage } from '../../src/api'
import { useAuth } from '../../src/auth'
import { acceptedCertificateRequest, certificateRequest, certificateRequestBlock, indiaToday, type CertificateRequest, type CertificateApplicationRecord, type InstituteRecords } from '../../src/certificate-application'
import { ResourceLink } from '../../src/LessonPartContent'
import { Reveal } from '../../src/reveal'
import { Button, Field, Screen, Status, styles } from '../../src/ui'


type RoadmapCertificate = {
  certificate_id: string
  course_slug: string
  course_name: string
  completed_at: string
}


function CertificateApplicationForm({ loadRecords, onDone }: { loadRecords: () => Promise<InstituteRecords>; onDone: () => void }) {
  const { user } = useAuth()
  const demo = !!user && user.id < 0
  const [form, setForm] = useState<CertificateRequest>({ full_name: [user?.first_name, user?.last_name].filter(Boolean).join(' '), course_name: '', completed_on: '', batch: '', phone: user?.phone ?? '', note: '' })
  const [busy, setBusy] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef<{ request: CertificateRequest; knownIds: number[] } | null>(null)
  const sending = useRef(false)
  const editable = !busy && !uncertain
  const set = (key: keyof CertificateRequest, value: string) => setForm(previous => ({ ...previous, [key]: value }))

  async function submit() {
    if (sending.current) return
    sending.current = true; setBusy(true); setError('')
    let posting = false
    try {
      const request = pending.current?.request ?? certificateRequest(form, indiaToday())
      const latest = await loadRecords()
      if (pending.current && acceptedCertificateRequest(latest, request, pending.current.knownIds)) {
        pending.current = null; setUncertain(false); onDone(); return
      }
      const blocked = certificateRequestBlock(latest, request.course_name)
      if (blocked) { pending.current = null; setUncertain(false); setError(blocked); return }
      pending.current ??= { request, knownIds: latest.applications.map(record => record.id) }
      posting = true
      await change<CertificateApplicationRecord>('/certificates/applications/', 'POST', pending.current.request)
      pending.current = null; setUncertain(false); onDone()
    } catch (failure) {
      const unknownOutcome = !!pending.current && (!posting || !(failure instanceof ApiError) || failure.status >= 500)
      if (!unknownOutcome) pending.current = null
      setUncertain(unknownOutcome)
      setError(unknownOutcome ? 'Could not confirm the request. Retry checks your application status first.' : errorMessage(failure))
    } finally { sending.current = false; setBusy(false) }
  }

  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.heading}>{demo ? 'Demo certificate request' : 'Request certificate'}</Text>
    <Text style={styles.muted}>For completed classroom or live courses. The academic team checks attendance, assessments and fee clearance.</Text>
    {demo && <Text style={styles.muted}>Local demo only. No certificate is issued.</Text>}
    <Field label="Full name" maxLength={80} autoComplete="name" value={form.full_name} onChangeText={value => set('full_name', value)} editable={editable} />
    <Field label="Completed course" maxLength={120} value={form.course_name} onChangeText={value => set('course_name', value)} editable={editable} />
    <Field label="Completed on (YYYY-MM-DD)" placeholder={indiaToday()} maxLength={10} autoCorrect={false} value={form.completed_on} onChangeText={value => set('completed_on', value)} editable={editable} />
    <Field label="Batch or trainer (optional)" maxLength={80} value={form.batch} onChangeText={value => set('batch', value)} editable={editable} />
    <Field label="Phone (optional)" keyboardType="phone-pad" maxLength={20} value={form.phone} onChangeText={value => set('phone', value)} editable={editable} />
    <Field label="Note (optional)" multiline maxLength={500} value={form.note} onChangeText={value => set('note', value)} editable={editable} />
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <Button label={busy ? 'Checking…' : uncertain ? 'Check status & retry' : demo ? 'Submit demo request' : 'Submit application'}
      disabled={busy || (!uncertain && (!form.full_name.trim() || !form.course_name.trim() || !form.completed_on))} onPress={() => void submit()} />
  </View>
}

export default function CertificatesScreen() {
  const { user } = useAuth()
  const demo = !!user && user.id < 0
  const records = useQuery({ queryKey: ['certificates'], queryFn: () => api<InstituteRecords>('/certificates/mine/') })
  const roadmap = useQuery({ queryKey: ['roadmap-certificates'], queryFn: () => api<RoadmapCertificate[]>('/courses/certificates/') })
  const [downloading, setDownloading] = useState('')
  const [error, setError] = useState('')
  const [applying, setApplying] = useState(false)
  const [applicationNotice, setApplicationNotice] = useState('')

  async function loadRecords() {
    const result = await records.refetch()
    if (result.error) throw result.error
    if (!result.data) throw new Error('Your certificate records could not be loaded.')
    return result.data
  }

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
    <Reveal>
      <View>
        <Text style={styles.sectionHeading} accessibilityRole="header">Certificates</Text>
        <Text style={styles.sectionSubtitle}>Your learning achievements</Text>
      </View>
    </Reveal>
    <Button label={applying ? 'Hide application' : 'Request certificate'} secondary onPress={() => setApplying(value => !value)} />
    {!!applicationNotice && <Text accessibilityLiveRegion="polite" style={styles.text}>{applicationNotice}</Text>}
    <View style={applying ? undefined : { display: 'none' }} accessibilityElementsHidden={!applying} importantForAccessibility={applying ? 'auto' : 'no-hide-descendants'}>
      <CertificateApplicationForm key={user?.id} loadRecords={loadRecords} onDone={() => {
        setApplicationNotice(demo ? 'Demo request saved for this session.' : 'Application received. Track its review below.')
        setApplying(false); void records.refetch()
      }} />
    </View>
    <ResourceLink title="Verify a certificate" url="https://codinghubs.in/certificates/#verify" />
    <Text accessibilityRole="header" style={styles.heading}>Institute certificates</Text>
    <Status pending={records.isPending} error={records.error} retry={() => void records.refetch()} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {records.data && <>
      {records.data.certificates.length === 0 && <Text style={styles.muted}>No institute certificates issued yet.</Text>}
      {records.data.certificates.map((record, index) => <Reveal key={record.code} delay={60 + Math.min(index, 6) * 50}>
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>{record.course_name}</Text>
          <Text selectable style={styles.text}>{record.code}</Text>
          {record.issued_on && <Text style={styles.muted}>Issued on {record.issued_on}</Text>}
          {record.status === 'valid' ? <Button label={downloading === record.code ? 'Preparing PDF…' : 'Download PDF'}
            disabled={!!downloading} onPress={() => void download(record.code)} /> : <Text style={styles.muted}>{record.status === 'replaced' ? 'Replaced by a reissue' : 'Revoked'}</Text>}
          <ResourceLink title="Check verification status" url={`https://codinghubs.in/certificates/verify/?id=${encodeURIComponent(record.code)}`} />
        </View>
      </Reveal>)}
      <Reveal delay={60 + Math.min(records.data.certificates.length, 6) * 50}>
        <Text accessibilityRole="header" style={styles.heading}>Applications</Text>
      </Reveal>
      {records.data.applications.length === 0 && <Text style={styles.muted}>No applications yet.</Text>}
      {records.data.applications.map((record, index) => <Reveal key={record.id} delay={110 + Math.min(records.data!.certificates.length, 6) * 50 + Math.min(index, 6) * 50}>
        <View style={styles.card}>
          <Text style={styles.heading}>{record.course_name}</Text>
          <Text style={styles.text}>{record.status === 'pending' ? 'Awaiting review' : record.status === 'approved' ? 'Approved' : 'Rejected'}</Text>
          {record.completed_on && <Text style={styles.muted}>Completed {record.completed_on}</Text>}
          {record.created_at && <Text style={styles.muted}>Applied {new Date(record.created_at).toLocaleDateString('en-IN')}</Text>}
          {record.staff_note ? <Text style={styles.muted}>{record.staff_note}</Text> : null}
        </View>
      </Reveal>)}
    </>}
    <Text accessibilityRole="header" style={styles.heading}>Online roadmap certificates</Text>
    <Status pending={roadmap.isPending} error={roadmap.error} retry={() => void roadmap.refetch()} />
    {roadmap.data?.length === 0 && <Text style={styles.muted}>No roadmap certificates issued yet.</Text>}
    {roadmap.data?.map(record => <View key={record.certificate_id} style={styles.card}>
      <Text accessibilityRole="header" style={styles.heading}>{record.course_name}</Text>
      <Text style={styles.muted}>Completed {new Date(record.completed_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</Text>
      <Text selectable style={styles.text}>Certificate ID {record.certificate_id}</Text>
      <ResourceLink title="View certificate" url={`https://codinghubs.in/certificates/${encodeURIComponent(record.course_slug)}`} />
    </View>)}
    <Button label="Refresh certificates" secondary disabled={records.isFetching || roadmap.isFetching}
      onPress={() => { void records.refetch(); void roadmap.refetch() }} />
  </Screen>
}
