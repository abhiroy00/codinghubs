import axios from 'axios'
import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../lib/api'

export function PasswordReset() {
  const { hash } = useLocation()
  const params = new URLSearchParams(hash.slice(1))
  const uid = params.get('uid')
  const token = params.get('token')
  const confirming = Boolean(uid && token)
  const [value, setValue] = useState('')
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      if (confirming) {
        await axios.post(`${api.defaults.baseURL}/auth/password-reset/confirm/`, { uid, token, password: value })
        window.history.replaceState(window.history.state, '', window.location.pathname)
      } else {
        await axios.post(`${api.defaults.baseURL}/auth/password-reset/`, { email: value })
      }
      setDone(true)
    } catch (failure) {
      const response = axios.isAxiosError(failure) ? failure.response : undefined
      const issues = response?.data?.password
      if (response?.status === 429) setError('Too many attempts. Please try again later.')
      else if (Array.isArray(issues)) setError(issues.join(' '))
      else if (confirming && response?.status === 400) setError('This link is invalid or expired. Request a new link.')
      else setError('Unable to complete the request. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="section" aria-labelledby="reset-heading">
      <div className="container-x" style={{ maxWidth: '28rem' }}>
        <h1 className="display-lg" id="reset-heading">{confirming ? 'Choose a new password' : 'Reset your password'}</h1>
        {done ? (
          <p role="status">{confirming ? 'Password changed. Sign in with your new password.' : 'If your email matches an eligible account, a reset link will be sent.'}</p>
        ) : (
          <form onSubmit={submit}>
            <div className="field">
              <label htmlFor="recovery-value">{confirming ? 'New password' : 'Email address'}</label>
              <input id="recovery-value" type={confirming ? 'password' : 'email'} required
                maxLength={confirming ? 128 : 254} autoComplete={confirming ? 'new-password' : 'email'}
                value={value} onChange={event => setValue(event.target.value)} />
            </div>
            {error && <p role="alert">{error}</p>}
            <button className="btn btn-ink" type="submit" disabled={pending}>
              {pending ? 'Please wait…' : confirming ? 'Change password' : 'Send reset link'}
            </button>
          </form>
        )}
        <p><Link to="/login">Back to sign in</Link></p>
        {confirming && !done && <p><a href="/password-reset">Request a new reset link</a></p>}
      </div>
    </section>
  )
}
