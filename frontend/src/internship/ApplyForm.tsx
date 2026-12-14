import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { normalizePhone } from '../pages/free-session/RegisterForm';
import { WHATSAPP, INSTITUTE } from '../pages/free-session/data';
import { FsIcon } from '../pages/free-session/icons';
import { HEAD_OFFICE } from '../locations/registry';
import { PROGRAMS } from './data';

/** Matches the brief's "Apply for Internship" form: real lead capture, plus a WhatsApp handoff for the details the lead model doesn't store (college, message). */
export function ApplyForm({ selected, onSelect }: { selected: string; onSelect: (slug: string) => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [college, setCollege] = useState('');
  const [message, setMessage] = useState('');
  const [company, setCompany] = useState(''); // honeypot
  const [status, setStatus] = useState<{ msg: string; type: 'error' | '' }>({ msg: '', type: '' });
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const program = PROGRAMS.find((p) => p.slug === selected);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const normalized = normalizePhone(whatsapp);
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email.trim()) || !normalized || !selected) {
      setStatus({ msg: 'Please fill in your name, a valid email, a valid WhatsApp number and select a track.', type: 'error' });
      return;
    }
    if (company) {
      setStatus({ msg: 'Your request was not submitted. Please reload the page and try again.', type: 'error' });
      return;
    }
    setStatus({ msg: '', type: '' });
    setSubmitting(true);
    try {
      await api.post('/leads/', {
        name: name.trim().replace(/\s+/g, ' '),
        phone: '+91' + normalized,
        email: email.trim(),
        course: program?.name ?? selected,
        mode: 'expert',
        source_page: window.location.pathname,
      });
      setSent(true);
      const lines = [
        `Hello Coding Hubs, I just applied for the ${program?.name ?? 'internship'} track.`,
        `Name: ${name.trim()}`,
        `Email: ${email.trim()}`,
        college.trim() ? `College: ${college.trim()}` : null,
        message.trim() ? `About me: ${message.trim()}` : null,
      ].filter(Boolean).join('\n');
      window.open(`https://wa.me/${WHATSAPP.number}?text=${encodeURIComponent(lines)}`, '_blank', 'noopener,noreferrer');
    } catch {
      setStatus({ msg: 'Your application could not be sent. Please try again or message us on WhatsApp.', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <div className="ip-apply-card ip-apply-thanks" role="status">
        <span className="ip-apply-thanks-ico" aria-hidden="true"><FsIcon id="i-check" /></span>
        <h2>Application received</h2>
        <p>Thank you, {name.trim().split(' ')[0]}. Our team will contact you on WhatsApp or email about the {program?.name ?? 'internship'} track.</p>
      </div>
    );
  }

  return (
    <div className="ip-apply-card">
      <p className="ip-eyebrow">TAKE THE NEXT STEP</p>
      <h2 id="ip-apply-title">Apply for Internship</h2>
      <p className="ip-apply-sub">Fill in your details and our team will contact you on WhatsApp or email.</p>
      <form className="ip-apply-form" onSubmit={handleSubmit} noValidate>
        <input type="text" name="company" value={company} onChange={(e) => setCompany(e.target.value)} tabIndex={-1} autoComplete="off" className="ip-sr-only" aria-hidden="true" />
        <div className="ip-apply-row">
          <label className="ip-field"><span>Full Name *</span><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name" autoComplete="name" /></label>
          <label className="ip-field"><span>Email Address *</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email Address" autoComplete="email" /></label>
        </div>
        <div className="ip-apply-row">
          <label className="ip-field"><span>WhatsApp Number *</span><input required inputMode="numeric" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="WhatsApp Number" autoComplete="tel" /></label>
          <label className="ip-field"><span>College / University Name</span><input value={college} onChange={(e) => setCollege(e.target.value)} placeholder="College / University Name" autoComplete="organization" /></label>
        </div>
        <label className="ip-field"><span>Select Internship Track *</span>
          <select id="ip-program" required value={selected} onChange={(e) => onSelect(e.target.value)}>
            <option value="">Select Internship Track</option>
            {PROGRAMS.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </select>
        </label>
        <label className="ip-field"><span>Message</span><textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Tell us about yourself and why you want this internship" /></label>
        {status.msg && <p className="ip-apply-status" role="alert">{status.msg}</p>}
        <button type="submit" className="ip-apply-submit" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit Application'} <span aria-hidden="true">↗</span></button>
      </form>
      <p className="ip-apply-note">The team confirms batches, learning mode, fees or stipend, and completion requirements before enrollment. Call <a href={INSTITUTE.phoneHref}>{INSTITUTE.phone}</a> · {HEAD_OFFICE.line}</p>
    </div>
  );
}
