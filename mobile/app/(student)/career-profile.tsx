import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as DocumentPicker from 'expo-document-picker'
import * as ImagePicker from 'expo-image-picker'
import { useState } from 'react'
import { Image, Pressable, Switch, Text, View } from 'react-native'
import { api, ApiError, change, errorMessage, privateImage, remove, upload } from '../../src/api'
import { Reveal } from '../../src/reveal'
import { Button, colors, Field, Screen, Status, styles } from '../../src/ui'

type Education = { institution: string; degree: string; field: string; start_year: number | null; end_year: number | null }
type Experience = { organization: string; title: string; start_year: number | null; end_year: number | null; current: boolean; description: string }
type Profile = {
  headline: string; location: string; about: string; education: Education[]; experience: Experience[]
  skills: string[]; career_interests: string[]; github_url: string; linkedin_url: string; portfolio_url: string
  has_photo: boolean; resume: { name: string; size: number; uploaded_at: string } | null; updated_at: string
}

const PROFILE = '/auth/profile/student/'
const terms = (value: string) => value.split(',').map(item => item.trim()).filter(Boolean)
const year = (value: string) => /^\d{4}$/.test(value.trim()) ? Number(value) : null

/** Flattens DRF field errors, including errors inside education and experience rows, into one readable line. */
function problems(error: unknown) {
  if (!(error instanceof ApiError) || error.status !== 400 || !error.body || typeof error.body !== 'object') return errorMessage(error)
  const flat = (value: unknown): string[] => typeof value === 'string' ? [value]
    : Array.isArray(value) ? value.flatMap(flat) : value && typeof value === 'object' ? Object.values(value).flatMap(flat) : []
  return Object.entries(error.body).map(([field, value]) => `${field.replaceAll('_', ' ')}: ${flat(value).join(' ')}`).join('\n')
}

function Files({ profile, onChange }: { profile: Profile; onChange: (profile: Profile) => void }) {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>()

  async function run(task: () => Promise<Profile | null>, done: string) {
    setBusy(true)
    setNotice(undefined)
    try {
      const next = await task()
      if (next) onChange(next)
      setNotice({ text: done })
    } catch (error) {
      setNotice({ text: problems(error), error: true })
    } finally {
      setBusy(false)
    }
  }

  async function pickPhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 })
    const asset = result.canceled ? undefined : result.assets[0]
    if (!asset) return
    const form = new FormData()
    // React Native uploads a local file from this descriptor.
    form.append('file', { uri: asset.uri, name: asset.fileName ?? 'photo.jpg', type: asset.mimeType ?? 'image/jpeg' } as unknown as Blob)
    await run(() => upload<Profile>(`${PROFILE}photo/`, form), 'Photo updated.')
  }

  async function pickResume() {
    const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true })
    const asset = result.canceled ? undefined : result.assets[0]
    if (!asset) return
    const form = new FormData()
    form.append('file', { uri: asset.uri, name: asset.name.toLowerCase().endsWith('.pdf') ? asset.name : `${asset.name}.pdf`, type: 'application/pdf' } as unknown as Blob)
    await run(() => upload<Profile>(`${PROFILE}resume/`, form), 'Resume uploaded.')
  }

  const photo = profile.has_photo ? privateImage(`${PROFILE}photo/?v=${encodeURIComponent(profile.updated_at)}`) : undefined
  return <View style={styles.card}>
    <Text style={styles.heading} accessibilityRole="header">Photo and resume</Text>
    <View style={[styles.row, { alignItems: 'center' }]}>
      {photo ? <Image source={photo} accessibilityLabel="Your profile photo" style={{ width: 72, height: 72, borderRadius: 36 }} />
        : <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={styles.muted}>No photo</Text></View>}
      <View style={{ flex: 1, gap: 8 }}>
        <Button label={profile.has_photo ? 'Replace photo' : 'Upload photo'} secondary disabled={busy} onPress={() => void pickPhoto()} />
        {profile.has_photo && <Button label="Remove photo" secondary disabled={busy}
          onPress={() => void run(async () => { await remove(`${PROFILE}photo/`); return { ...profile, has_photo: false } }, 'Photo removed.')} />}
      </View>
    </View>
    <Text style={styles.muted}>JPG, PNG or WebP up to 3 MB.</Text>
    <Text style={styles.text}>{profile.resume ? `Resume: ${profile.resume.name}` : 'No resume uploaded.'}</Text>
    <Button label={profile.resume ? 'Replace resume' : 'Upload resume (PDF)'} secondary disabled={busy} onPress={() => void pickResume()} />
    {profile.resume && <Button label="Remove resume" secondary disabled={busy}
      onPress={() => void run(async () => { await remove(`${PROFILE}resume/`); return { ...profile, resume: null } }, 'Resume removed.')} />}
    <Text style={styles.muted}>PDF up to 5 MB and 10 pages. Only you can download it, from the website.</Text>
    {notice && <Text accessibilityLiveRegion="polite" style={notice.error ? styles.error : styles.text}>{notice.text}</Text>}
  </View>
}

