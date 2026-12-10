import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import { api, change, errorMessage, privateImage, type User } from '../../../src/api'
import { AppHeader } from '../../../src/app-header'
import { ResourceLink } from '../../../src/LessonPartContent'
import { Icon } from '../../../src/icons'
import { useAuth } from '../../../src/auth'
import { dashboard, enrollments } from '../../../src/learning'
import { Reveal } from '../../../src/reveal'
import { CredButton, CredProgress, cred } from '../../../src/cred-theme'
import { Avatar, Field, Screen, Status, colors, fonts, styles } from '../../../src/ui'

type Certificates = { certificates: { code: string; course_name: string; issued_on: string; status: string }[] }
type Education = { institution: string; degree: string; field: string; start_year: number | null; end_year: number | null }
type Experience = { organization: string; title: string; start_year: number | null; end_year: number | null; current: boolean }
type StudentProfile = {
  headline: string; location: string; about: string; education: Education[]; experience: Experience[]
  skills: string[]; career_interests: string[]; github_url: string; linkedin_url: string; portfolio_url: string
  has_photo: boolean; resume: { name: string } | null; updated_at: string
}

function initials(name: string, username: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length) return parts.slice(0, 2).map(part => part[0]!.toUpperCase()).join('')
  return username.slice(0, 2).toUpperCase()
}

function openLink(url: string) {
  const target = /^https?:\/\//i.test(url) ? url : `https://${url}`
  void Linking.openURL(target).catch(() => undefined)
}

function yearRange(start: number | null, end: number | null, current?: boolean) {
  if (!start && !end) return ''
  return `${start ?? '—'} – ${current ? 'Present' : end ?? '—'}`
}

