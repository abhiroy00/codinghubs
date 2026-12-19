import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { api } from '../../frontend/src/lib/api'
import { RequestStatus, usePortalData } from './portal-data'

interface Education { institution: string; degree: string; field: string; start_year: number | null; end_year: number | null }
interface Experience { organization: string; title: string; start_year: number | null; end_year: number | null; current: boolean; description: string }

export interface StudentProfile {
  headline: string
  location: string
  about: string
  education: Education[]
  experience: Experience[]
  skills: string[]
  career_interests: string[]
  github_url: string
  linkedin_url: string
  portfolio_url: string
  has_photo: boolean
  resume: { name: string; size: number; uploaded_at: string } | null
  updated_at: string
}

type Errors = Record<string, unknown>

const PROFILE = '/auth/profile/student/'
const emptyEducation: Education = { institution: '', degree: '', field: '', start_year: null, end_year: null }
const emptyExperience: Experience = { organization: '', title: '', start_year: null, end_year: null, current: false, description: '' }

function message(errors: Errors | undefined, key: string): string {
  const value = errors?.[key]
  if (Array.isArray(value)) return value.map(item => typeof item === 'string' ? item : Object.values(item ?? {}).flat().join(' ')).filter(Boolean).join(' ')
  if (value && typeof value === 'object') return Object.values(value).flat().join(' ')
  return typeof value === 'string' ? value : ''
}

function FieldError({ errors, name }: { errors?: Errors; name: string }) {
  const text = message(errors, name)
  return text ? <span className="lp-field-error" role="alert">{text}</span> : null
}

const yearValue = (value: string) => value ? Number(value) : null

function addTag(value: string, items: string[], limit: number, onChange: (next: string[]) => void) {
  const tag = value.trim().replace(/\s+/g, ' ')
  if (!tag || items.length >= limit || items.some(item => item.localeCompare(tag, undefined, { sensitivity: 'accent' }) === 0)) return false
  onChange([...items, tag])
  return true
}

function TagEditor({ label, values, limit, placeholder, onChange }: { label: string; values: string[]; limit: number; placeholder: string; onChange: (next: string[]) => void }) {
  const [draft, setDraft] = useState('')
  const noun = label === 'Skills' ? 'skill' : 'career interest'
  function commit() {
    if (addTag(draft, values, limit, onChange)) setDraft('')
  }
  return <div className="lp-profile-tag-editor">
    <label>{label} <span className="lp-muted">(up to {limit})</span></label>
    <div className="lp-profile-tag-input">
      <input aria-label={`Add ${noun}`} value={draft} maxLength={noun === 'skill' ? 40 : 60} placeholder={placeholder}
        onChange={event => setDraft(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); commit() } }} />
      <button className="lp-button lp-secondary" type="button" onClick={commit} disabled={!draft.trim() || values.length >= limit}>Add</button>
    </div>
    <div className="lp-profile-tags" aria-label={`${label} tags`}>
      {values.map((item, index) => <span className="lp-profile-tag" key={`${item}-${index}`}>{item}
        <button type="button" aria-label={`Remove ${noun} ${item}`} onClick={() => onChange(values.filter((_, i) => i !== index))}>×</button>
      </span>)}
    </div>
    <span className="lp-profile-tag-count">{values.length} / {limit}</span>
  </div>
}

