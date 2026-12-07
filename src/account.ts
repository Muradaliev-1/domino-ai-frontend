// Ü3 hesap ve arkadaşlar: sunucunun /api uçları (backend/accounts.py). Misafir hesabının gizli anahtarı bu cihazda
// (localStorage) saklanır; kaybolursa hesap da kaybolur (Apple/Google girişi gelince bağlanacak).

export interface Profile { name: string; friend_code: string; online?: boolean }

const KEY = 'domino.account'

/** WebSocket adresinden HTTP adresi: wss://x/ws → https://x */
export function apiBaseFrom(ws: string): string {
  return ws.replace(/^ws(s?):\/\//, 'http$1://').replace(/\/ws\/?$/, '').replace(/\/$/, '')
}

export class AccountError extends Error {
  /** sunucunun hata kodu (name_invalid, friend_not_found, friend_self, friends_full, auth_required) ya da 'offline' */
  constructor(public code: string) { super(code) }
}

export function loadSecret(): string | null {
  try { return window.localStorage.getItem(KEY) } catch { return null }
}

function saveSecret(s: string | null) {
  try {
    if (s) window.localStorage.setItem(KEY, s)
    else window.localStorage.removeItem(KEY)
  } catch { /* depolama yok */ }
}

export class Account {
  constructor(private base: string, private fetcher: typeof fetch = (...a) => fetch(...a)) {}

  private async call(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
    const headers: Record<string, string> = {}
    const secret = loadSecret()
    if (secret) headers.Authorization = `Bearer ${secret}`
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    let r: Response
    try {
      r = await this.fetcher(this.base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
    } catch {
      throw new AccountError('offline')
    }
    let j: Record<string, unknown> = {}
    try { j = await r.json() } catch { /* gövdesiz */ }
    if (!r.ok) {
      if (r.status === 401) saveSecret(null)      // anahtar artık geçersiz (hesap silinmiş): yeniden oluşturulabilsin
      throw new AccountError(typeof j.detail === 'string' ? j.detail : `http_${r.status}`)
    }
    return j
  }

  hasAccount(): boolean { return !!loadSecret() }

  async create(name: string): Promise<Profile> {
    const j = await this.call('POST', '/api/guest', { name })
    saveSecret(j.secret as string)
    return j.user as Profile
  }

  /** Kayıtlı hesap yoksa null. */
  async me(): Promise<Profile | null> {
    if (!loadSecret()) return null
    try {
      return (await this.call('GET', '/api/me')).user as Profile
    } catch (e) {
      if (e instanceof AccountError && e.code === 'auth_required') return null
      throw e
    }
  }

  async rename(name: string): Promise<Profile> {
    return (await this.call('PATCH', '/api/me', { name })).user as Profile
  }

  async friends(): Promise<Profile[]> {
    return (await this.call('GET', '/api/friends')).friends as Profile[]
  }

  async addFriend(code: string): Promise<Profile> {
    return (await this.call('POST', '/api/friends', { code })).friend as Profile
  }

  /** A-19: oturduğun özel masaya çevrimiçi arkadaşı çağır (tableToken: masadaki koltuğun jetonu) */
  async invite(code: string, tableToken: string): Promise<void> {
    await this.call('POST', '/api/invite', { code, table_token: tableToken })
  }

  async removeFriend(code: string): Promise<void> {
    await this.call('DELETE', `/api/friends/${encodeURIComponent(code)}`)
  }
}