function YearFields({ start, end, disabledEnd, onChange }: {
  start: number | null; end: number | null; disabledEnd?: boolean; onChange: (start: number | null, end: number | null) => void
}) {
  const [from, setFrom] = useState(start ? String(start) : '')
  const [to, setTo] = useState(end ? String(end) : '')
  return <View style={styles.row}>
    <View style={{ flex: 1, minWidth: 120 }}><Field label="Start year" keyboardType="number-pad" maxLength={4} value={from}
      onChangeText={value => { setFrom(value); onChange(year(value), year(to)) }} /></View>
    <View style={{ flex: 1, minWidth: 120 }}><Field label="End year" keyboardType="number-pad" maxLength={4} value={disabledEnd ? '' : to} editable={!disabledEnd}
      onChangeText={value => { setTo(value); onChange(year(from), year(value)) }} /></View>
  </View>
}

function Details({ initial, onSaved }: { initial: Profile; onSaved: (profile: Profile) => void }) {
  const [form, setForm] = useState(initial)
  const [skills, setSkills] = useState(initial.skills.join(', '))
  const [interests, setInterests] = useState(initial.career_interests.join(', '))
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>()
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => setForm(current => ({ ...current, [key]: value }))
  const education = (index: number, patch: Partial<Education>) => set('education', form.education.map((row, i) => i === index ? { ...row, ...patch } : row))
  const experience = (index: number, patch: Partial<Experience>) => set('experience', form.experience.map((row, i) => i === index ? { ...row, ...patch } : row))

  async function save() {
    setBusy(true)
    setNotice(undefined)
    try {
      const data = await change<Profile>(PROFILE, 'PATCH', {
        headline: form.headline, location: form.location, about: form.about,
        github_url: form.github_url.trim(), linkedin_url: form.linkedin_url.trim(), portfolio_url: form.portfolio_url.trim(),
        skills: terms(skills), career_interests: terms(interests), education: form.education, experience: form.experience,
      })
      setSkills(data.skills.join(', '))
      setInterests(data.career_interests.join(', '))
      onSaved(data)
      setNotice({ text: 'Profile details saved.' })
    } catch (error) {
      setNotice({ text: problems(error), error: true })
    } finally {
      setBusy(false)
    }
  }

  return <>
    <View style={styles.card}>
      <Text style={styles.heading} accessibilityRole="header">About you</Text>
      <Field label="Headline" maxLength={120} value={form.headline} onChangeText={value => set('headline', value)} />
      <Field label="City" maxLength={80} value={form.location} onChangeText={value => set('location', value)} />
      <Field label="About" multiline maxLength={1500} value={form.about} onChangeText={value => set('about', value)} />
      <Field label="Skills (separate with commas)" value={skills} onChangeText={setSkills} autoCapitalize="none" />
      <Field label="Career interests (separate with commas)" value={interests} onChangeText={setInterests} />
    </View>
    <View style={styles.card}>
      <Text style={styles.heading} accessibilityRole="header">Links</Text>
      <Field label="GitHub" placeholder="https://github.com/your-name" keyboardType="url" autoCapitalize="none" value={form.github_url} onChangeText={value => set('github_url', value)} />
      <Field label="LinkedIn" placeholder="https://www.linkedin.com/in/your-name" keyboardType="url" autoCapitalize="none" value={form.linkedin_url} onChangeText={value => set('linkedin_url', value)} />
      <Field label="Portfolio" placeholder="https://" keyboardType="url" autoCapitalize="none" value={form.portfolio_url} onChangeText={value => set('portfolio_url', value)} />
    </View>
    <View style={styles.card}>
      <Text style={styles.heading} accessibilityRole="header">Education</Text>
      {form.education.map((row, index) => <View key={index} style={{ gap: 12, borderTopWidth: index ? 1 : 0, borderTopColor: colors.line, paddingTop: index ? 12 : 0 }}>
        <Field label="Institution" maxLength={120} value={row.institution} onChangeText={value => education(index, { institution: value })} />
        <Field label="Degree" maxLength={80} value={row.degree} onChangeText={value => education(index, { degree: value })} />
        <Field label="Field of study" maxLength={80} value={row.field} onChangeText={value => education(index, { field: value })} />
        <YearFields start={row.start_year} end={row.end_year} onChange={(start_year, end_year) => education(index, { start_year, end_year })} />
        <Pressable accessibilityRole="button" onPress={() => set('education', form.education.filter((_, i) => i !== index))}>
          <Text style={[styles.error, { textDecorationLine: 'underline' }]}>Remove this education</Text></Pressable>
      </View>)}
      {form.education.length < 10 && <Button label="Add education" secondary
        onPress={() => set('education', [...form.education, { institution: '', degree: '', field: '', start_year: null, end_year: null }])} />}
    </View>
    <View style={styles.card}>
      <Text style={styles.heading} accessibilityRole="header">Experience</Text>
      {form.experience.map((row, index) => <View key={index} style={{ gap: 12, borderTopWidth: index ? 1 : 0, borderTopColor: colors.line, paddingTop: index ? 12 : 0 }}>
        <Field label="Job title" maxLength={80} value={row.title} onChangeText={value => experience(index, { title: value })} />
        <Field label="Organization" maxLength={120} value={row.organization} onChangeText={value => experience(index, { organization: value })} />
        <YearFields start={row.start_year} end={row.end_year} disabledEnd={row.current} onChange={(start_year, end_year) => experience(index, { start_year, end_year })} />
        <View style={[styles.row, { alignItems: 'center' }]}>
          <Switch value={row.current} onValueChange={value => experience(index, { current: value })} accessibilityLabel="I work here now" />
          <Text style={styles.text}>I work here now</Text>
        </View>
        <Field label="What you did" multiline maxLength={600} value={row.description} onChangeText={value => experience(index, { description: value })} />
        <Pressable accessibilityRole="button" onPress={() => set('experience', form.experience.filter((_, i) => i !== index))}>
          <Text style={[styles.error, { textDecorationLine: 'underline' }]}>Remove this experience</Text></Pressable>
      </View>)}
      {form.experience.length < 15 && <Button label="Add experience" secondary
        onPress={() => set('experience', [...form.experience, { organization: '', title: '', start_year: null, end_year: null, current: false, description: '' }])} />}
    </View>
    {notice && <Text accessibilityLiveRegion="polite" style={notice.error ? styles.error : styles.text}>{notice.text}</Text>}
    <Button label={busy ? 'Saving…' : 'Save profile details'} disabled={busy} onPress={() => void save()} />
  </>
}

export default function CareerProfile() {
  const queries = useQueryClient()
  const query = useQuery({ queryKey: ['student-profile'], queryFn: () => api<Profile>(PROFILE) })
  const update = (profile: Profile) => queries.setQueryData(['student-profile'], profile)
  return <Screen>
    <Reveal>
      <View>
        <Text style={styles.sectionHeading} accessibilityRole="header">Career profile</Text>
        <Text style={styles.sectionSubtitle}>Only you can see these details. They will be used for your resume builder and placement applications.</Text>
      </View>
    </Reveal>
    <Status pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {query.data && <>
      <Reveal delay={60}><Files profile={query.data} onChange={update} /></Reveal>
      <Reveal delay={110}><Details initial={query.data} onSaved={update} /></Reveal>
    </>}
  </Screen>
}
