import { useEffect, useState, type FormEvent } from 'react'
import { trackLead } from '../../lib/analytics'
import { api } from '../../lib/api'
import { COURSE_OPTIONS, EDUCATION_OPTIONS, WHATSAPP } from './data'
import { FsIcon } from './icons'
import { COURSE_CATALOG } from '../../learning/catalog'
import './enrollment.css'
import { formatDemoPreference, nextDemoDate, validDemoDate } from './demoSchedule'

export function normalizePhone(v: string): string | null {
  let d = String(v).replace(/[\s\-().]/g, '')
  if (/[^\d+]/.test(d)) return null
  d = d.replace(/^\+?91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '')
  return /^[6-9]\d{9}$/.test(d) ? d : null
}

const validators = {
  name: (v: string) => /^[\p{L}][\p{L} .'-]{1,79}$/u.test(v.trim()) && v.trim().replace(/[^\p{L}]/gu, '').length >= 2,
  phone: (v: string) => !!normalizePhone(v),
  email: (v: string) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v.trim()) && v.trim().length <= 120,
  course: (v: string) => !!v,
}
const messages = {
  name: 'Please enter your full name (letters only).',
  phone: 'Enter a valid 10-digit Indian mobile number (starting with 6, 7, 8 or 9).',
  email: 'Enter a valid email address, e.g. name@example.com.',
  course: "Please select the course you're interested in.",
}

interface RegisterFormProps {
  compact?: boolean
  intent?: 'demo' | 'enrollment'
  onThanksChange?: (shown: boolean) => void
  prefillCourse?: string | null
  prefillToken?: number
  /** Prefix for element ids so the form can be mounted twice on one page (inline and in the popup). */
  idPrefix?: string
  /** The live course offer that opened this form, recorded with the enquiry. */
  campaignId?: number | null
}