function Photo({ profile, onChange }: { profile: StudentProfile; onChange: (profile: StudentProfile) => void }) {
  const [src, setSrc] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!profile.has_photo) return
    let url = ''
    let active = true
    // The API needs the Bearer token, so the image is fetched and shown from a local object URL.
    api.get<Blob>(`${PROFILE}photo/`, { responseType: 'blob' }).then(({ data }) => {
      if (!active) return
      url = URL.createObjectURL(data)
      setSrc(url)
    }).catch(() => undefined)
    return () => { active = false; if (url) URL.revokeObjectURL(url) }
  }, [profile.has_photo, profile.updated_at])

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const body = new FormData()
    body.append('file', file)
    setBusy(true)
    setError('')
    try {
      onChange((await api.post<StudentProfile>(`${PROFILE}photo/`, body)).data)
    } catch (failure) {
      setError(message((failure as { response?: { data?: Errors } }).response?.data, 'file') || 'The photo could not be uploaded.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    try {
      await api.delete(`${PROFILE}photo/`)
      setSrc('')
      onChange({ ...profile, has_photo: false })
    } catch {
      setError('The photo could not be removed. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="lp-photo">
    <div className="lp-profile-photo-avatar">
      {profile.has_photo && src ? <img src={src} alt="Your profile photo" width={48} height={48} />
        : <span aria-hidden="true">CH</span>}
    </div>
    <div className="lp-profile-photo-copy">
      <strong>{profile.has_photo ? 'Profile photo uploaded' : 'No photo uploaded'}</strong>
      <span>JPG, PNG or WebP · up to 3 MB</span>
      <small>Photo is cropped to a square.</small>
    </div>
    <div className="lp-actions lp-profile-photo-actions">
      <label className="lp-button lp-secondary lp-file">
        {busy ? 'Working…' : profile.has_photo ? 'Replace photo' : 'Upload photo'}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={busy} />
      </label>
      {profile.has_photo && <button type="button" className="lp-button lp-secondary" onClick={() => void remove()} disabled={busy}>Remove photo</button>}
    </div>
    {error && <p role="alert" className="lp-field-error lp-profile-photo-error">{error}</p>}
  </div>
}

function Resume({ profile, onChange }: { profile: StudentProfile; onChange: (profile: StudentProfile) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const body = new FormData()
    body.append('file', file)
    setBusy(true)
    setError('')
    try {
      onChange((await api.post<StudentProfile>(`${PROFILE}resume/`, body)).data)
    } catch (failure) {
      setError(message((failure as { response?: { data?: Errors } }).response?.data, 'file') || 'The resume could not be uploaded.')
    } finally {
      setBusy(false)
    }
  }

  async function download() {
    setError('')
    try {
      const { data } = await api.get<Blob>(`${PROFILE}resume/`, { responseType: 'blob' })
      const url = URL.createObjectURL(data)
      const link = document.createElement('a')
      link.href = url
      link.download = profile.resume?.name || 'resume.pdf'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setError('The resume could not be downloaded. Try again.')
    }
  }

  async function remove() {
    setBusy(true)
    try {
      await api.delete(`${PROFILE}resume/`)
      onChange({ ...profile, resume: null })
    } catch {
      setError('The resume could not be removed. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="lp-resume">
    {profile.resume ? <p><strong>{profile.resume.name}</strong> · {Math.max(1, Math.round(profile.resume.size / 1024))} KB · uploaded {
      new Date(profile.resume.uploaded_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</p>
      : <p className="lp-muted">No resume uploaded.</p>}
    <div className="lp-actions">
      <label className="lp-button lp-secondary lp-file">
        {busy ? 'Working…' : profile.resume ? 'Replace resume' : 'Upload resume'}
        <input type="file" accept="application/pdf,.pdf" onChange={upload} disabled={busy} />
      </label>
      {profile.resume && <>
        <button type="button" className="lp-button lp-secondary" onClick={() => void download()}>Download</button>
        <button type="button" className="lp-button lp-secondary" onClick={() => void remove()} disabled={busy}>Remove</button>
      </>}
    </div>
    <p className="lp-muted">PDF up to 5 MB and 10 pages. Only you can download it.</p>
    {error && <p role="alert" className="lp-field-error">{error}</p>}
  </div>
}

export type ProfileSection = 'career' | 'education' | 'links'
function DetailsForm({ initial, onSaved, section }: { initial: StudentProfile; onSaved: (profile: StudentProfile) => void; section: ProfileSection }) {
  const [form, setForm] = useState(initial)
  const [skills, setSkills] = useState(initial.skills)
  const [interests, setInterests] = useState(initial.career_interests)
  const [errors, setErrors] = useState<Errors>()
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof StudentProfile>(key: K, value: StudentProfile[K]) => setForm(current => ({ ...current, [key]: value }))
  const setEducation = (index: number, patch: Partial<Education>) =>
    set('education', form.education.map((row, i) => i === index ? { ...row, ...patch } : row))
  const setExperience = (index: number, patch: Partial<Experience>) =>
    set('experience', form.experience.map((row, i) => i === index ? { ...row, ...patch } : row))

  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setStatus('')
    setErrors(undefined)
    try {
      const { data } = await api.patch<StudentProfile>(PROFILE, {
        headline: form.headline, location: form.location, about: form.about,
        github_url: form.github_url, linkedin_url: form.linkedin_url, portfolio_url: form.portfolio_url,
        skills, career_interests: interests, education: form.education, experience: form.experience,
      })
      setForm(data)
      setSkills(data.skills)
      setInterests(data.career_interests)
      onSaved(data)
      setStatus('Profile details saved.')
    } catch (failure) {
      const data = (failure as { response?: { data?: Errors } }).response?.data
      setErrors(data ?? {})
      setStatus(data ? 'Check the highlighted fields and save again.' : 'The profile could not be saved. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return <form className="lp-details" onSubmit={save} noValidate>
    {section === 'career' && <><fieldset>
      <legend>About you</legend>
      <label className="lp-profile-wide-field">Headline<input id="profile-headline" maxLength={120} value={form.headline} placeholder="e.g. Aspiring data analyst"
        onChange={e => set('headline', e.target.value)} /><FieldError errors={errors} name="headline" /></label>
      <label>City<input id="profile-location" maxLength={80} autoComplete="address-level2" value={form.location} placeholder="Enter your city" onChange={e => set('location', e.target.value)} /></label>
      <label className="lp-profile-wide-field">About<textarea id="profile-about" rows={3} maxLength={1500} value={form.about} placeholder="Tell us about your background and career goals."
        onChange={e => set('about', e.target.value)} /><FieldError errors={errors} name="about" /></label>
    </fieldset>

    <fieldset>
      <legend>Skills and interests</legend>
      <TagEditor label="Skills" values={skills} limit={30} placeholder="Python, SQL, Excel" onChange={setSkills} />
      <TagEditor label="Career interests" values={interests} limit={10} placeholder="Data analytics, AI engineering" onChange={setInterests} />
      <FieldError errors={errors} name="skills" />
      <FieldError errors={errors} name="career_interests" />
    </fieldset></>}

    {section === 'links' && <fieldset>
      <legend>Links</legend>
      <label>GitHub<input id="profile-github" type="url" inputMode="url" placeholder="https://github.com/your-name" value={form.github_url}
        onChange={e => set('github_url', e.target.value.trim())} /><FieldError errors={errors} name="github_url" /></label>
      <label>LinkedIn<input id="profile-linkedin" type="url" inputMode="url" placeholder="https://www.linkedin.com/in/your-name" value={form.linkedin_url}
        onChange={e => set('linkedin_url', e.target.value.trim())} /><FieldError errors={errors} name="linkedin_url" /></label>
      <label>Portfolio<input id="profile-portfolio" type="url" inputMode="url" placeholder="https://" value={form.portfolio_url}
        onChange={e => set('portfolio_url', e.target.value.trim())} /><FieldError errors={errors} name="portfolio_url" /></label>
    </fieldset>}

    {section === 'education' && <><fieldset>
      <legend>Education</legend>
      {form.education.map((row, index) => <div className="lp-entry" key={index}>
        <label>Institution<input id={`edu-${index}-institution`} maxLength={120} value={row.institution} onChange={e => setEducation(index, { institution: e.target.value })} /></label>
        <div className="lp-entry-row">
          <label>Degree<input id={`edu-${index}-degree`} maxLength={80} value={row.degree} onChange={e => setEducation(index, { degree: e.target.value })} /></label>
          <label>Field of study<input id={`edu-${index}-field`} maxLength={80} value={row.field} onChange={e => setEducation(index, { field: e.target.value })} /></label>
        </div>
        <div className="lp-entry-row">
          <label>Start year<input id={`edu-${index}-start`} type="number" inputMode="numeric" min={1950} value={row.start_year ?? ''} onChange={e => setEducation(index, { start_year: yearValue(e.target.value) })} /></label>
          <label>End year<input id={`edu-${index}-end`} type="number" inputMode="numeric" min={1950} value={row.end_year ?? ''} onChange={e => setEducation(index, { end_year: yearValue(e.target.value) })} /></label>
        </div>
        <button type="button" className="lp-link-button" onClick={() => set('education', form.education.filter((_, i) => i !== index))}>Remove this education</button>
      </div>)}
      <FieldError errors={errors} name="education" />
      {form.education.length < 10 && <button type="button" className="lp-button lp-secondary" onClick={() => set('education', [...form.education, { ...emptyEducation }])}>Add education</button>}
    </fieldset>

    <fieldset>
      <legend>Experience</legend>
      {form.experience.map((row, index) => <div className="lp-entry" key={index}>
        <div className="lp-entry-row">
          <label>Job title<input id={`exp-${index}-title`} maxLength={80} value={row.title} onChange={e => setExperience(index, { title: e.target.value })} /></label>
          <label>Organization<input id={`exp-${index}-organization`} maxLength={120} value={row.organization} onChange={e => setExperience(index, { organization: e.target.value })} /></label>
        </div>
        <div className="lp-entry-row">
          <label>Start year<input id={`exp-${index}-start`} type="number" inputMode="numeric" min={1950} value={row.start_year ?? ''} onChange={e => setExperience(index, { start_year: yearValue(e.target.value) })} /></label>
          <label>End year<input id={`exp-${index}-end`} type="number" inputMode="numeric" min={1950} value={row.end_year ?? ''} disabled={row.current}
            onChange={e => setExperience(index, { end_year: yearValue(e.target.value) })} /></label>
        </div>
        <label className="lp-check"><input id={`exp-${index}-current`} type="checkbox" checked={row.current} onChange={e => setExperience(index, { current: e.target.checked })} /> I work here now</label>
        <label>What you did<textarea id={`exp-${index}-description`} rows={3} maxLength={600} value={row.description} onChange={e => setExperience(index, { description: e.target.value })} /></label>
        <button type="button" className="lp-link-button" onClick={() => set('experience', form.experience.filter((_, i) => i !== index))}>Remove this experience</button>
      </div>)}
      <FieldError errors={errors} name="experience" />
      {form.experience.length < 15 && <button type="button" className="lp-button lp-secondary" onClick={() => set('experience', [...form.experience, { ...emptyExperience }])}>Add experience</button>}
    </fieldset></>}

    {status && <p role={errors ? 'alert' : 'status'} className={errors ? 'lp-field-error' : 'lp-success'}>{status}</p>}
    <button className="lp-button" disabled={busy}>{busy ? 'Saving…' : 'Save profile details'}</button>
  </form>
}

export function ProfileDetails({ section, onProfile }: { section: ProfileSection | 'personal'; onProfile?: (profile: StudentProfile) => void }) {
  const profile = usePortalData<StudentProfile>(PROFILE)
  const [current, setCurrent] = useState<StudentProfile>()
  const data = current ?? profile.data
  useEffect(() => { if (data) onProfile?.(data) }, [data, onProfile])
  if (!data) return <section className="lp-panel"><h2>Career profile</h2><RequestStatus {...profile} /></section>
  return <section className="lp-profile-tab-panel">
    {section === 'personal' && <section className="lp-panel lp-profile-wide lp-profile-photo-card"><h2>Profile photo</h2><Photo profile={data} onChange={setCurrent} /></section>}
    {section === 'links' && <section className="lp-panel lp-profile-wide"><h2>Resume</h2><Resume profile={data} onChange={setCurrent} /></section>}
    {section !== 'personal' && <section className="lp-panel lp-profile-wide"><h2>{section === 'career' ? 'Career profile' : section === 'education' ? 'Education & experience' : 'Professional links'}</h2><p className="lp-muted">Only you can see these details. They are used for your resume and placement applications.</p><DetailsForm initial={data} onSaved={setCurrent} section={section} /></section>}
  </section>
}
