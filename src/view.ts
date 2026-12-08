// Ekran: tek `render(model)` her şeyi modelden çizer. Taşlar kimlikli ve kalıcı; animasyon önceki → yeni
// konum farkından üretilir. Arka plandaki sekmede ya da gecikmiş çizimde animasyonsuz, doğrudan son durum.

import { computeGeometry, handSlots, relSeat, seatAt, type Geometry, type Pt } from './geometry'
import { isNative, shareBase } from './platform'
import { crossLayout, ghostPlace, OVERFLOW, snakeLayout, type Place } from './layout'
import { freeForAll, isBotSeat, mustPass, myTeam, oppLabel, optionsFor, seatLabel, sideOf, togetherMoves, visibleHand, type Model } from './model'
import { isDouble, sideOfMove, teamOf, tileId, type MoveDict, type Tile } from './protocol'
import { placeTel } from './telefon'
import type { TableOpts } from './net'
import { makeTile, nearestRot, TileSprite, type T } from './tiles'
import { lang, LANGS, setLang, t, type Key } from './i18n'
import { RULES, type RuleGame } from './rules'
import { winRate, type Stats } from './stats'
import type { Settings } from './settings'

export interface Target {
  move: MoveDict
  t: T // ekrandaki hedef (masa ölçeğinde)
}

export interface ViewHooks {
  onPlay: (mv: MoveDict) => void
  onRematch: () => void
  onJoin: (name: string, players?: number, level?: string) => void
  onLeave: () => void
  /** özel masa (F-02): kur, koda katıl, koltuğa otur, boş koltuğu bota ver/aç, başlat */
  onCreate: (name: string, players: number, level?: string, opts?: TableOpts) => void
  onJoinCode: (name: string, code: string) => void
  onSeat: (seat: number) => void
  onBot: (seat: number, on: boolean) => void
  onStart: () => void
  /** Ü3 profil ve arkadaşlar penceresini aç */
  onAccount: () => void
  /** Ü2 ayar değişti (ses, titreşim) */
  onSettings: (s: Settings) => void
  /** bazardan bir taş çek (2 kişilik, oynanacak taş yokken) */
  onDraw: () => void
}

/** Yapay zekâ seviyeleri (A-12, yalnız 4 kişilik masa); sunucudaki game.LEVELS ile aynı anahtarlar */
export const LEVELS: { key: string; label: string; note: string }[] = ['kolay', 'orta', 'zor', 'usta'].map((k) => ({
  key: k, label: t(`level.${k}` as Key), note: t(`level.note.${k}` as Key),
}))

function loadLevel(): string {
  try {
    const v = window.localStorage.getItem('domino.level')
    if (v && LEVELS.some((l) => l.key === v)) return v
  } catch { /* depolama yok */ }
  return 'zor'
}

/** Davet bağlantısı: bu sayfa + ?oda=KOD (yerel denemede ?ws=... korunur); telefon uygulamasında web sitesi */
export function inviteLink(code: string): string {
  const u = new URL(shareBase(location.href, isNative()))
  u.searchParams.set('oda', code)
  u.hash = ''
  return u.toString()
}

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', parent?: HTMLElement, text?: string): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text !== undefined) el.textContent = text
  parent?.appendChild(el)
  return el
}

interface SeatEls {
  root: HTMLElement
  av: HTMLElement
  name: HTMLElement
  sub: HTMLElement
  backs: HTMLElement
  bubble: HTMLElement
}

export class View {
  root: HTMLElement
  g!: Geometry
  model!: Model
  private table: HTMLElement
  private layer: HTMLElement
  private endsLayer: HTMLElement
  private sprites = new Map<string, TileSprite>()
  private seats: Record<1 | 2 | 3, SeatEls>
  private hud: { a: HTMLElement; b: HTMLElement; barA: HTMLElement; barB: HTMLElement; meta: HTMLElement; lblA: HTMLElement; lblB: HTMLElement }
  private banner: HTMLElement
  private toast: HTMLElement
  private hint: HTMLElement
  private passBtn: HTMLButtonElement
  private together!: HTMLElement      // Telefon: çiftleri birlikte atma düğmeleri
  private togetherKey = ''
  private bazar!: HTMLElement
  private bazarCount!: HTMLElement
  private bazarPile!: HTMLElement
  /** son çekişte dokunulan kapalı taşın yeri: yeni el taşı oradan uçar */
  private drawFrom: { x: number; y: number; t: number } | null = null
  private overlay: HTMLElement
  private lobby: HTMLElement
  private waiting: HTMLElement
  private nameInput: HTMLInputElement
  private codeInput: HTMLInputElement
  private inviteNote: HTMLElement
  private joinBtn: HTMLButtonElement
  private lobbyErr: HTMLElement
  private lobbyNet!: HTMLElement   // lobide bağlantı durumu (sunucu uyurken masa kurma sessiz kalmasın)
  private goBtn: HTMLButtonElement | null = null
  private setupPlayers = 4
  private setupTeams = true      // 4 kişide takımlı / takımsız (F-08)
  private setupDraw = 2          // 3 kişide bazar çekişi: 1 tek-tek, 2 cüt-cüt
  private setupGame: '101' | 'telefon' = '101'   // F-07
  private setupKnock = true      // Telefon: 35 nokaut
  private setupDominant = 225    // Telefon: dominant eşiği
  private setupLevel = loadLevel()
  /** seviye iki yerde seçilir (ana kart, masa kur); seçilince ikisi de yenilenir */
  private levelSyncs: (() => void)[] = []
  private waitLevel!: HTMLElement
  private room: HTMLElement
  /** Ü3 (A-19): odada arkadaş çağırma listesinin yeri (main.ts doldurur) */
  roomFriendsSlot!: HTMLElement
  private roomEls!: { code: HTMLElement; seats: HTMLElement; status: HTMLElement; level: HTMLElement; start: HTMLButtonElement; share: HTMLButtonElement }
  private shownLobby: unknown = null
  private lastBubbleSeq = -1
  private lastNoticeSeq = 0
  private toastTimer: number | undefined
  private shownRoundOver: unknown = null
  private lastHandIds: string[] = []
  /** sürükleme/seçim sırasında masaya yazılmayan taş (drag.ts yönetir) */
  heldId: string | null = null
  selectedId: string | null = null
  hotTarget: number | null = null
  netState = 'idle'
  private invalidatedAt = 0
  private raf = 0
  private lastGeomKey = ''

