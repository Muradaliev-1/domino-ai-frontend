// Ü3 çevrimiçi durum ve masaya çağrı (A-19): hesabın sunucuya ayrı canlı bağlantısı (backend/presence.py, /api/live).
// Yalnız arkadaşların çevrimiçi olup olmadığı ve gelen çağrılar taşınır; oyun bağlantısından (net.ts) bağımsız.

export interface Invite { from: string; from_code: string; table: string }

export interface LiveHooks {
  /** çevrimiçi arkadaş kodları değişti */
  onOnline: (codes: Set<string>) => void
  /** bir arkadaş masasına çağırdı */
  onInvite: (inv: Invite) => void
}

/** http(s)://x → ws(s)://x/api/live */
export function liveUrl(apiBase: string): string {
  return apiBase.replace(/^http(s?):\/\//, 'ws$1://') + '/api/live'
}

type Sock = Pick<WebSocket, 'send' | 'close' | 'readyState'> & {
  onopen: ((e: Event) => void) | null
  onmessage: ((e: MessageEvent) => void) | null
  onclose: ((e: CloseEvent) => void) | null
}

export class Live {
  online = new Set<string>()
  private ws: Sock | null = null
  private attempt = 0
  private retry: ReturnType<typeof setTimeout> | undefined
  private ping: ReturnType<typeof setInterval> | undefined
  private stopped = true

  constructor(
    private url: string,
    private secret: () => string | null,
    private hooks: LiveHooks,
    private make: (url: string) => Sock = (u) => new WebSocket(u) as unknown as Sock,
  ) {}

  /** hesap varsa bağlan (zaten bağlıysa bir şey yapmaz) */
  start() {
    if (!this.secret()) return
    this.stopped = false
    if (this.ws) return
    this.open()
  }

  stop() {
    this.stopped = true
    clearTimeout(this.retry)
    clearInterval(this.ping)
    const ws = this.ws
    this.ws = null
    try { ws?.close() } catch { /* yok */ }
    this.setOnline(new Set())
  }

  /** arkadaş listesi sunucudan alındı (online alanıyla): yeni eklenen arkadaşın durumu da bilinsin */
  merge(friends: { friend_code: string; online?: boolean }[]) {
    const s = new Set(this.online)
    let changed = false
    for (const f of friends) {
      if (f.online === undefined || s.has(f.friend_code) === f.online) continue
      if (f.online) s.add(f.friend_code)
      else s.delete(f.friend_code)
      changed = true
    }
    if (changed) this.setOnline(s)
  }

  private setOnline(s: Set<string>) {
    this.online = s
    this.hooks.onOnline(s)
  }

  private open() {
    const secret = this.secret()
    if (!secret) { this.stopped = true; return }
    let ws: Sock
    try { ws = this.make(this.url) } catch { this.later(); return }
    this.ws = ws
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'auth', secret }))
      clearInterval(this.ping)
      // ücretsiz sunucu boştaki bağlantıyı kapatmasın
      this.ping = setInterval(() => { try { ws.send(JSON.stringify({ type: 'ping' })) } catch { /* yok */ } }, 25_000)
    }
    ws.onmessage = (e) => {
      let m: Record<string, unknown>
      try { m = JSON.parse(String(e.data)) } catch { return }
      if (m.type === 'hello') {
        this.attempt = 0
        this.setOnline(new Set(m.online as string[]))
      } else if (m.type === 'presence') {
        const s = new Set(this.online)
        if (m.online) s.add(m.code as string)
        else s.delete(m.code as string)
        this.setOnline(s)
      } else if (m.type === 'invite') {
        this.hooks.onInvite({ from: String(m.from), from_code: String(m.from_code), table: String(m.table) })
      } else if (m.type === 'error' && m.reason === 'auth_required') {
        this.stopped = true                       // hesap yok/silindi: yeniden deneme yok
      }
    }
    ws.onclose = () => {
      if (this.ws !== ws) return
      this.ws = null
      clearInterval(this.ping)
      this.setOnline(new Set())
      this.later()
    }
  }

  private later() {
    if (this.stopped) return
    const ms = Math.min(30_000, 2000 * 2 ** this.attempt++)
    clearTimeout(this.retry)
    this.retry = setTimeout(() => { if (!this.stopped && !this.ws) this.open() }, ms)
  }
}
