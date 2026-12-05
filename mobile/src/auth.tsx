import { useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { onSessionEnd, restore, signIn, signOut, type Registration, type User } from './api'
import { clearReminders } from './reminders'

interface Auth {
  user: User | null
  checking: boolean
  failed: boolean
  retry: () => void
  login: (username: string, password: string) => Promise<void>
  register: (input: Registration) => Promise<void>
  logout: () => Promise<void>
  updateUser: (user: User) => void
}

const Context = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queries = useQueryClient()
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(true)
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)

  useEffect(() => onSessionEnd(() => {
    setUser(null)
    setFailed(false)
    queries.clear()
    void clearReminders().catch(() => undefined)
  }), [queries])

  useEffect(() => {
    let active = true
    restore().then(account => { if (active) setUser(account) })
      .catch(() => { if (active) setFailed(true) })
      .finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [retry])

  const value: Auth = {
    user, checking, failed, updateUser: setUser,
    retry: () => { setChecking(true); setFailed(false); setRetry(count => count + 1) },
    login: async (username, password) => { setUser(await signIn('/auth/login/', { username, password })) },
    register: async input => { setUser(await signIn('/auth/register/', input)) },
    logout: signOut,
  }
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useAuth() {
  const auth = useContext(Context)
  if (!auth) throw new Error('AuthProvider is missing.')
  return auth
}