  constructor(root: HTMLElement, private hooks: ViewHooks) {
    this.root = root
    root.innerHTML = ''
    this.table = h('div', 'table', root)
    // HUD
    const hud = h('div', 'hud', this.table)
    const pill = h('div', 'score', hud)
    const a = h('div', 'team a', pill)
    const lblA = h('span', 'lbl', a, t('hud.us'))
    const sa = h('span', 'pts', a, '0')
    const mid = h('div', 'mid', pill)
    const ba = h('div', 'bar a', mid)
    const barA = h('i', '', ba)
    const bb = h('div', 'bar b', mid)
    const barB = h('i', '', bb)
    const meta = h('span', 'meta', mid, '101')
    const b = h('div', 'team b', pill)
    const sb = h('span', 'pts', b, '0')
    const lblB = h('span', 'lbl', b, t('hud.bot'))
    this.hud = { a: sa, b: sb, barA, barB, meta, lblA, lblB }
    this.banner = h('div', 'banner', this.table)
    // koltuklar
    const mkSeat = (rel: 1 | 2 | 3): SeatEls => {
      const root = h('div', `seat rel${rel}`, this.table)
      root.dataset.rel = String(rel)
      const av = h('div', 'av', root)
      h('span', 'lbl', av)
      const info = h('div', 'info', root)
      const name = h('div', 'nm', info)
      const sub = h('div', 'sub', info)
      const backs = h('div', 'backs', root)
      const bubble = h('div', 'bubble', av, t('pass.bubble'))
      const dots = h('div', 'dots', av)
      h('i', '', dots); h('i', '', dots); h('i', '', dots)
      return { root, av, name, sub, backs, bubble }
    }
    this.seats = { 1: mkSeat(1), 2: mkSeat(2), 3: mkSeat(3) }
    this.endsLayer = h('div', 'ends', this.table)
    this.layer = h('div', 'layer', this.table)
    this.hint = h('div', 'hint', this.table)
    this.passBtn = h('button', 'passbtn', this.table, t('pass.btn'))
    this.passBtn.type = 'button'
    this.passBtn.addEventListener('click', () => {
      const pass = this.model.legal.find((m) => m.is_pass)
      if (pass) this.hooks.onPlay(pass)
    })
    this.together = h('div', 'together', this.table)
    // bazar (2 kişilik): oynanacak taş yoksa önüne gelir, her dokunuş bir taş çeker
    this.bazar = h('div', 'bazar', this.table)
    const bh = h('div', 'bhead', this.bazar)
    h('span', 'btitle', bh, t('bazar.title'))
    this.bazarCount = h('span', 'bcount', bh)
    this.bazarPile = h('div', 'pile', this.bazar)
    this.bazarPile.addEventListener('click', (e) => {
      const bk = (e.target as HTMLElement).closest('.bk') as HTMLElement | null
      if (!bk || !this.model.mustDraw || this.model.drawBusy) return
      const r = bk.getBoundingClientRect(), o = this.root.getBoundingClientRect()
      this.drawFrom = { x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top, t: performance.now() }
      bk.classList.add('taken')
      this.hooks.onDraw()
    })
    this.toast = h('div', 'toast', this.table)
    // tur sonu
    this.overlay = h('div', 'overlay', root)
    // lobi
    this.lobby = h('div', 'screen lobby', root)
    this.lobbyNet = h('div', 'lobbynet', this.lobby)
    this.buildHome()
    const card = h('form', 'card', this.lobby)
    // Ü1: domino menüsünden ana menüye
    const toHome = h('button', 'linkbtn tohome', card, t('menu.back'))
    toHome.type = 'button'
    toHome.addEventListener('click', () => this.showHome())
    h('div', 'logo', card).innerHTML = '<span class="lt"></span><span class="lt"></span>'
    h('h1', '', card, 'Domino')
    h('p', 'muted', card, t('app.subtitle'))
    // Ü2: kurallar ekranı (101 ve Telefon sekmeleri)
    const rulesBtn = h('button', 'linkbtn rulesbtn', card, t('rules.btn'))
    rulesBtn.type = 'button'
    rulesBtn.addEventListener('click', () => this.openRules())
    // Ü2: bu cihazdaki maç istatistiği
    this.statsBox = h('div', 'stats', card)
    this.nameInput = h('input', 'name', card)
    this.nameInput.placeholder = t('lobby.name')
    this.nameInput.maxLength = 20
    this.nameInput.setAttribute('autocomplete', 'nickname')
    this.nameInput.enterKeyHint = 'go'
    // A-12: otomatik 4 kişilik oda da seviyeyle; aynı seviyeyi seçenler eşleşir
    h('div', 'glabel', card, t('level.label'))
    const qlv = h('div', 'chips qlevel', card)
    const qChips = LEVELS.map((l) => {
      const c = h('button', 'chip level', qlv, l.label)
      c.type = 'button'
      c.dataset.level = l.key
      c.addEventListener('click', () => this.pickLevel(l.key))
      return c
    })
    const qNote = h('p', 'tiny lvnote', card)
    this.levelSyncs.push(() => {
      for (const c of qChips) c.classList.toggle('on', c.dataset.level === this.setupLevel)
      qNote.textContent = LEVELS.find((l) => l.key === this.setupLevel)?.note ?? ''
    })
    const go = h('button', 'primary', card, t('lobby.play4'))
    go.type = 'submit'
    // 2 kişilik (R-20..R-28): sen ve yapay zekâ, bazarlı; bekleme yok
    const duo = h('button', 'secondary duo', card, t('lobby.duo'))
    duo.type = 'button'
    duo.addEventListener('click', () => this.hooks.onJoin(this.nameInput.value.trim() || 'Oyuncu', 2))
    // arkadaşlarla (F-02): masa kur ya da davet koduyla katıl
    h('div', 'sep', card, t('lobby.friends'))
    const openSetup = h('button', 'secondary create-open', card, t('lobby.create'))
    openSetup.type = 'button'
    openSetup.addEventListener('click', () => this.lobby.classList.add('setup-open'))
    this.inviteNote = h('p', 'invite', card)
    const jr = h('div', 'joinrow', card)
    this.codeInput = h('input', 'code', jr)
    this.codeInput.placeholder = t('lobby.code')
    this.codeInput.maxLength = 5
    this.codeInput.autocapitalize = 'characters'
    this.codeInput.setAttribute('autocomplete', 'off')
    this.codeInput.addEventListener('input', () => { this.codeInput.value = this.codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })
    this.joinBtn = h('button', 'secondary join', jr, t('lobby.join'))
    this.joinBtn.type = 'button'
    const joinCode = () => {
      const c = this.codeInput.value.trim()
      if (c.length < 5) { this.lobbyErr.textContent = t('lobby.codeLen'); this.codeInput.focus(); return }
      this.hooks.onJoinCode(this.nameInput.value.trim() || t('lobby.defaultName'), c)
    }
    this.joinBtn.addEventListener('click', joinCode)
    // davetle gelende Enter masaya katılır (otomatik eşleşmeye değil)
    for (const el of [this.codeInput, this.nameInput]) {
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (el === this.codeInput || this.lobby.classList.contains('invited'))) {
          e.preventDefault()
          joinCode()
        }
      })
    }
    this.lobbyErr = h('p', 'err', card)
    h('p', 'tiny', card, t('lobby.help'))
    card.addEventListener('submit', (e) => {
      e.preventDefault()
      const n = this.nameInput.value.trim() || t('lobby.defaultName')
      this.hooks.onJoin(n, 4, this.setupLevel)
    })
    this.buildSetup()
    this.buildRules()
    // bekleme
    this.waiting = h('div', 'screen waiting', root)
    const wc = h('div', 'card', this.waiting)
    h('div', 'spinner', wc)
    h('h2', '', wc, t('wait.title'))
    h('p', 'muted', wc, t('wait.text'))
    this.waitLevel = h('p', 'tiny wlevel', wc)
    const leave = h('button', 'secondary', wc, t('wait.cancel'))
    leave.type = 'button'
    leave.addEventListener('click', () => this.hooks.onLeave())
    // özel masa (F-02)
    this.room = h('div', 'screen room', root)
    this.buildRoom()
  }

  private pickLevel(key: string) {
    this.setupLevel = key
    try { window.localStorage.setItem('domino.level', key) } catch { /* depolama yok */ }
    for (const f of this.levelSyncs) f()
  }

  /** Ü1 ana menü: oyun kartları (Domino açık, diğerleri yakında) ve dil seçimi. */
  private buildHome() {
    const card = h('div', 'card home', this.lobby)
    h('h1', '', card, t('home.title'))
    // Ü3: profil ve arkadaşlar (uygulama geneli)
    const acct = h('button', 'linkbtn acctbtn', card, t('acct.btn'))
    acct.type = 'button'
    acct.addEventListener('click', () => this.hooks.onAccount())
    const grid = h('div', 'games', card)
    const dom = h('button', 'game open', grid)
    dom.type = 'button'
    dom.dataset.game = 'domino'
    h('div', 'logo', dom).innerHTML = '<span class="lt"></span><span class="lt"></span>'
    h('div', 'gname', dom, t('home.domino'))
    h('div', 'gnote', dom, t('home.dominoNote'))
    dom.addEventListener('click', () => this.showDomino())
    for (const k of ['home.nard', 'home.chess', 'home.loto'] as const) {
      const g = h('button', 'game soon', grid)
      g.type = 'button'
      g.disabled = true
      h('div', 'gname', g, t(k))
      h('div', 'gnote', g, t('home.soon'))
    }
    h('div', 'glabel', card, t('home.lang'))
    const langs = h('div', 'chips langs', card)
    for (const l of LANGS) {
      const c = h('button', `chip${l.key === lang() ? ' on' : ''}`, langs, l.label)
      c.type = 'button'
      c.dataset.lang = l.key
      c.addEventListener('click', () => {
        if (l.key === lang()) return
        setLang(l.key, true)
        window.location.reload()   // metinler kurulurken yazılır; oturum jetonu sekmede kalır
      })
    }
    // Ü2 ayarlar: ses ve titreşim (bu cihaz)
    h('div', 'glabel', card, t('settings.title'))
    const sets = h('div', 'chips settings', card)
    for (const k of ['sound', 'vibration'] as const) {
      const c = h('button', 'chip toggle', sets, t(k === 'sound' ? 'settings.sound' : 'settings.vibration'))
      c.type = 'button'
      c.dataset.set = k
      c.addEventListener('click', () => {
        const cur = this.settings
        if (cur) this.hooks.onSettings({ ...cur, [k]: !cur[k] })
      })
      this.settingChips.push(c)
    }
  }

  /** Ü2 ayarlar: düğmeler açık/kapalı durumu gösterir. */
  private settings: Settings | null = null
  private settingChips: HTMLButtonElement[] = []
  setSettings(s: Settings) {
    this.settings = s
    for (const c of this.settingChips) {
      const on = !!s[c.dataset.set as keyof Settings]
      c.classList.toggle('on', on)
      c.setAttribute('aria-pressed', String(on))
    }
  }

  /** Ü2 istatistik: oyun türüne göre biten ve kazanılan maç (bu cihaz). */
  private statsBox!: HTMLElement
  setStats(s: Stats) {
    const box = this.statsBox
    box.replaceChildren()
    const rows = (['101', 'telefon'] as const).filter((g) => s.games[g].played > 0)
    h('div', 'stitle', box, t('stats.title'))
    if (!rows.length) {
      h('div', 'snone', box, t('stats.none'))
      return
    }
    for (const g of rows) {
      const x = s.games[g]
      const row = h('div', 'srow', box)
      row.dataset.game = g
      h('span', 'sgame', row, g === '101' ? '101' : t('setup.telefon'))
      h('span', 'sval', row, t('stats.line', { p: x.played, w: x.won, r: winRate(x) ?? 0 }))
    }
  }

  /** Ü2 kurallar ekranı: oyun türü sekmeleri, bölüm başlıkları ve maddeler (src/rules.ts, seçili dilde). */
  private rules!: HTMLElement
  private rulesGame: RuleGame = '101'
  private buildRules() {
    this.rules = h('div', 'rules', this.lobby)
    this.rules.setAttribute('role', 'dialog')
    this.rules.setAttribute('aria-modal', 'true')
    const card = h('div', 'card rulescard', this.rules)
    const top = h('div', 'rulestop', card)
    h('h2', '', top, t('rules.title'))
    const close = h('button', 'rulesclose', top, '✕')
    close.type = 'button'
    close.setAttribute('aria-label', t('rules.close'))
    close.addEventListener('click', () => this.closeRules())
    const tabs = h('div', 'chips rulestabs', card)
    const body = h('div', 'rulesbody', card)
    const book = RULES[lang()]
    const games: { key: RuleGame; label: string }[] = [{ key: '101', label: '101' }, { key: 'telefon', label: t('setup.telefon') }]
    const chips = games.map((g) => {
      const c = h('button', 'chip', tabs, g.label)
      c.type = 'button'
      c.dataset.game = g.key
      c.addEventListener('click', () => show(g.key))
      return c
    })
    const show = (g: RuleGame) => {
      this.rulesGame = g
      for (const c of chips) c.classList.toggle('on', c.dataset.game === g)
      body.replaceChildren()
      for (const sec of book[g]) {
        const s = h('section', 'rulesec', body)
        h('h3', '', s, sec.h)
        const ul = h('ul', '', s)
        for (const it of sec.items) h('li', '', ul, it)
      }
      body.scrollTop = 0
    }
    show(this.rulesGame)
    this.rules.addEventListener('click', (e) => { if (e.target === this.rules) this.closeRules() })
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.rules.classList.contains('show')) this.closeRules() })
  }

  openRules() {
    this.rules.classList.add('show')
  }

  closeRules() {
    this.rules.classList.remove('show')
  }

  /** Ana menü ↔ domino menüsü (ikisi de lobi ekranında; seçim sekmede hatırlanır, yenilemede kaybolmaz). */
  showHome() {
    this.lobby.classList.remove('domino', 'setup-open')
    try { window.sessionStorage.removeItem('domino.menu') } catch { /* depolama yok */ }
  }

  showDomino() {
    this.lobby.classList.add('domino')
    try { window.sessionStorage.setItem('domino.menu', 'domino') } catch { /* depolama yok */ }
  }

  /** Masa kurma ayarları (F-06'nın yeri): yalnız motorda olan modlar açık (101, 2 ya da 4 kişi, takımlı). */
  private buildSetup() {
    const card = h('div', 'card setup', this.lobby)
    h('h2', '', card, t('lobby.create'))
    const group = (label: string) => {
      h('div', 'glabel', card, label)
      return h('div', 'chips', card)
    }
    const chip = (parent: HTMLElement, text: string, on: boolean, disabled = false) => {
      const b = h('button', `chip${on ? ' on' : ''}`, parent, text)
      b.type = 'button'
      b.disabled = disabled
      return b
    }
    const game = group(t('setup.game'))
    const g101 = chip(game, '101', true)
    const gTel = chip(game, t('setup.telefon'), false)
    g101.addEventListener('click', () => { this.setupGame = '101'; sync() })
    gTel.addEventListener('click', () => { this.setupGame = 'telefon'; sync() })
    const cnt = group(t('setup.players'))
    const c4 = chip(cnt, t('setup.p4'), true)
    const c3 = chip(cnt, t('setup.p3'), false)
    const c2 = chip(cnt, t('setup.p2'), false)
    c4.dataset.players = '4'
    c3.dataset.players = '3'
    c2.dataset.players = '2'
    const teams = group(t('setup.team'))
    const tTeam = chip(teams, t('setup.teamOn'), true)
    const tSolo = chip(teams, t('setup.solo'), false)
    tTeam.addEventListener('click', () => { this.setupTeams = true; sync() })
    tSolo.addEventListener('click', () => { this.setupTeams = false; sync() })
    // 3 kişide bazar çekişi masa ayarı (F-08)
    const dr = group(t('setup.draw'))
    const d1 = chip(dr, t('setup.draw1'), false)
    const d2 = chip(dr, t('setup.draw2'), true)
    d1.addEventListener('click', () => { this.setupDraw = 1; sync() })
    d2.addEventListener('click', () => { this.setupDraw = 2; sync() })
    // Telefon ayarları (F-07): 35 nokaut, dominant eşiği; yalnız Telefon seçiliyken görünür
    const ko = group(t('setup.knockout'))
    const koOn = chip(ko, t('setup.on'), true)
    const koOff = chip(ko, t('setup.off'), false)
    koOn.addEventListener('click', () => { this.setupKnock = true; sync() })
    koOff.addEventListener('click', () => { this.setupKnock = false; sync() })
    const dm = group(t('setup.dominant'))
    const dmChips = [205, 225, 235, 265].map((v) => {
      const c = chip(dm, String(v), v === this.setupDominant)
      c.addEventListener('click', () => { this.setupDominant = v; sync() })
      return c
    })
    const telOnly = [ko, ko.previousElementSibling as HTMLElement, dm, dm.previousElementSibling as HTMLElement]
    // A-12: 2 kişide yapay zekâ tek (eğitilmiş ağ ve arama 4 kişilik oyunla eğitildi/ölçüldü)
    const lv = group(t('level.label'))
    const lvChips = LEVELS.map((l) => {
      const c = chip(lv, l.label, l.key === this.setupLevel)
      c.classList.add('level')
      c.dataset.level = l.key
      c.addEventListener('click', () => this.pickLevel(l.key))
      return c
    })
    const lvNote = h('p', 'tiny lvnote', card)
    const note = h('p', 'tiny', card)
    const sync = () => {
      const n = this.setupPlayers
      const tel = this.setupGame === 'telefon'
      // seviye (A-12) yalnız 4 kişilik takımlı 101 masasında: ajanlar o oyunla eğitildi/ölçüldü
      const leveled = n === 4 && this.setupTeams && !tel
      // bazar çekişi ayarı: 101'de 3 kişide, Telefon'da 2 ve 3 kişide (4 kişide bazar yok)
      const drawable = tel ? n !== 4 : n === 3
      g101.classList.toggle('on', !tel)
      gTel.classList.toggle('on', tel)
      for (const e of telOnly) e.style.display = tel ? '' : 'none'
      koOn.classList.toggle('on', this.setupKnock)
      koOff.classList.toggle('on', !this.setupKnock)
      dmChips.forEach((c) => c.classList.toggle('on', Number(c.textContent) === this.setupDominant))
      c4.classList.toggle('on', n === 4)
      c3.classList.toggle('on', n === 3)
      c2.classList.toggle('on', n === 2)
      tTeam.classList.toggle('on', n === 4 && this.setupTeams)
      tSolo.classList.toggle('on', n === 3 || (n === 4 && !this.setupTeams))
      tTeam.disabled = n !== 4
      tSolo.disabled = n !== 4
      d1.classList.toggle('on', drawable && this.setupDraw === 1)
      d2.classList.toggle('on', drawable && this.setupDraw === 2)
      d1.disabled = !drawable
      d2.disabled = !drawable
      for (const c of lvChips) {
        c.classList.toggle('on', leveled && c.dataset.level === this.setupLevel)
        c.disabled = !leveled
      }
      lvNote.textContent = leveled
        ? LEVELS.find((l) => l.key === this.setupLevel)?.note ?? ''
        : tel ? t('setup.lvTel') : n === 2 ? t('setup.lv2') : t('setup.lvSolo')
      note.textContent = tel ? t('setup.noteTel')
        : n === 2 ? t('setup.note2') : n === 3 ? t('setup.note3') : this.setupTeams ? t('setup.note4') : t('setup.noteSolo')
    }
    for (const c of [c4, c3, c2]) c.addEventListener('click', () => { this.setupPlayers = Number(c.dataset.players); sync() })
    this.levelSyncs.push(sync)
    for (const f of this.levelSyncs) f()
    const go = h('button', 'primary create', card, t('setup.go'))
    go.type = 'button'
    this.goBtn = go
    go.addEventListener('click', () => {
      const n = this.setupPlayers
      const tel = this.setupGame === 'telefon'
      const leveled = n === 4 && this.setupTeams && !tel
      const drawable = tel ? n !== 4 : n === 3
      this.hooks.onCreate(this.nameInput.value.trim() || t('lobby.defaultName'), n, leveled ? this.setupLevel : undefined,
        { teams: n === 4 ? this.setupTeams : undefined, draw: drawable ? this.setupDraw : undefined,
          ...(tel ? { game: 'telefon' as const, knockout: this.setupKnock, dominant: this.setupDominant } : {}) })
    })
    const back = h('button', 'secondary', card, t('setup.back'))
    back.type = 'button'
    back.addEventListener('click', () => this.lobby.classList.remove('setup-open'))
  }

  private buildRoom() {
    const card = h('div', 'card', this.room)
    h('div', 'glabel', card, t('lobby.code'))
    const code = h('div', 'roomcode', card)
    const share = h('button', 'secondary share', card, t('room.share'))
    share.type = 'button'
    share.addEventListener('click', () => void this.share())
    this.roomFriendsSlot = h('div', 'roomfriends', card)
    const seats = h('div', 'seatgrid', card)
    const status = h('p', 'tiny', card)
    const level = h('p', 'tiny rlevel', card)
    const start = h('button', 'primary start', card, t('room.start'))
    start.type = 'button'
    start.addEventListener('click', () => { start.disabled = true; this.hooks.onStart() })
    const leave = h('button', 'secondary leave', card, t('room.leave'))
    leave.type = 'button'
    leave.addEventListener('click', () => this.hooks.onLeave())
    this.roomEls = { code, seats, status, level, start, share }
  }

  private async share() {
    const lb = this.model?.lobby
    if (!lb) return
    const url = inviteLink(lb.code)
    const text = t('room.shareText', { code: lb.code })
    const btn = this.roomEls.share
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: 'Domino', text, url })
        return
      }
      await navigator.clipboard.writeText(url)
      btn.textContent = t('room.copied')
    } catch {
      btn.textContent = url // pano yoksa bağlantı görünsün
    }
    window.setTimeout(() => { btn.textContent = t('room.share') }, 2500)
  }

  private renderRoom() {
    const m = this.model
    const lb = m.lobby
    if (m.screen !== 'room' || !lb || this.shownLobby === lb) return
    this.shownLobby = lb
    this.roomEls.code.textContent = lb.code
    const grid = this.roomEls.seats
    grid.innerHTML = ''
    grid.dataset.n = String(lb.num_players)
    const me = lb.your_seat ?? 0
    for (const s of lb.seats) {
      const rel = relSeat(s.seat, me, lb.num_players)
      const solo = lb.num_players === 3 || (lb.num_players === 4 && lb.teams === false)
      const side = solo ? (s.seat === me ? 'a' : 'b') : teamOf(s.seat) === 0 ? 'a' : 'b'
      const el = h('div', `rseat rel${rel} team-${side}`, grid)
      el.dataset.seat = String(s.seat)
      const mine = s.seat === lb.your_seat
      const free = !s.name && !s.bot
      el.classList.toggle('mine', mine)
      el.classList.toggle('free', free)
      el.classList.toggle('bot', s.bot)
      h('div', 'nm', el, s.name ?? (s.bot ? t('who.ai') : t('seat.empty')))
      const team = lb.num_players === 4 && !solo ? t('seat.team', { x: teamOf(s.seat) === 0 ? 'A' : 'B' }) : `P${s.seat + 1}`
      const tags = [team, mine ? t('seat.you') : '', s.host ? t('seat.host') : '', s.away ? t('seat.away') : '', free ? t('seat.tap') : '']
      h('div', 'sub', el, tags.filter(Boolean).join(' · '))
      if (free) el.addEventListener('click', () => this.hooks.onSeat(s.seat))
      if (lb.is_host && !s.name) {
        const tg = h('button', 'tog', el, s.bot ? t('seat.open') : t('seat.bot'))
        tg.type = 'button'
        tg.addEventListener('click', (e) => { e.stopPropagation(); this.hooks.onBot(s.seat, !s.bot) })
      }
    }
    const empty = lb.seats.filter((s) => !s.name).length
    const lvl = LEVELS.find((l) => l.key === lb.level)
    const soloTable = lb.num_players === 3 || (lb.num_players === 4 && lb.teams === false)
    // takımsız masada (F-08) ve Telefon'da (F-07) seviye yok: masanın kuralları gösterilir
    const drawTxt = t(lb.draw === 1 ? 'setup.draw1' : 'setup.draw2')
    this.roomEls.level.textContent = lb.game === 'telefon'
      ? [t('setup.telefon'), soloTable ? t('setup.solo') : '', lb.num_players < 4 ? drawTxt : '',
        `${t('setup.knockout')}: ${lb.knockout === false ? t('setup.off') : t('setup.on')}`, `${t('setup.dominant')} ${lb.dominant ?? 225}`]
        .filter(Boolean).join(' · ')
      : lvl ? t('level.show', { x: lvl.label })
      : soloTable ? [t('setup.solo'), lb.num_players === 3 ? drawTxt : ''].filter(Boolean).join(' · ')
      : ''
    this.roomEls.start.style.display = lb.is_host ? '' : 'none'
    this.roomEls.start.disabled = false
    this.roomEls.status.textContent = lb.is_host
      ? empty ? t(empty === 1 ? 'room.wait1' : 'room.waitN') : t('room.full')
      : t('room.hostWait')
  }

  setName(n: string) {
    this.nameInput.value = n
  }

  getName(): string {
    return this.nameInput.value.trim()
  }

  /** Davet bağlantısıyla gelindi (?oda=KOD): kod yazılı, Enter masaya katılır. */
  setInvite(code: string | null) {
    this.lobby.classList.toggle('invited', !!code)
    if (code) this.showDomino()
    if (code) {
      this.codeInput.value = code
      this.inviteNote.textContent = t('lobby.invite', { code })
    } else {
      this.inviteNote.textContent = ''
    }
  }

  /** Çizim isteği (bir kare içinde birleştirilir). */
  invalidate(model: Model) {
    this.model = model
    if (!this.pending) this.invalidatedAt = performance.now()
    if (document.hidden) {
      // arka plan: rAF çalışmaz; son durum hemen, animasyonsuz yazılır
      this.cancelScheduled()
      this.render(false)
      return
    }
    if (this.pending) return
    // Tarayıcı bazen sayfayı "görünür" bildirirken rAF'ı durdurur (gizli panel, küçültülmüş/örtülü pencere).
    // Bu yüzden rAF ile birlikte bir zamanlayıcı da kurulur; hangisi önce gelirse çizer. Zamanlayıcıyla
    // gelen çizim animasyonsuzdur (kimse izlemiyor), ekran yine de her zaman son durumu gösterir.
    this.pending = true
    const run = (viaRaf: boolean) => {
      if (!this.pending) return
      this.cancelScheduled()
      this.render(viaRaf && performance.now() - this.invalidatedAt < 250)
    }
    this.raf = requestAnimationFrame(() => run(true))
    this.fallback = window.setTimeout(() => run(false), 120)
  }
  private fallback: number | undefined
  private pending = false
  /** Çizilmeyi bekleyen bir durum var mı (testler ve hata ayıklama için). */
  get renderPending() {
    return this.pending
  }
  private cancelScheduled() {
    this.pending = false
    cancelAnimationFrame(this.raf)
    clearTimeout(this.fallback)
    this.raf = 0
  }

  /** Pencere boyutu değişti: geometri baştan, animasyonsuz. */
  resize() {
    if (this.model) this.render(false)
  }

  private geometry(): boolean {
    const r = this.root.getBoundingClientRect()
    const cs = getComputedStyle(document.documentElement)
    const st = parseFloat(cs.getPropertyValue('--sat')) || 0
    const sb = parseFloat(cs.getPropertyValue('--sab')) || 0
    const key = `${Math.round(r.width)}x${Math.round(r.height)}:${st}:${sb}`
    if (key === this.lastGeomKey) return false
    this.lastGeomKey = key
    this.g = computeGeometry(r.width, r.height, st, sb)
    this.layer.style.setProperty('--u', `${this.g.u}px`)
    this.table.style.setProperty('--uh', `${this.g.uHand}px`)
    this.endsLayer.style.setProperty('--u', `${this.g.u}px`)
    this.table.classList.toggle('portrait', this.g.portrait)
    return true
  }

  // ── konum hesapları ──────────────────────────────────────

  boardT(p: Place): T {
    const g = this.g
    // dikey eksende dizilim 90° döner: sol uç yukarı, sağ uç aşağı
    if (g.vertical) return { x: g.origin.x - p.y * g.u, y: g.origin.y + p.x * g.u, rot: p.rot + 90, s: 1, o: 1 }
    return { x: g.origin.x + p.x * g.u, y: g.origin.y + p.y * g.u, rot: p.rot, s: 1, o: 1 }
  }

  handT(slot: Pt, lifted: boolean): T {
    return { x: slot.x, y: slot.y - (lifted ? Math.round(this.g.uHand * 0.22) : 0), rot: 90, s: this.g.uHand / this.g.u, o: 1 }
  }

  seatPt(player: number): Pt {
    const rel = relSeat(player, this.model.me, this.model.players)
    if (rel === 0) return { x: this.g.vw / 2, y: this.g.handY }
    return this.g.seats[rel]
  }

  /** Elimdeki taşın oynanabileceği hedefler (ekran konumu). */
  /** Telefon çatallı dizilim: ana sıra + kollar (u biriminde). Y: kolların dikey sınırı. */
  telPlaces(line: Tile[], spin: number, up: Tile[], down: Tile[]) {
    const g = this.g
    const Y = Math.max(2.5, (g.vertical ? g.board.w : g.board.h) / (2 * g.u) - OVERFLOW)
    return crossLayout(line, this.model.anchor, spin, up, down, g.X, Y)
  }

  targetsFor(tile: Tile): Target[] {
    const m = this.model
    const [lv, rv] = m.ends
    if (m.game === 'telefon') {
      return optionsFor(m, tile).map((mv) => {
        const side = m.board.length ? sideOfMove(mv) : 'R'
        const r = placeTel({ line: m.board, up: m.arms.up, down: m.arms.down, spin: m.spinner }, tile, side)
        const st = r.state
        const c = this.telPlaces(st.line, st.spin, st.up, st.down)
        const p = (r.arm === 'line' ? c.line : r.arm === 'up' ? c.up : c.down)[r.index]
        const o = (r.arm === 'line' ? st.line : r.arm === 'up' ? st.up : st.down)[r.index]
        const t = this.boardT(p)
        if (o[0] !== Math.min(o[0], o[1])) t.rot += 180
        return { move: mv, t }
      })
    }
    return optionsFor(m, tile).map((mv) => {
      const p = ghostPlace(m.board, m.anchor, this.g.X, tile, mv.to_left, lv, rv)
      // ghostPlace'in yönlendirdiği taş (a, b); öğe (küçük, büyük) kurulduğu için ters ise +180
      const o: Tile = m.board.length === 0 ? tile : mv.to_left ? (tile[1] === lv ? tile : [tile[1], tile[0]]) : (tile[0] === rv ? tile : [tile[1], tile[0]])
      const t = this.boardT(p)
      if (o[0] !== Math.min(o[0], o[1])) t.rot += 180
      return { move: mv, t }
    })
  }

  handTile(id: string): Tile | undefined {
    return visibleHand(this.model).find((t) => tileId(t) === id)
  }

  sprite(id: string): TileSprite | undefined {
    return this.sprites.get(id)
  }

  /** Bu kimlikteki taşın el yuvasındaki konumu. */
  handHome(id: string): T | null {
    const hand = visibleHand(this.model)
    const i = hand.findIndex((t) => tileId(t) === id)
    if (i < 0) return null
    const slots = handSlots(this.g, hand.length)
    const playable = optionsFor(this.model, hand[i]).length > 0
    return this.handT(slots[i], playable || this.selectedId === id)
  }

  // ── çizim ────────────────────────────────────────────────

  render(animate: boolean) {
    const m = this.model
    if (!m) return
    if (this.geometry()) animate = false
    this.root.dataset.screen = m.screen
    this.root.dataset.net = this.netState
    const g = this.g
    const want = new Map<string, { tile: Tile; t: T; z: number; cls: string; from?: T; delay?: number; dur?: number }>()

    // masa (Telefon: çatallı dizilim, kollar ana sıranın ardından)
    const tel = m.game === 'telefon'
    const cross = tel ? this.telPlaces(m.board, m.spinner, m.arms.up, m.arms.down) : null
    const places = cross ? [...cross.line, ...cross.up, ...cross.down] : snakeLayout(m.board, m.anchor, g.X)
    const boardTiles = tel ? [...m.board, ...m.arms.up, ...m.arms.down] : m.board
    let fit = 1
    if (places.length) {
      // nadiren (dengesiz uzun kol) alana sığmazsa yalnız o zaman küçült
      let minX = 0, maxX = 0, minY = 0, maxY = 0
      for (const p of places) {
        const v = Math.abs(Math.round(p.rot / 90)) % 2 === 1
        const hx = v ? 0.5 : 1, hy = v ? 1 : 0.5
        minX = Math.min(minX, p.x - hx); maxX = Math.max(maxX, p.x + hx)
        minY = Math.min(minY, p.y - hy); maxY = Math.max(maxY, p.y + hy)
      }
      let needW = 2 * Math.max(maxX, -minX) * g.u, needH = 2 * Math.max(maxY, -minY) * g.u
      if (g.vertical) [needW, needH] = [needH, needW]
      fit = Math.min(1, g.board.w / needW, g.board.h / needH)
    }
    const last = m.last
    boardTiles.forEach((t, i) => {
      const id = tileId(t)
      const p = places[i]
      const bt = this.boardT(p)
      const tt: T = fit < 1 ? { x: g.origin.x + (bt.x - g.origin.x) * fit, y: g.origin.y + (bt.y - g.origin.y) * fit, rot: bt.rot, s: fit, o: 1 } : bt
      const isLast = !!last && last.kind === 'tile' && last.tile === id
      let from: T | undefined
      if (isLast && !this.sprites.has(id) && last.player !== m.me) {
        const sp = this.seatPt(last.player)
        from = { x: sp.x, y: sp.y, rot: tt.rot + (relSeat(last.player, m.me, m.players) === 2 ? 0 : 90), s: 0.55 * tt.s, o: 0 }
      }
      want.set(id, { tile: t, t: tt, z: 10 + i, cls: isLast ? 'last' : '', from, dur: from ? 520 : 380 })
    })

    // el
    const hand = visibleHand(m)
    const slots = handSlots(g, hand.length)
    const myTurn = m.legal.length > 0 && !m.roundOver
    const df = this.drawFrom && performance.now() - this.drawFrom.t < 2500 ? this.drawFrom : null
    hand.forEach((t, i) => {
      const id = tileId(t)
      const playable = myTurn && optionsFor(m, t).length > 0
      const sel = this.selectedId === id
      const cls = ['hand', playable ? 'playable' : myTurn ? 'dim' : '', sel ? 'selected' : ''].join(' ')
      const ht = this.handT(slots[i], playable || sel)
      // bazardan yeni çekilen taş: dokunulan kapalı taşın yerinden ele uçar
      const from: T | undefined = df && !this.sprites.has(id) && this.lastHandIds.length > 0
        ? { x: df.x, y: df.y, rot: 90, s: ht.s * 0.7, o: 0.4 } : undefined
      if (from) this.drawFrom = null
      want.set(id, { tile: t, t: ht, z: 200 + i, cls, from, dur: from ? 460 : 260 })
    })

    // tur sonu: diğer ellerin açılması
    if (m.roundOver) {
      m.roundOver.hands.forEach((tiles, p) => {
        if (p === m.me) return
        const sp = this.seatPt(p)
        const rel = relSeat(p, m.me, m.players)
        const uR = g.portrait ? 13 : 16
        const s = uR / g.u
        const n = tiles.length
        const gap = 3
        const total = n * uR + (n - 1) * gap
        let x0 = sp.x - total / 2 + uR / 2
        x0 = Math.max(8 + uR / 2, Math.min(g.vw - 8 - total + uR / 2, x0))
        const y = sp.y + (rel === 2 ? 46 : 52) + uR
        tiles.forEach((t, k) => {
          const id = tileId(t)
          if (want.has(id)) return
          want.set(id, {
            tile: t, t: { x: x0 + k * (uR + gap), y, rot: 90, s, o: 1 }, z: 300 + k, cls: 'revealed',
            from: { x: sp.x, y: sp.y, rot: 90, s: s * 0.5, o: 0 }, delay: 120 + 70 * k + 120 * rel, dur: 420,
          })
        })
      })
    }

    // senkronize et
    for (const [id, sp] of this.sprites) {
      if (!want.has(id)) {
        sp.stop()
        sp.el.remove()
        this.sprites.delete(id)
      }
    }
    for (const [id, w] of want) {
      let sp = this.sprites.get(id)
      const fresh = !sp
      const lo = Math.min(w.tile[0], w.tile[1])
      if (!sp) {
        const el = makeTile(lo, Math.max(w.tile[0], w.tile[1]), id)
        this.layer.appendChild(el)
        sp = new TileSprite(el, w.from ?? w.t, () => this.g.u)
        this.sprites.set(id, sp)
      }
      sp.el.className = `tile ${w.cls}`.trim()
      sp.el.style.zIndex = String(id === this.heldId ? 1000 : w.z)
      if (id === this.heldId) continue // sürüklenen taşın yerini drag.ts belirler
      const cur = sp.current()
      // öğe hep (küçük, büyük) sırayla kurulur; yönlü taş ters ise 180° döner (yüz değişmez, uçuşta zıplamaz)
      const rot = w.t.rot + (w.tile[0] !== lo ? 180 : 0)
      const tgt: T = { ...w.t, rot: nearestRot(rot, cur.rot, isDouble(w.tile)) }
      if (!animate) sp.set(tgt)
      else if (fresh && w.from) sp.moveTo(tgt, w.dur ?? 400, 'cubic-bezier(.2,.75,.25,1)', w.from, w.delay ?? 0)
      else if (fresh) sp.set(tgt)
      else sp.moveTo(tgt, w.dur ?? 320)
    }

    this.renderHud()
    this.renderSeats(animate)
    this.renderEnds()
    this.renderHint()
    this.renderBazar()
    this.renderOverlay()
    this.renderNotice()
    this.renderRoom()
    const wl = LEVELS.find((l) => l.key === m.level)
    this.waitLevel.textContent = wl ? t('level.show', { x: wl.label }) : ''
    // lobide bağlanırken (ücretsiz sunucu uykudan uyanırken bir dakikayı bulabilir) durum görünür, tekrar basılmaz
    const busy = m.screen === 'lobby' && (this.netState === 'connecting' || this.netState === 'reconnecting')
    this.lobbyNet.textContent = busy ? t('net.waking') : ''
    this.lobbyNet.classList.toggle('show', busy)
    this.lobby.classList.toggle('busy', busy)
    if (this.goBtn) {
      this.goBtn.disabled = busy
      this.goBtn.textContent = busy ? t('net.connecting') : t('setup.go')
    }
    if (m.screen === 'lobby') {
      this.lobbyErr.textContent = m.joinError ?? ''
      if (m.joinError) this.lobby.classList.remove('setup-open')
    }
    this.lastHandIds = hand.map(tileId)
  }

  private renderHud() {
    const m = this.model
    const sc = m.match?.score ?? [0, 0]
    const target = m.match?.target ?? 101
    // solda benim takımım (özel masada B takımında da oturabilirim, F-02)
    const mine = myTeam(m)
    const us = sc[mine] ?? 0
    let them = sc[1 - mine] ?? 0
    let themLbl = oppLabel(m) === t('who.ai') ? t('hud.bot') : oppLabel(m)
    if (freeForAll(m)) {
      // takımsız (F-08): sağda en yüksek puanlı rakip
      const rivals = Array.from({ length: m.players }, (_, p) => p).filter((p) => p !== m.me)
      const top = rivals.reduce((a, b) => ((sc[b] ?? 0) > (sc[a] ?? 0) ? b : a))
      them = sc[top] ?? 0
      themLbl = seatLabel(m, top)
    }
    this.hud.a.textContent = String(us)
    this.hud.b.textContent = String(them)
    this.hud.barA.style.width = `${Math.min(100, (us / target) * 100)}%`
    this.hud.barB.style.width = `${Math.min(100, (them / target) * 100)}%`
    this.hud.lblB.textContent = themLbl
    // bazar 2 ve 3 kişide var (4 kişide hiç kalmaz)
    this.hud.meta.textContent = t('hud.meta', { t: target, n: m.match?.round_no ?? 1 }) + (m.players !== 4 ? ' · ' + t('hud.bazar', { n: m.boneyard }) : '')
    this.hud.lblA.textContent = m.players === 4 && m.teams ? t('hud.us') : t('hud.you')
    const st = this.netState
    this.banner.textContent = st === 'reconnecting' || st === 'connecting' ? t('net.connecting') : st === 'closed' && m.screen !== 'lobby' ? t('net.closed') : ''
    this.banner.classList.toggle('show', !!this.banner.textContent && m.screen !== 'lobby')
  }

  private renderSeats(animate: boolean) {
    const m = this.model
    const g = this.g
    for (const rel of [1, 2, 3] as const) {
      const s = this.seats[rel]
      const at = seatAt(rel, m.me, m.players)
      s.root.style.display = at === null ? 'none' : ''           // 2 kişide yalnız karşı, 3 kişide yan koltuklar
      if (at === null) continue
      const p = at
      const pt = g.seats[rel]
      s.root.style.transform = `translate(${pt.x}px, ${pt.y}px)`
      const isBot = isBotSeat(m, p)
      s.av.firstElementChild!.textContent = `P${p + 1}`
      // renk: benim takımım hep A rengi
      s.root.classList.toggle('team-a', sideOf(m, p) === myTeam(m))
      s.root.classList.toggle('team-b', sideOf(m, p) !== myTeam(m))
      const nm = seatLabel(m, p)
      s.name.textContent = nm
      const n = m.handSizes[p] ?? 0
      s.sub.textContent = m.roundOver ? '' : t('seat.tiles', { n })
      const turn = !m.roundOver && m.current === p && m.screen === 'game'
      s.root.classList.toggle('turn', turn)
      s.root.classList.toggle('thinking', turn && isBot)
      s.root.classList.toggle('away', !isBot && m.away.includes(p))
      // arka yüzler
      const want = m.roundOver ? 0 : n
      while (s.backs.children.length > want) s.backs.lastElementChild!.remove()
      while (s.backs.children.length < want) h('i', '', s.backs)
      // pas balonu
      if (m.last && m.last.kind === 'pass' && m.last.player === p && m.last.seq !== this.lastBubbleSeq) {
        this.lastBubbleSeq = m.last.seq
        s.bubble.classList.remove('pop')
        if (animate) {
          void s.bubble.offsetWidth
          s.bubble.classList.add('pop')
        }
      }
    }
    // kendi pas balonum: hint üzerinden
  }

  private renderEnds() {
    const m = this.model
    this.endsLayer.innerHTML = ''
    const id = this.heldId ?? this.selectedId
    if (!id || m.roundOver) return
    const t = this.handTile(id)
    if (!t) return
    this.targetsFor(t).forEach((tg, i) => {
      const el = h('div', `ghost${this.hotTarget === i ? ' hot' : ''}`, this.endsLayer)
      el.dataset.i = String(i)
      el.dataset.side = sideOfMove(tg.move)
      const u = this.g.u
      el.style.transform = `translate(${tg.t.x - u}px, ${tg.t.y - u / 2}px) rotate(${tg.t.rot}deg)`
    })
  }

  private renderBazar() {
    const m = this.model
    const show = m.screen === 'game' && m.mustDraw && !m.roundOver
    this.bazar.classList.toggle('show', show)
    this.bazar.classList.toggle('busy', m.drawBusy)
    if (!show) return
    this.bazarCount.textContent = `Bazar ${m.boneyard}`
    const pile = this.bazarPile
    // dokunulan taş cevap gelince kalkar; kalan kapalı taş sayısı = bazar
    if (!m.drawBusy) pile.querySelectorAll('.bk.taken').forEach((e) => e.remove())
    const live = () => pile.querySelectorAll('.bk:not(.taken)').length
    while (live() > m.boneyard) pile.querySelector('.bk:not(.taken)')!.remove()
    while (live() < m.boneyard) {
      const b = h('button', 'bk', pile)
      b.type = 'button'
      b.setAttribute('aria-label', t('bazar.aria'))
    }
  }

  /** Telefon birlikte atma: her seçenek bir düğme ("4|4 + 1|1 birlikte · +10"); yalnız puan yazdıranlar gelir. */
  private renderTogether(opts: { mv: MoveDict; points: number }[]) {
    const key = opts.map((o) => JSON.stringify(o.mv.parts) + o.points).join(';')
    this.together.classList.toggle('show', opts.length > 0)
    if (key === this.togetherKey) return
    this.togetherKey = key
    this.together.replaceChildren()
    for (const o of opts) {
      const tiles = (o.mv.parts ?? []).map((p) => `${p.tile[0]}|${p.tile[1]}`).join(' + ')
      const b = h('button', 'tgbtn', this.together, t('together.btn', { x: tiles, n: o.points }))
      b.type = 'button'
      b.addEventListener('click', () => this.hooks.onPlay(o.mv))
    }
  }

  private renderHint() {
    const m = this.model
    const myTurn = m.legal.length > 0 && !m.roundOver
    const pass = myTurn && mustPass(m)
    this.passBtn.classList.toggle('show', pass)
    this.renderTogether(myTurn && !m.pending ? togetherMoves(m) : [])
    let text = ''
    if (m.screen === 'game' && !m.roundOver) {
      if (m.mustDraw) text = ''
      else if (pass) text = t('hint.noTile')
      else if (myTurn) text = m.board.length === 0 ? t('hint.open') : t('hint.turn')
      else if (m.current >= 0) {
        text = isBotSeat(m, m.current) ? t('hint.aiThinking') : t('hint.plays', { x: seatLabel(m, m.current) })
      }
      if (m.last && m.last.player === m.me && m.last.kind === 'pass' && !myTurn) text = t('hint.passed', { x: text })
    }
    this.hint.textContent = text
    this.hint.classList.toggle('mine', myTurn)
    this.table.classList.toggle('myturn', myTurn)
  }

  private renderOverlay() {
    const m = this.model
    const ro = m.roundOver
    if (!ro) {
      this.overlay.classList.remove('show')
      this.shownRoundOver = null
      return
    }
    if (this.shownRoundOver === ro) return
    this.shownRoundOver = ro
    const mine = myTeam(m)
    const won = ro.round_winner_team === mine
    const opp = oppLabel(m)
    const solo = freeForAll(m)
    // takımsızda (F-08) kaybedince kazananın adı; takımlıda rakip tarafın adı
    const nameOf = (side: number | null) => (solo && side !== null ? seatLabel(m, side)
      : opp === t('who.ai') ? t('over.oppAI') : opp === t('who.rival') ? t('over.oppRivals') : opp)
    const title = ro.match_winner !== null
      ? (ro.match_winner === mine ? t('over.matchWon') : t('over.matchLost', { x: nameOf(ro.match_winner) }))
      : ro.round_winner_team === null ? t('over.draw') : won ? t('over.roundWon') : t('over.roundLost', { x: nameOf(ro.round_winner_team) })
    // ayrıntı satırları arayüz dilinde (Ü1); eski sunucu alanları göndermezse sunucunun metni
    const [s1, s2] = ro.winner.split('\n')
    const rn = ro.round_no ?? ro.match.round_no
    const telOver = ro.game === 'telefon'
    const l1 = ro.points === undefined ? s1
      : ro.round_winner_team === null ? t('over.l1tie', { n: rn, p: ro.pot_add ?? 0 })
      : telOver ? t('over.l1tel', { n: rn, p: ro.points, q: (ro.round_points ?? [])[ro.round_winner_team] ?? 0 })
      : t('over.l1', { n: rn, p: ro.points }) + (ro.waiting13 ? t('over.wait13', { p: ro.waiting13 }) : '')
    // Telefon: genel skor (maç başına 1, dominantta 2) ve ek tur
    const l2 = ro.points === undefined ? s2
      : telOver ? t('over.series', { s: (ro.series ?? []).join('-') }) + (ro.extra_round && ro.match_winner === null ? t('over.extra') : '')
      : ro.match_winner !== null ? '' : t('over.target', { t: ro.match.target })
    const sc = ro.match.score
    const tgt = ro.match.target
    this.overlay.innerHTML = ''
    const card = h('div', `card result ${ro.round_winner_team === null ? 'tie' : won ? 'win' : 'lose'}`, this.overlay)
    h('div', 'badge', card, ro.reason === 'knockout' ? t('over.knock') : ro.reason === 'out' ? t('over.out') : t('over.closed'))
    h('h2', '', card, title)
    h('p', 'muted', card, l1 ?? '')
    const bars = h('div', 'bars', card)
    // satırlar: önce benim tarafım; takımsızda oyuncu başına (oyun sırasıyla)
    const rows: [number, string][] = solo
      ? Array.from({ length: m.players }, (_, i) => (m.me + i) % m.players).map((p) => [p, p === m.me ? t('hud.you') : seatLabel(m, p)])
      : [[mine, m.players === 2 ? t('hud.you') : t('hud.us')], [1 - mine, opp]]
    for (const [team, lbl] of rows) {
      const row = h('div', `row t${team === mine ? 0 : 1}`, bars)
      h('span', 'lbl', row, lbl)
      const bar = h('div', 'bar', row)
      const fill = h('i', '', bar)
      fill.style.setProperty('--w', `${Math.min(100, ((sc[team] ?? 0) / tgt) * 100)}%`)
      h('span', 'pts', row, String(sc[team] ?? 0))
    }
    h('p', 'tiny', card, l2 ?? '')
    const btn = h('button', 'primary', card, ro.match_winner !== null ? t('over.newMatch') : t('over.next'))
    btn.type = 'button'
    btn.addEventListener('click', () => {
      btn.disabled = true
      btn.textContent = t('over.waiting')
      this.hooks.onRematch()
    })
    // bitmiş masaya bakmak için panel geçici olarak kenara çekilir
    const look = h('button', 'secondary look', card, t('over.look'))
    look.type = 'button'
    const back = h('button', 'peekbtn', this.overlay, t('over.show'))
    back.type = 'button'
    look.addEventListener('click', () => this.overlay.classList.add('peek'))
    back.addEventListener('click', () => this.overlay.classList.remove('peek'))
    this.overlay.classList.remove('show', 'peek')
    void this.overlay.offsetWidth
    this.overlay.classList.add('show')
  }

  private renderNotice() {
    const m = this.model
    if (m.noticeSeq === this.lastNoticeSeq || !m.notice) return
    this.lastNoticeSeq = m.noticeSeq
    this.toast.textContent = m.notice
    this.toast.classList.add('show')
    clearTimeout(this.toastTimer)
    this.toastTimer = window.setTimeout(() => this.toast.classList.remove('show'), 2600)
  }

  get handIds() {
    return this.lastHandIds
  }
}
