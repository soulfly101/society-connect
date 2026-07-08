const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

interface UserData {
  id: number
  name: string
  email: string
  is_admin: boolean
}

export function getUser(): UserData | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem('user_data')
    return raw ? (JSON.parse(raw) as UserData) : null
  } catch {
    return null
  }
}

export function setUserData(profile: UserData): void {
  localStorage.setItem('user_data', JSON.stringify(profile))
}

export function isLoggedIn(): boolean {
  return getUser() !== null
}

const defaultHeaders = (): HeadersInit => ({ 'Content-Type': 'application/json' })

export const api = {
  get: (path: string) =>
    fetch(`${BASE}${path}`, { credentials: 'include', headers: defaultHeaders() }),

  post: (path: string, body: unknown) =>
    fetch(`${BASE}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: defaultHeaders(),
      body: JSON.stringify(body),
    }),

  put: (path: string, body: unknown) =>
    fetch(`${BASE}${path}`, {
      method: 'PUT',
      credentials: 'include',
      headers: defaultHeaders(),
      body: JSON.stringify(body),
    }),

  delete: (path: string) =>
    fetch(`${BASE}${path}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: defaultHeaders(),
    }),
}

export async function signOut(): Promise<void> {
  try {
    await fetch(`${BASE}/auth/logout`, { method: 'POST', credentials: 'include' })
  } catch { /* ignore */ }
  localStorage.removeItem('user_data')
}
