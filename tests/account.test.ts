import { afterEach, describe, expect, it } from 'vitest'
import { Account, AccountError, apiBaseFrom, loadSecret } from '../src/account'

// Ü3 hesap istemcisi: adres türetme, anahtarın saklanması, yetki başlığı, hata kodları

const g = globalThis as unknown as { window?: unknown }
afterEach(() => { delete g.window })

function store() {
  const d = new Map<string, string>()
  g.window = { localStorage: { getItem: (k: string) => d.get(k) ?? null, setItem: (k: string, v: string) => { d.set(k, v) }, removeItem: (k: string) => { d.delete(k) } } }
  return d
}

type Call = { url: string; method: string; auth?: string; body?: unknown }
function fake(responses: [number, unknown][]) {
  const calls: Call[] = []
  const f = (async (url: string, init: RequestInit) => {
    const h = (init.headers ?? {}) as Record<string, string>
    calls.push({ url, method: init.method ?? 'GET', auth: h.Authorization, body: init.body ? JSON.parse(String(init.body)) : undefined })
    const next = responses.shift()
    if (!next) throw new TypeError('ağ yok')
    const [status, body] = next
    return { ok: status < 400, status, json: async () => body } as Response
  }) as unknown as typeof fetch
  return { f, calls }
}

describe('AC-1 hesap istemcisi', () => {
  it('ws adresinden http adresi', () => {
    expect(apiBaseFrom('wss://domino-ai-backend.onrender.com/ws')).toBe('https://domino-ai-backend.onrender.com')
    expect(apiBaseFrom('ws://127.0.0.1:8765/ws/')).toBe('http://127.0.0.1:8765')
  })

  it('oluşturunca anahtar saklanır, sonraki istekler Bearer ile; 401 anahtarı siler', async () => {
    const d = store()
    const user = { name: 'Ali', friend_code: 'ABCDEF' }
    const { f, calls } = fake([[200, { secret: 'gizli', user }], [200, { user }], [200, { friend: { name: 'B', friend_code: 'BBBBBB' } }], [401, { detail: 'auth_required' }]])
    const a = new Account('http://x', f)
    expect(a.hasAccount()).toBe(false)
    expect(await a.me()).toBeNull()                   // hesap yokken sunucuya gitmez
    expect(calls).toHaveLength(0)
    expect(await a.create('Ali')).toEqual(user)
    expect(calls[0]).toEqual({ url: 'http://x/api/guest', method: 'POST', auth: undefined, body: { name: 'Ali' } })
    expect(d.get('domino.account')).toBe('gizli')
    expect(await a.me()).toEqual(user)
    expect(calls[1].auth).toBe('Bearer gizli')
    await a.addFriend('bbbbbb')
    expect(calls[2]).toMatchObject({ url: 'http://x/api/friends', method: 'POST', body: { code: 'bbbbbb' } })
    expect(await a.me()).toBeNull()                   // 401: hesap gitmiş
    expect(loadSecret()).toBeNull()
  })

  it('sunucu hata kodu ve ağ yokluğu AccountError olarak', async () => {
    store()
    const { f } = fake([[400, { detail: 'name_invalid' }], [404, { detail: 'friend_not_found' }]])
    const a = new Account('http://x', f)
    await expect(a.create('')).rejects.toMatchObject({ code: 'name_invalid' })
    await expect(a.addFriend('ZZZ')).rejects.toMatchObject({ code: 'friend_not_found' })
    const e = await a.friends().catch((x) => x)
    expect(e).toBeInstanceOf(AccountError)
    expect(e.code).toBe('offline')
  })
})
