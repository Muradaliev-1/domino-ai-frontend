import './styles.css'
import { installInput } from './drag'
import { initialModel, playLocal, reduce, type Model } from './model'
import { Connection, session, wsBase } from './net'
import type { ServerMsg } from './protocol'
import { View } from './view'
import { lang } from './i18n'
import { addResult, loadStats, matchResult, saveStats } from './stats'
import { cuesFor, type Cue } from './cues'
import { loadSettings, saveSettings, type Settings } from './settings'
import { playCue, played, unlockOnGesture } from './sound'
import { Account, apiBaseFrom, loadSecret } from './account'
import { AccountDialog, InviteToast, RoomFriends } from './accountView'
import { Live, liveUrl } from './live'
import { isNative } from './platform'
import { t } from './i18n'

document.documentElement.lang = lang()

let model: Model = initialModel()
// A-19 (aşağıda kurulur; update ilk çağrıldığında henüz olmayabilir)
let roomFriends: RoomFriends | null = null
let inviteToast: InviteToast | null = null
// son mesajların kısa kaydı (hata ayıklama ve testler için)
const trace: string[] = []
function note(s: string) {
  trace.push(`${Math.round(performance.now())} ${s}`)
  if (trace.length > 60) trace.shift()
}

const root = document.getElementById('app')!
const view = new View(root, {
  onPlay: (mv) => play(mv),
  onRematch: () => conn.send({ type: 'rematch' }),
  onJoin: (name, players, level) => conn.fresh(name, players === 2 ? 2 : { kind: 'auto', players: 4, level }),
  onLeave: () => {
    conn.leave()
    setInviteUrl(null)
    update(initialModel())
  },
  onCreate: (name, players, level, opts) => conn.fresh(name, { kind: 'create', players, level, ...opts }),
  onJoinCode: (name, code) => conn.fresh(name, { kind: 'code', code }),
  onSeat: (seat) => conn.send({ type: 'seat', seat }),
  onBot: (seat, on) => conn.send({ type: 'bot', seat, on }),
  onStart: () => conn.send({ type: 'start' }),
  onSettings: (s) => setSettings(s),
  onAccount: () => void accountDialog.open(),
  onDraw: () => {
    if (!model.mustDraw || model.drawBusy) return
    note('> draw')
    update({ ...model, drawBusy: true })
    conn.send({ type: 'draw' })
    cue('draw')
    buzz(12)
  },
})

/** Adres çubuğu = davet bağlantısı (?oda=KOD); masadan çıkınca silinir. */
function setInviteUrl(code: string | null) {
  try {
    const u = new URL(location.href)
    if (code) u.searchParams.set('oda', code)
    else u.searchParams.delete('oda')
    history.replaceState(null, '', u.toString())
  } catch { /* yok */ }
}

// Ü2 ayarlar: ses ve titreşim (bu cihaz)
let settings: Settings = loadSettings()
function setSettings(s: Settings) {
  settings = s
  saveSettings(s)
  view.setSettings(s)
  if (s.sound) cue('place')                      // açınca kısa örnek ses
  if (s.vibration) buzz(20)
}
function cue(c: Cue) {
  if (settings.sound) playCue(c)
}
function buzz(ms: number) {
  if (!settings.vibration) return
  try { navigator.vibrate?.(ms) } catch { /* yok */ }
}
unlockOnGesture()

// Ü2 istatistik: biten maç bu cihazda sayılır (aynı maç bir kez)
let stats = loadStats()
function receive(msg: ServerMsg) {
  if (msg.type === 'game_over') {
    const r = matchResult(model, msg)
    if (r) {
      const next = addResult(stats, r)
      if (next !== stats) {
        stats = next
        saveStats(stats)
        view.setStats(stats)
      }
    }
  }
  const prev = model
  const next = reduce(model, msg)
  const cs = cuesFor(prev, next, msg)
  for (const c of cs) cue(c)
  if (cs.includes('turn')) buzz(30)
  update(next)
}