export function RegisterForm({ onThanksChange, prefillCourse, prefillToken, idPrefix = '', intent = 'demo', campaignId = null, compact = false }: RegisterFormProps = {}) {
  const enrollment = intent === 'enrollment'
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [course, setCourse] = useState('')
  const [education, setEducation] = useState('')
  const [waConsent, setWaConsent] = useState(false)
  const [company, setCompany] = useState('') // honeypot
  const [demoDate, setDemoDate] = useState(nextDemoDate)
  const [demoTime, setDemoTime] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<{ msg: string; type: 'error' | 'info' | '' }>({ msg: '', type: '' })
  const [submitting, setSubmitting] = useState(false)
  const [thanks, setThanks] = useState<{ firstName: string; course: string; preference?: string } | null>(null)

  useEffect(() => {
    onThanksChange?.(!!thanks)
    if (thanks && enrollment) document.getElementById(`${idPrefix}thanks`)?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thanks])

  useEffect(() => {
    if (prefillCourse) {
      setCourse(prefillCourse)
      setErrors((e) => ({ ...e, course: '' }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillToken])

  function validateAll() {
    const values = { name, phone, email, course }
    const next: Record<string, string> = {}
    ;(Object.keys(validators) as (keyof typeof validators)[]).forEach((key) => {
      if (!validators[key](values[key])) next[key] = messages[key]
    })
    if (!enrollment) {
      if (!validDemoDate(demoDate)) next.demo_date = 'Choose tomorrow or a later date for your demo request.'
      if (demoTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(demoTime)) next.demo_time = 'Choose a valid time in IST.'
    }
    setErrors(next)
    return next
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setStatus({ msg: '', type: '' })
    const fieldErrors = validateAll()
    if (Object.keys(fieldErrors).length > 0) {
      setStatus({ msg: 'Please correct the highlighted fields.', type: 'error' })
      return
    }

    if (company) {
      setStatus({ msg: 'Your request was not submitted. Please reload the page and try again.', type: 'error' })
      return
    }

    const normalized = normalizePhone(phone)!
    const dupKey = `${enrollment ? 'enrollment_enquiry' : 'lp_reg'}_${normalized}_${course}${enrollment ? '' : `_${demoDate}_${demoTime}`}`
    let prev: { ts?: number } | null = null
    try {
      const stored = localStorage.getItem(dupKey)
      prev = stored ? JSON.parse(stored) : null
    } catch {
      // Browser storage is optional; it must never prevent registration.
    }
    if (prev?.ts && Date.now() - prev.ts < 24 * 36e5) {
      setStatus({ msg: enrollment ? `You've already sent an enquiry for ${course} with this mobile number. Our team will contact you about admission options.` : `You've already registered for ${course} with this mobile number. We'll contact you with the session details — no need to register again.`, type: 'info' })
      return
    }

    setSubmitting(true)
    try {
      let duplicate = false
      const lead = {
        name: name.trim().replace(/\s+/g, ' '),
        phone: '+91' + normalized,
        email: email.trim(),
        education,
        whatsapp_consent: waConsent,
        course,
        mode: enrollment ? 'expert' : 'demo',
        source_page: window.location.pathname,
        ...(!enrollment ? { demo_date: demoDate, ...(demoTime ? { demo_time: demoTime } : {}) } : {}),
      }
      try {
        const response = await api.post('/leads/', campaignId ? { ...lead, campaign: campaignId } : lead)
        duplicate = response.data?.duplicate === true
      } catch (error) {
        // If the offer ended while the form was open, keep the enquiry and drop only the offer reference.
        const data = (error as { response?: { status?: number; data?: Record<string, unknown> } }).response
        if (!(campaignId && data?.status === 400 && data.data?.campaign)) throw error
        const response = await api.post('/leads/', lead)
        duplicate = response.data?.duplicate === true
      }
      try {
        localStorage.setItem(dupKey, JSON.stringify({ ts: Date.now() }))
      } catch {
        // The server accepted the lead even when local storage is unavailable.
      }
      setThanks({ firstName: name.trim().split(' ')[0], course, ...(!enrollment ? { preference: formatDemoPreference(demoDate, demoTime) } : {}) })
      if (!duplicate) trackLead(enrollment ? 'enquiry' : 'demo', course, campaignId)
    } catch {
      setStatus({ msg: enrollment ? 'Your enquiry could not be sent. Please try again.' : 'Something went wrong and your registration was not submitted. Please try again.', type: 'error' })
    } finally {
      setSubmitting(false)
    }
  }

  function registerAgain() {
    setThanks(null)
    setName('')
    setPhone('')
    setEmail('')
    setCourse('')
    setEducation('')
    setWaConsent(false)
    setDemoDate(nextDemoDate())
    setDemoTime('')
    setErrors({})
    setStatus({ msg: '', type: '' })
  }

  if (thanks) {
    const waText = enrollment ? `Hi! I sent an enrollment enquiry for "${thanks.course}". My name is ${thanks.firstName}. Please share the admission details.` : WHATSAPP.message.replace('{course}', thanks.course).replace('{name}', thanks.firstName)
    return (
      <div className="thanks" id={`${idPrefix}thanks`} tabIndex={-1}>
        <div className="thanks-ico" aria-hidden="true">
          <FsIcon id="i-check" />
        </div>
        <h2 id={`${idPrefix}thanks-title`}>{enrollment ? 'Enquiry received' : "You're registered!"}</h2>
        <p className="thanks-sub">
          {enrollment ? `Thank you, ${thanks.firstName}. We've received your enrollment enquiry.` : thanks.firstName ? `Thank you, ${thanks.firstName}. We've received your registration for the free live session.` : "We've received your registration for the free live session."}
        </p>
        <div className="thanks-course">
          <span>Selected course</span>
          <strong>{thanks.course}</strong>
        </div>
        <h3>What happens next?</h3>
        {thanks.preference && <p>Preferred demo: {thanks.preference}</p>}
        {enrollment ? <ol className="next">
          <li>Our team will contact you at the mobile number or email you provided.</li>
          <li>Discuss course availability, fees and admission steps with our counsellor.</li>
          <li>This enquiry does not confirm enrollment or take a payment.</li>
        </ol> : <ol className="next">
          <li>Our team will confirm your requested slot and share the session date, time and joining link on the mobile number / email you provided.</li>
          <li>Keep a laptop or phone with a stable internet connection ready for the live session.</li>
          <li>Note down your questions — you can ask the trainer during the Q&amp;A.</li>
        </ol>}
        <a className="btn btn-wa btn-block" href={`https://wa.me/${WHATSAPP.number}?text=${encodeURIComponent(waText)}`} target="_blank" rel="noopener noreferrer">
          <FsIcon id="i-wa" />
          <span>Message us on WhatsApp</span>
        </a>
        <p className="wa-note">Optional — opens WhatsApp with a pre-filled message. Only send it if you'd like to chat with us there.</p>
        <button type="button" className="link-btn" id={`${idPrefix}againBtn`} onClick={registerAgain}>
          {enrollment ? 'Enquire about another course' : 'Register for another course'}
        </button>
      </div>
    )
  }

  return (
    <div id={`${idPrefix}formWrap`}>
      <div className="form-head">
        {compact && <span className="rp-form-kicker">YOUR FIRST STEP IS ON US</span>}
        <h2 id={`${idPrefix}form-title`}>{enrollment ? 'Enrollment enquiry' : compact ? 'Let’s find your starting point.' : 'Reserve your free seat'}</h2>
        <p>{enrollment ? 'Share your contact details and preferred course. Our team will help you explore admission options.' : compact ? 'Tell us a little about yourself. We’ll help you choose a free demo that fits.' : 'Fill in your details to register for the free live online session.'}</p>
        {!enrollment && <ul className="form-meta" aria-label="Session summary">
          <li>
            <FsIcon id="i-clock" />2 Hours
          </li>
          <li>
            <FsIcon id="i-monitor" />Live Online
          </li>
          <li>
            <FsIcon id="i-ticket" />Free
          </li>
        </ul>}
      </div>
      <form className="lead-form" id={`${idPrefix}leadForm`} noValidate aria-labelledby={`${idPrefix}form-title`} onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor={`${idPrefix}f-name`}>
            Full Name <span className="req" aria-hidden="true">*</span>
          </label>
          <input
            id={`${idPrefix}f-name`}
            name="name"
            type="text"
            autoComplete="name"
            maxLength={80}
            required
            aria-describedby={`${idPrefix}e-name`}
            placeholder="Your full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={!!errors.name}
          />
          <p className="err" id={`${idPrefix}e-name`}>
            {errors.name}
          </p>
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}f-phone`}>
            Mobile Number <span className="req" aria-hidden="true">*</span>
          </label>
          <div className="phone-wrap">
            <span className="cc" aria-hidden="true">+91</span>
            <input
              id={`${idPrefix}f-phone`}
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={14}
              required
              aria-describedby={`${idPrefix}e-phone`}
              placeholder="10-digit mobile number"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s-]/g, ''))}
              aria-invalid={!!errors.phone}
            />
          </div>
          <p className="err" id={`${idPrefix}e-phone`}>
            {errors.phone}
          </p>
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}f-email`}>
            Email Address <span className="req" aria-hidden="true">*</span>
          </label>
          <input
            id={`${idPrefix}f-email`}
            name="email"
            type="email"
            autoComplete="email"
            maxLength={120}
            required
            aria-describedby={`${idPrefix}e-email`}
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!errors.email}
          />
          <p className="err" id={`${idPrefix}e-email`}>
            {errors.email}
          </p>
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}f-course`}>
            Select Your Interested Course <span className="req" aria-hidden="true">*</span>
          </label>
          <select id={`${idPrefix}f-course`} name="course" required aria-describedby={`${idPrefix}e-course`} value={course} onChange={(e) => setCourse(e.target.value)} aria-invalid={!!errors.course}>
            <option value="">Choose a course</option>
            {/* A course page can preselect a course that is not in the short demo list (e.g. Data Science): keep it selectable. */}
            {prefillCourse && !(enrollment ? COURSE_CATALOG.some(item => item.name === prefillCourse) : COURSE_OPTIONS.some(g => g.items.includes(prefillCourse))) && <option value={prefillCourse}>{prefillCourse}</option>}
            {enrollment ? COURSE_CATALOG.map((item) => <option key={item.slug} value={item.name}>{item.name}</option>) : COURSE_OPTIONS.map((g) => (
              <optgroup label={g.group} key={g.group}>
                {g.items.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <p className="err" id={`${idPrefix}e-course`}>
            {errors.course}
          </p>
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}f-edu`}>
            Current Education or Qualification <span className="opt">(optional)</span>
          </label>
          <select id={`${idPrefix}f-edu`} name="education" value={education} onChange={(e) => setEducation(e.target.value)}>
            <option value="">Select (optional)</option>
            {EDUCATION_OPTIONS.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </div>
        {!enrollment && <>
          <div className="field">
            <label htmlFor={`${idPrefix}f-demo-date`}>Preferred demo date</label>
            <input id={`${idPrefix}f-demo-date`} name="demo_date" type="date" required min={nextDemoDate()} value={demoDate}
              aria-invalid={!!errors.demo_date} aria-describedby={`${idPrefix}demo-help ${idPrefix}e-demo-date`}
              onChange={e => setDemoDate(e.target.value)} />
            <p className="err" id={`${idPrefix}e-demo-date`}>{errors.demo_date}</p>
          </div>
          <div className="field">
            <label htmlFor={`${idPrefix}f-demo-time`}>Preferred time (IST, optional)</label>
            <input id={`${idPrefix}f-demo-time`} name="demo_time" type="time" value={demoTime}
              aria-invalid={!!errors.demo_time} aria-describedby={`${idPrefix}demo-help ${idPrefix}e-demo-time`}
              onChange={e => setDemoTime(e.target.value)} />
            <p className="err" id={`${idPrefix}e-demo-time`}>{errors.demo_time}</p>
          </div>
          <p id={`${idPrefix}demo-help`}>Request tomorrow or choose a later date and a time that suits you. All times are in India Standard Time (IST). Our team will confirm availability.</p>
        </>}
        <label className="check">
          <input type="checkbox" name="whatsapp_consent" id={`${idPrefix}f-wa`} checked={waConsent} onChange={(e) => setWaConsent(e.target.checked)} />
          <span>
            {enrollment ? 'Send me enrollment updates on WhatsApp' : 'Send me session updates on WhatsApp'} <span className="opt">(optional)</span>
          </span>
        </label>
        <div className="hp" aria-hidden="true">
          <label htmlFor={`${idPrefix}f-company`}>Company</label>
          <input id={`${idPrefix}f-company`} name="company" type="text" tabIndex={-1} autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} />
        </div>

        <button type="submit" className="btn btn-yellow btn-block btn-lg lead-submit" id={`${idPrefix}submitBtn`} disabled={submitting} aria-busy={submitting}>
          <span className="btn-label">{submitting ? 'Submitting…' : enrollment ? 'Send enrollment enquiry' : 'Reserve My Free Seat'}</span>
          <FsIcon id="i-arrow" />
          {submitting && <span className="spinner" aria-hidden="true"></span>}
        </button>
        <p className={`form-status${status.type ? ' is-' + status.type : ''}`} role="alert" aria-live="assertive">
          {status.msg}
        </p>
        <p className="privacy">
          <span>
            <FsIcon id="i-lock" />{enrollment ? 'No payment collected' : 'No payment needed'}
          </span>
          <a href="/policies#privacy">Privacy Policy</a>
        </p>
      </form>
    </div>
  )
}
