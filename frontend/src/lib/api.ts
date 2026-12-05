import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'

const ACCESS_KEY = 'ch_access'
const REFRESH_KEY = 'ch_refresh'

export const tokenStore = {
  getAccess: () => localStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  set: (access: string, refresh: string) => {
    localStorage.setItem(ACCESS_KEY, access)
    localStorage.setItem(REFRESH_KEY, refresh)
  },
  clear: () => {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  },
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
})

api.interceptors.request.use((config) => {
  const access = tokenStore.getAccess()
  if (access) config.headers.Authorization = `Bearer ${access}`
  return config
})

let refreshPromise: Promise<string | null> | null = null

function withSessionLock<T>(action: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request('ch-student-session', action) : action()
}

export async function logoutSession() {
  await refreshPromise
  await withSessionLock(async () => {
    const refresh = tokenStore.getRefresh()
    tokenStore.clear()
    if (refresh) await axios.post(`${api.defaults.baseURL}/auth/logout/`, { refresh }, { timeout: 5000 })
  })
}

async function refreshAccessToken(): Promise<string | null> {
  const refresh = tokenStore.getRefresh()
  if (!refresh) return null
  try {
    const { data } = await axios.post(`${api.defaults.baseURL}/auth/refresh/`, { refresh }, { timeout: 5000 })
    if (tokenStore.getRefresh() !== refresh) return tokenStore.getAccess()
    tokenStore.set(data.access, data.refresh)
    return data.access as string
  } catch {
    if (tokenStore.getRefresh() === refresh) tokenStore.clear()
    return null
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined
    if (error.response?.status === 401 && original && !original._retried &&
        original.url !== '/auth/login/' && tokenStore.getRefresh()) {
      original._retried = true
      refreshPromise ??= withSessionLock(async () => {
        const current = tokenStore.getAccess()
        if (current && original.headers.Authorization !== `Bearer ${current}`) return current
        return refreshAccessToken()
      }).finally(() => {
        refreshPromise = null
      })
      const newAccess = await refreshPromise
      if (newAccess) {
        original.headers = original.headers ?? {}
        original.headers.Authorization = `Bearer ${newAccess}`
        return api(original)
      }
    }
    return Promise.reject(error)
  },
)