function update(m: Model) {
  const prevScreen = model.screen
  model = m
  // A-19: masaya girince çağrılabilecek arkadaşlar; masadan/oyundan çıkınca liste boşalır
  if (m.screen === 'room' && prevScreen !== 'room') void roomFriends?.refresh()
  if (m.screen !== 'lobby') inviteToast?.hide()
  view.invalidate(m)
  // testler ve hata ayıklama için (oyun mantığı kullanmaz)
  // feed: testlerde sunucu mesajını yalnız istemci durumuna uygular (sunucuya bir şey gitmez)
  ;(window as unknown as { __domino: unknown }).__domino = { model: m, net: conn?.status, trace, view, feed: (msg: ServerMsg) => receive(msg), stats: () => stats, settings: () => settings, played }
}

const conn = new Connection(
  (msg: ServerMsg) => {
    note(`< ${msg.type}${'player' in msg ? ' p' + msg.player : ''}${'board' in msg ? ' b' + msg.board.length : ''}${msg.type === 'game_state' ? ' cur' + msg.current_player + (msg.is_your_turn ? ' MY' : '') : ''}`)
    if (msg.type === 'joined' && msg.private && msg.code) setInviteUrl(msg.code)
    if (msg.type === 'error' && msg.fatal) setInviteUrl(null)
    receive(msg)
  },
  (st) => {
    view.netState = st
    update(model)
  },
)

// ücretsiz sunucu boşta uyur: sayfa açılır açılmaz uyandır, masa kurulana kadar ısınmış olsun
try {
  const http = wsBase().replace(/^ws/, 'http').replace(/\/ws\/?$/, '')
  void fetch(`${http}/rooms`, { mode: 'no-cors', cache: 'no-store' }).catch(() => undefined)
} catch { /* yok */ }

function play(mv: Parameters<typeof playLocal>[1]) {
  if (!model.legal.length) return
  note(`> move ${mv.is_pass ? 'pass' : mv.tile.join('|') + (mv.to_left ? ' L' : ' R')}`)
  update(playLocal(model, mv))
  conn.send({ type: 'move', ...mv })
  cue(mv.is_pass ? 'pass' : 'place')
  if (!mv.is_pass) buzz(12)
}

installInput(view, play)

// pencere/ekran değişimi: tek gözlemci, animasyonsuz yeniden yerleşim
new ResizeObserver(() => view.resize()).observe(root)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) view.render(false) // öne gelince kesin son durum
})

// Ü3 profil ve arkadaşlar: sunucunun /api uçları; profil adı oyun adı boşsa onu doldurur
const account = new Account(apiBaseFrom(wsBase()))
// A-19: çevrimiçi durum ve masaya çağrı (ayrı canlı bağlantı, yalnız profil varsa)
inviteToast = new InviteToast(root)
const live = new Live(liveUrl(apiBaseFrom(wsBase())), loadSecret, {
  onOnline: (codes) => {
    accountDialog.setOnline(codes)
    roomFriends?.render()
  },
  onInvite: (inv) => {
    if (model.screen !== 'lobby') return          // masadaki/oyundaki kişi rahatsız edilmez
    inviteToast?.show(inv.from, () => {
      view.showDomino()
      conn.fresh(view.getName() || profileName || t('lobby.defaultName'), { kind: 'code', code: inv.table })
    })
  },
})
let profileName = ''
const accountDialog = new AccountDialog(root, account, () => session.name ?? '', (p) => {
  profileName = p.name
  if (!session.name) view.setName(p.name)
  live.start()
}, live)
roomFriends = new RoomFriends(view.roomFriendsSlot, account, live, () => session.token)
if (account.hasAccount()) {
  live.start()
  void account.me().then((p) => { if (p) { profileName = p.name; if (!view.getName()) view.setName(p.name) } }).catch(() => undefined)
}

// sayfa yenilendiyse (aynı sekme, jeton duruyor) aynı koltuğa dön
const savedName = session.name
if (savedName) view.setName(savedName)
const invited = new URLSearchParams(location.search).get('oda')
try { if (window.sessionStorage.getItem('domino.menu') === 'domino') view.showDomino() } catch { /* depolama yok */ }
if (invited) view.setInvite(invited.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))
view.setStats(stats)
view.setSettings(settings)
update(model)
if (savedName && session.token) conn.connect(savedName)

// PWA: servis çalışanı (yalnız üretim derlemesinde)
if (import.meta.env.PROD && !isNative() && 'serviceWorker' in navigator) {   // uygulamada dosyalar pakette, önbellek gerekmez
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => undefined))
}