export default function Profile() {
  const { user, logout, updateUser } = useAuth()
  const router = useRouter()
  const [first, setFirst] = useState(user?.first_name ?? '')
  const [last, setLast] = useState(user?.last_name ?? '')
  const [editingName, setEditingName] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>()
  useEffect(() => {
    setFirst(user?.first_name ?? ''); setLast(user?.last_name ?? '')
    setEditingName(false); setNotice(undefined)
  }, [user?.id])
  const certificates = useQuery({ queryKey: ['certificates'], queryFn: () => api<Certificates>('/certificates/mine/') })
  const career = useQuery({ queryKey: ['student-profile'], queryFn: () => api<StudentProfile>('/auth/profile/student/') })
  const home = useQuery({ queryKey: ['dashboard'], queryFn: dashboard })
  const myCourses = useQuery({ queryKey: ['enrollments'], queryFn: enrollments })
  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(' ')
  const photo = career.data?.has_photo ? privateImage(`/auth/profile/student/photo/?v=${encodeURIComponent(career.data.updated_at)}`) : undefined

  const strengthFields = career.data ? [
    !!career.data.headline, !!career.data.location, !!career.data.about, career.data.skills.length > 0,
    career.data.education.length > 0, career.data.experience.length > 0,
    !!(career.data.github_url || career.data.linkedin_url || career.data.portfolio_url),
    !!career.data.has_photo, !!career.data.resume,
  ] : []
  const strengthDone = strengthFields.filter(Boolean).length
  const strengthPercent = strengthFields.length ? Math.round(strengthDone / strengthFields.length * 100) : 0

  async function save() {
    setBusy(true)
    setNotice(undefined)
    try {
      const data = await change<{ user: User }>('/auth/profile/', 'PATCH', { first_name: first, last_name: last })
      updateUser(data.user)
      setFirst(data.user.first_name)
      setLast(data.user.last_name)
      setNotice({ text: 'Profile saved.' })
      setEditingName(false)
    } catch (error) {
      setNotice({ text: errorMessage(error), error: true })
    } finally {
      setBusy(false)
    }
  }

  return <Screen compact topInset bottomInset={false}>
    <Reveal><AppHeader compact /></Reveal>

    <Reveal delay={60}>
      <View style={s.hero}>
        <View style={s.heroOrb} /><View style={s.heroOrbSmall} />
        <Text style={s.heroEyebrow}>CODING HUB · YOUR SPACE</Text>
        <View style={s.identity}>
          <View style={s.avatarWrap}>{photo ? <Image source={photo} accessibilityLabel="Your profile photo" style={s.photo} />
            : <Avatar size={58} label={initials(fullName || user?.username || '', user?.username || '')} />}</View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.name} accessibilityRole="header">{fullName || user?.username}</Text>
            <Text style={s.heroHeadline}>{career.data?.headline || 'Your next chapter starts with what you learn.'}</Text>
            {career.data?.location ? <Text style={s.heroLocation}>{career.data.location}</Text> : null}
          </View>
        </View>
        <View style={s.stats}>
          <View style={s.stat}><Text style={s.statNumber}>{myCourses.data?.length ?? 0}</Text><Text style={s.statLabel}>Courses</Text></View>
          <View style={s.stat}><Text style={s.statNumber}>{home.data?.completed_courses ?? 0}</Text><Text style={s.statLabel}>Completed</Text></View>
          <View style={s.stat}><Text style={s.statNumber}>{certificates.data?.certificates.length ?? 0}</Text><Text style={s.statLabel}>Certificates</Text></View>
          <View style={s.stat}><Text style={s.statNumber}>{home.data?.streak.current ?? 0}</Text><Text style={s.statLabel}>Day streak</Text></View>
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push('/career-profile')} style={s.heroAction}>
          <Text style={s.heroActionText}>Shape your career profile</Text><Icon name="arrow_forward" size={17} color={colors.brand} />
        </Pressable>
      </View>
    </Reveal>

    <View style={s.quickLinks}>
      <Pressable accessibilityRole="button" onPress={() => router.push('/courses')} style={s.quickLink}>
        <View style={[s.quickIcon, { backgroundColor: cred.accentSoft }]}><Icon name="school" size={19} color={cred.plum} /></View>
        <View style={{ flex: 1 }}><Text style={s.quickTitle}>My learning</Text><Text style={s.quickCaption}>Pick up a course</Text></View>
        <Icon name="chevron_right" size={18} color={cred.muted} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push('/notebook')} style={s.quickLink}>
        <View style={[s.quickIcon, { backgroundColor: colors.brandTint }]}><Icon name="auto_stories" size={19} color={cred.plum} /></View>
        <View style={{ flex: 1 }}><Text style={s.quickTitle}>Learning notebook</Text><Text style={s.quickCaption}>Your notes & saved moments</Text></View>
        <Icon name="chevron_right" size={18} color={cred.muted} />
      </Pressable>
    </View>

    {career.data && strengthFields.length ? <Reveal delay={90}>
      <View style={s.card}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={s.heading} accessibilityRole="header">Profile strength</Text>
          <Text style={[s.heading, { color: cred.plum }]}>{strengthPercent}%</Text>
        </View>
        <CredProgress completed={strengthDone} total={strengthFields.length} label={`Profile ${strengthPercent}% complete`} />
        <Text style={s.muted}>
          {strengthPercent === 100 ? 'All set. Your profile is ready to represent you.' : 'A little more detail helps mentors and future teams understand what you can do.'}
        </Text>
        {strengthPercent < 100 && <CredButton compact label="Add to my profile" onPress={() => router.push('/career-profile')} />}
      </View>
    </Reveal> : null}

    <Status pending={career.isPending} error={career.error} retry={() => void career.refetch()} />
    {career.data && <>
      {career.data.about ? <Reveal delay={110}><View style={s.card}>
        <Text style={s.heading} accessibilityRole="header">About</Text>
        <Text style={s.text}>{career.data.about}</Text>
      </View></Reveal> : null}

      {career.data.skills.length ? <Reveal delay={150}><View style={s.card}>
        <Text style={s.heading} accessibilityRole="header">Skills</Text>
        <View style={styles.row}>{career.data.skills.map(skill => <View key={skill} style={s.tag}><Text style={s.tagText}>{skill}</Text></View>)}</View>
      </View></Reveal> : null}

      {career.data.career_interests.length ? <Reveal delay={170}><View style={s.card}>
        <Text style={s.heading} accessibilityRole="header">Interested in</Text>
        <View style={styles.row}>{career.data.career_interests.map(interest => <View key={interest} style={[s.tag, s.tagWarning]}><Text style={s.tagText}>{interest}</Text></View>)}</View>
      </View></Reveal> : null}

      {career.data.resume ? <Reveal delay={180}><View style={s.card}>
        <Text style={s.heading} accessibilityRole="header">Resume</Text>
        <Text style={s.text}>{career.data.resume.name}</Text>
      </View></Reveal> : null}

      {(career.data.github_url || career.data.linkedin_url || career.data.portfolio_url) ? <Reveal delay={190}><View style={s.card}>
        <Text style={s.heading} accessibilityRole="header">Links</Text>
        <View style={styles.row}>
          {career.data.github_url ? <Pressable accessibilityRole="link" style={s.action} onPress={() => openLink(career.data!.github_url)}><Text style={s.link}>GitHub ↗</Text></Pressable> : null}
          {career.data.linkedin_url ? <Pressable accessibilityRole="link" style={s.action} onPress={() => openLink(career.data!.linkedin_url)}><Text style={s.link}>LinkedIn ↗</Text></Pressable> : null}
          {career.data.portfolio_url ? <Pressable accessibilityRole="link" style={s.action} onPress={() => openLink(career.data!.portfolio_url)}><Text style={s.link}>Portfolio ↗</Text></Pressable> : null}
        </View>
      </View></Reveal> : null}

      {career.data.education.length ? <Reveal delay={230}><View style={s.card}>
        <Text style={s.heading} accessibilityRole="header">Education</Text>
        {career.data.education.map((row, index) => <View key={index} style={s.listRow}>
          <Text style={[s.text, { fontWeight: '700' }]}>{row.institution}</Text>
          <Text style={s.muted}>{[row.degree, row.field].filter(Boolean).join(', ')}</Text>
          {yearRange(row.start_year, row.end_year) ? <Text style={s.muted}>{yearRange(row.start_year, row.end_year)}</Text> : null}
        </View>)}
      </View></Reveal> : null}

      {career.data.experience.length ? <Reveal delay={270}><View style={s.card}>
        <Text style={s.heading} accessibilityRole="header">Experience</Text>
        {career.data.experience.map((row, index) => <View key={index} style={s.listRow}>
          <Text style={[s.text, { fontWeight: '700' }]}>{row.title}</Text>
          <Text style={s.muted}>{row.organization}</Text>
          <Text style={s.muted}>{yearRange(row.start_year, row.end_year, row.current)}</Text>
        </View>)}
      </View></Reveal> : null}
    </>}

    <Reveal delay={310}>
      <View style={s.card}>
        <Text style={s.heading} accessibilityRole="header">Account</Text>
        <Text style={s.text}>{user?.username}</Text>
        {user?.email ? <Text style={s.muted}>{user.email}</Text> : null}
        {user?.phone ? <Text style={s.muted}>{user.phone}</Text> : null}
        {editingName ? <>
          <Field label="First name" autoComplete="given-name" maxLength={150} value={first} onChangeText={setFirst} editable={!busy} />
          <Field label="Last name" autoComplete="family-name" maxLength={150} value={last} onChangeText={setLast} editable={!busy} />
          {notice && <Text accessibilityLiveRegion="polite" style={notice.error ? styles.error : s.text}>{notice.text}</Text>}
          <View style={styles.row}>
            <CredButton label={busy ? 'Saving…' : 'Save'} onPress={() => void save()} disabled={busy} />
            <CredButton label="Cancel" secondary disabled={busy} onPress={() => setEditingName(false)} />
          </View>
        </> : <Pressable accessibilityRole="button" onPress={() => setEditingName(true)} style={s.action}><Text style={s.link}>Edit name</Text><Icon name="chevron_right" size={18} color={cred.steel} /></Pressable>}
      </View>
    </Reveal>

    <Reveal delay={350}><View style={{ gap: 3 }}>
      <Text accessibilityRole="header" style={s.heading}>Certificates</Text>
      <Text style={s.muted}>Milestones you can carry with you.</Text>
    </View></Reveal>
    <Status pending={certificates.isPending} error={certificates.error} retry={() => void certificates.refetch()} />
    {certificates.data?.certificates.length === 0 && <Text style={s.muted}>No institute certificates yet.</Text>}
    {certificates.data?.certificates.map((certificate, index) => <Reveal key={certificate.code} delay={390 + Math.min(index, 6) * 40}>
      <View style={s.card}>
        <Text style={s.heading}>{certificate.course_name}</Text>
        <Text style={s.text}>{certificate.code}</Text>
        <Text style={s.muted}>{certificate.status} · Issued {certificate.issued_on}</Text>
      </View>
    </Reveal>)}
    <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy }} style={[s.signOut, busy && { opacity: 0.5 }]} onPress={() => { void logout().catch(() => undefined) }}><Icon name="logout" size={18} color={colors.error} /><Text style={s.signOutText}>Sign out</Text></Pressable>
    <View style={s.card}>
      <Text accessibilityRole="header" style={s.heading}>Help & privacy</Text>
      <ResourceLink title="Contact support" url="https://codinghubs.in/#contact" />
      <ResourceLink title="Privacy policy" url="https://codinghubs.in/policies#privacy" />
    </View>
  </Screen>
}

