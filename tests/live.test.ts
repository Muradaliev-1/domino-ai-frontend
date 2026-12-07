import { afterEach, describe, expect, it, vi } from 'vitest'
import { Live, liveUrl, type Invite } from '../src/live'
import { Account } from '../src/account'

// A-19 çevrimiçi durum istemcisi: adres, kimlik mesajı, hello/presence/invite, düşünce yeniden bağlanma, anahtar
// geçersizse durma; Account.invite isteği

class FakeSock {
  sent: string[] = []
  readyState = 1 as const
  onopen: ((e: Event) => void) | null = null
  onmessage: ((e: MessageEvent) => void) | null = null
  onclose: ((e: CloseEvent) => void) | null = null
  closed = false
  send(s: string) { this.sent.push(s) }
  close() { this.closed = true }
  msg(m: unknown) { this.onmessage?.({ data: JSON.stringify(m) } as MessageEvent) }
}

function setup(secret: string | null = 'gizli') {
  const socks: FakeSock[] = []
  const online: Set<string>[] = []
  const invites: Invite[] = []
  const live = new Live('ws://x/api/live', () => secret, {
    onOnline: (s) => online.push(new Set(s)),
    onInvite: (i) => invites.push(i),
  }, (u) => { expect(u).toBe('ws://x/api/live'); const s = new FakeSock(); socks.push(s); return s })
  return { live, socks, online, invites }
}

afterEach(() => { vi.useRealTimers() })

describe('LV-1 canlı bağlantı', () => {
  it('adres', () => {
    expect(liveUrl('https://a.b')).toBe('wss://a.b/api/live')
    expect(liveUrl('http://127.0.0.1:8765')).toBe('ws://127.0.0.1:8765/api/live')
  })

  it('profil yoksa bağlanmaz', () => {
    const { live, socks } = setup(null)
    live.start()
    expect(socks.length).toBe(0)
  })

  it('kimlik, hello, presence, invite; ikinci start yeni bağlantı açmaz', () => {
    const { live, socks, online, invites } = setup()
    live.start()
    live.start()
    expect(socks.length).toBe(1)
    const s = socks[0]
    s.onopen?.({} as Event)
    expect(JSON.parse(s.sent[0])).toEqual({ type: 'auth', secret: 'gizli' })
    s.msg({ type: 'hello', online: ['AAAAAA'] })
    expect([...live.online]).toEqual(['AAAAAA'])
    s.msg({ type: 'presence', code: 'BBBBBB', online: true })
    expect([...live.online].sort()).toEqual(['AAAAAA', 'BBBBBB'])
    s.msg({ type: 'presence', code: 'AAAAAA', online: false })
    expect([...live.online]).toEqual(['BBBBBB'])
    expect(online.length).toBe(3)
    s.msg({ type: 'invite', from: 'Ali', from_code: 'AAAAAA', table: 'XYZ23' })
    expect(invites).toEqual([{ from: 'Ali', from_code: 'AAAAAA', table: 'XYZ23' }])
    // arkadaş listesinden gelen online alanı (yeni eklenen arkadaş); alan yoksa dokunmaz; değişmezse bildirmez
    live.merge([{ friend_code: 'CCCCCC', online: true }, { friend_code: 'BBBBBB', online: false }, { friend_code: 'DDDDDD' }])
    expect([...live.online]).toEqual(['CCCCCC'])
    const n = online.length
    live.merge([{ friend_code: 'CCCCCC', online: true }])
    expect(online.length).toBe(n)
    live.stop()
    expect(s.closed).toBe(true)
    expect(live.online.size).toBe(0)
  })

  it('düşünce boşalır ve bekleyip yeniden bağlanır; anahtar geçersizse durur', () => {
    vi.useFakeTimers()
    const { live, socks } = setup()
    live.start()
    socks[0].msg({ type: 'hello', online: ['AAAAAA'] })
    socks[0].onclose?.({} as CloseEvent)
    expect(live.online.size).toBe(0)
    expect(socks.length).toBe(1)
    vi.advanceTimersByTime(2100)
    expect(socks.length).toBe(2)
    socks[1].msg({ type: 'error', reason: 'auth_required' })
    socks[1].onclose?.({} as CloseEvent)
    vi.advanceTimersByTime(60_000)
    expect(socks.length).toBe(2)
  })

  it('Account.invite: Bearer ile /api/invite, kod ve masa jetonu', async () => {
    const d = new Map<string, string>([['domino.account', 'gizli']])
    const g = globalThis as unknown as { window?: unknown }
    g.window = { localStorage: { getItem: (k: string) => d.get(k) ?? null, setItem: () => undefined, removeItem: () => undefined } }
    let seen: { url: string; init: RequestInit } | null = null
    const f = (async (url: string, init: RequestInit) => { seen = { url, init }; return { ok: true, status: 200, json: async () => ({ sent: true }) } as Response }) as unknown as typeof fetch
    try {
      await new Account('http://x', f).invite('BBBBBB', 'masa-jetonu')
      expect(seen!.url).toBe('http://x/api/invite')
      expect(seen!.init.method).toBe('POST')
      expect((seen!.init.headers as Record<string, string>).Authorization).toBe('Bearer gizli')
      expect(JSON.parse(String(seen!.init.body))).toEqual({ code: 'BBBBBB', table_token: 'masa-jetonu' })
    } finally {
      delete g.window
    }
  })
})