const s = StyleSheet.create({
  card: { padding: 16, gap: 10, borderRadius: 16, backgroundColor: cred.surface, borderWidth: 1, borderColor: cred.border,
    shadowColor: cred.plum, shadowOpacity: 0.035, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 1 },
  hero: { position: 'relative', overflow: 'hidden', padding: 18, gap: 14, borderRadius: 22, backgroundColor: cred.plum },
  heroOrb: { position: 'absolute', width: 190, height: 190, borderRadius: 100, top: -118, right: -35, borderWidth: 1, borderColor: 'rgba(255,255,255,.13)', backgroundColor: 'rgba(255,255,255,.035)' },
  heroOrbSmall: { position: 'absolute', width: 100, height: 100, borderRadius: 55, bottom: 70, right: -58, borderWidth: 1, borderColor: 'rgba(244,197,66,.36)' },
  heroEyebrow: { color: 'rgba(255,255,255,.68)', fontFamily: fonts.sansBold, fontSize: 9, letterSpacing: 1.7 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarWrap: { borderRadius: 34, borderWidth: 2, borderColor: 'rgba(255,255,255,.6)' },
  photo: { width: 58, height: 58, borderRadius: 29 },
  name: { fontFamily: fonts.sansSemiBold, fontSize: 20, lineHeight: 26, color: colors.white },
  heroHeadline: { color: 'rgba(255,255,255,.78)', fontFamily: fonts.sans, fontSize: 11, lineHeight: 16 },
  heroLocation: { color: 'rgba(255,255,255,.62)', fontFamily: fonts.sans, fontSize: 10, lineHeight: 15 },
  heroAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 13,
    borderRadius: 12, backgroundColor: cred.text },
  heroActionText: { color: cred.plum, fontFamily: fonts.sansSemiBold, fontSize: 12 },
  quickLinks: { gap: 8 },
  quickLink: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 14, borderWidth: 1, borderColor: cred.border, backgroundColor: cred.surface },
  quickIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  quickTitle: { color: cred.plum, fontFamily: fonts.sansSemiBold, fontSize: 12, lineHeight: 17 },
  quickCaption: { color: cred.muted, fontFamily: fonts.sans, fontSize: 10, lineHeight: 15 },
  heading: { fontFamily: fonts.sansSemiBold, fontSize: 14, lineHeight: 20, color: cred.plum },
  text: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 20, color: cred.ink },
  muted: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 18, color: cred.muted },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  stat: { flexGrow: 1, flexBasis: '46%', paddingVertical: 8, paddingHorizontal: 6, gap: 2, borderRadius: 11,
    borderWidth: 1, borderColor: 'rgba(255,255,255,.14)', backgroundColor: 'rgba(255,255,255,.08)', alignItems: 'center' },
  statNumber: { fontFamily: fonts.sansSemiBold, fontSize: 17, lineHeight: 22, color: cred.text },
  statLabel: { fontFamily: fonts.sans, fontSize: 9, lineHeight: 14, color: cred.muted, textAlign: 'center' },
  action: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6 },
  link: { fontFamily: fonts.sansMedium, fontSize: 13, lineHeight: 19, color: cred.steel },
  tag: { alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6, backgroundColor: cred.accentSoft },
  tagWarning: { backgroundColor: colors.brandTint },
  tagText: { fontFamily: fonts.sansMedium, fontSize: 11, lineHeight: 16, color: cred.plum },
  listRow: { gap: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: cred.border },
  signOut: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 13, borderWidth: 1, borderColor: '#F2D7D7', backgroundColor: '#FFF7F7' },
  signOutText: { color: '#B73525', fontFamily: fonts.sansSemiBold, fontSize: 13 },
})
