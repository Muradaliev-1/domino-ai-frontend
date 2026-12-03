// Uygulama durumu: sunucu mesajlarından saf indirgeme (reduce). Ekran yalnız bu modelden çizilir (render.ts).

import { inferAnchor } from './layout'
import type { GameOverMsg, GameStateMsg, LobbyMsg, MatchPublic, MoveDict, ServerMsg, Tile } from './protocol'
import { errText, t } from './i18n'
import { defaultBots, partsOf, teamOf, tileId } from './protocol'
import { endsSum, placeTel, type TelState } from './telefon'

/** room: özel masa lobisi (F-02), koltuklar ve davet kodu */
export type Screen = 'lobby' | 'waiting' | 'room' | 'game'

export interface LastAction {
  player: number
  kind: 'tile' | 'pass'
  tile?: string // tileId
  seq: number
}

export interface Model {
  screen: Screen
  me: number
  names: Record<number, string> // koltuk → insan adı
  board: Tile[]
  anchor: number
  hand: Tile[] // sunucunun son gönderdiği el (tahtadakiler render'da düşülür)
  handSizes: number[]
  current: number
  legal: MoveDict[]
  ends: [number, number]
  match: MatchPublic | null
  roundOver: GameOverMsg | null
  last: LastAction | null
  seq: number
  thinking: number | null
  notice: string | null
  noticeSeq: number
  /** bağlantısı kopmuş, beklenen insan koltukları */
  away: number[]
  /** şu an botun oynadığı koltuklar (sunucudan; F-02 özel masada değişir) */
  bots: number[]
  /** özel masa lobisi (F-02) */
  lobby: LobbyMsg | null
  /** özel masa mı (davet kodlu) */
  privateRoom: boolean
  /** otomatik 4 kişilik odanın yapay zekâ seviyesi (A-12; sunucunun joined mesajından) */
  level: string | null
  /** lobide gösterilecek hata (ör. kod bulunamadı) */
  joinError: string | null
  /** iyimser hamle: sunucu onaylayana kadar önceki durum (hata gelirse geri dönülür) */
  pending: { move: MoveDict; snapshot: Model } | null
  roomId: string | null
  /** oyuncu sayısı: 4 (2 insan + 2 bot), 3 (takımsız, bazarlı) ya da 2 (sen + bot, bazarlı) */
  players: number
  /** takımlı mı (F-08): 4 kişilik 2'ye 2'de true; 3 kişi ve takımsız 4 kişide her koltuk kendi tarafı */
  teams: boolean
  /** oyun türü (F-07) */
  game: '101' | 'telefon'
  /** Telefon: çatalın yukarı/aşağı kolları ve ana sıradaki yeri (-1 yok) */
  arms: { up: Tile[]; down: Tile[] }
  spinner: number
  /** bazardaki taş sayısı (yalnız 2 kişilik) */
  boneyard: number
  /** bildirimde art arda çekişleri toplamak için: kim, kaç taş, hangi hamleden sonra */
  drawRun?: { player: number; n: number; seq: number }
  /** bazardan elle çekmem gerekiyor (2 kişilik); çekiş isteği gönderildi, cevap bekleniyor */
  mustDraw: boolean
  drawBusy: boolean
}

export function initialModel(): Model {
  return {
    screen: 'lobby', me: 0, names: {}, board: [], anchor: 0, hand: [], handSizes: [7, 7, 7, 7], current: -1,
    legal: [], ends: [-1, -1], match: null, roundOver: null, last: null, seq: 0, thinking: null,
    notice: null, noticeSeq: 0, away: [], pending: null, roomId: null,
    players: 4, teams: true, game: '101', arms: { up: [], down: [] }, spinner: -1, boneyard: 0, bots: defaultBots(4), lobby: null, privateRoom: false, level: null, joinError: null,
    mustDraw: false, drawBusy: false,
  }
}

const sameTile = (a: Tile, b: Tile) => tileId(a) === tileId(b)

function withBoard(m: Model, board: Tile[]): Model {
  // Telefon: çatal varsa dizilimin merkezi çatal
  if (m.game === 'telefon' && m.spinner >= 0) return { ...m, board, anchor: m.spinner }
  if (board.length <= 1) return { ...m, board, anchor: 0 }
  const a = inferAnchor(m.board, m.anchor, board)
  return { ...m, board, anchor: a ?? Math.floor(board.length / 2) }
}

/** Koltuk → ad: yeni sunucu seat_names gönderir; eskisi slot düzeninde (slot 1 = koltuk 2) */
function seatNames(byseat: Record<string, string> | undefined, byslot: Record<string, string> | undefined) {
  const names: Record<number, string> = {}
  if (byseat && Object.keys(byseat).length) for (const [s, n] of Object.entries(byseat)) names[Number(s)] = n
  else for (const [slot, n] of Object.entries(byslot ?? {})) names[Number(slot) === 1 ? 2 : 0] = n
  return names
}

export const isBotSeat = (m: Model, p: number) => m.bots.includes(p)
/** Takımsız masa mı (F-08): 3 kişi ya da 4 kişi herkes kendine */
export const freeForAll = (m: Model) => m.players === 3 || (m.players === 4 && !m.teams)
/** Oyuncunun tarafı: takımlıda takım (0/1), takımsızda (ve 2 kişide) oyuncunun kendisi. Skor ve tur kazananı bu indeksle. */
export const sideOf = (m: Model, p: number): number => (m.players === 4 && m.teams ? teamOf(p) : p)
export const myTeam = (m: Model) => sideOf(m, m.me)
/** Bir oyuncunun ekrandaki adı. Takımsızda birden çok yapay zekâ olabilir: koltuk numarasıyla ayrılır. */
export function seatLabel(m: Model, p: number): string {
  if (isBotSeat(m, p)) return freeForAll(m) ? `${t('who.ai')} ${p + 1}` : t('who.ai')
  return m.names[p] || (sideOf(m, p) === myTeam(m) && m.players === 4 ? t('who.partner') : t('who.rival'))
}
/** Rakip tarafın kısa adı: hepsi bot → 'Yapay zekâ'; tek rakipte onun adı; yoksa 'Rakip' */
export function oppLabel(m: Model): string {
  const opp = Array.from({ length: m.players }, (_, p) => p).filter((p) => sideOf(m, p) !== myTeam(m))
  if (opp.every((p) => isBotSeat(m, p))) return t('who.ai')
  if (opp.length === 1) return seatLabel(m, opp[0])
  return t('who.rival')
}

function noted(m: Model, text: string): Model {
  return { ...m, notice: text, noticeSeq: m.noticeSeq + 1 }
}

/** Tahtaya iyimser olarak taş ekle (sunucunun motoru ile aynı yönlendirme). */
export function applyLocal(board: Tile[], mv: MoveDict): Tile[] {
  if (mv.is_pass) return board
  const [a, b] = mv.tile
  if (board.length === 0) return [[a, b]]
  if (mv.to_left) {
    const lv = board[0][0]
    return [b === lv ? [a, b] : [b, a], ...board]
  }
  const rv = board[board.length - 1][1]
  return [...board, a === rv ? [a, b] : [b, a]]
}

export function reduce(m: Model, msg: ServerMsg): Model {
  switch (msg.type) {
    case 'joined': {
      const wait = msg.private ? 'room' : 'waiting'
      const players = msg.num_players ?? 4
      return {
        ...m,
        roomId: msg.room_id,
        me: msg.seat ?? (msg.slot === 1 ? 2 : 0),
        players,
        teams: msg.teams ?? true,
        privateRoom: !!msg.private,
        level: msg.level ?? null,
        joinError: null,
        screen: msg.resumed ? m.screen === 'lobby' ? (msg.waiting ? wait : 'game') : m.screen : wait,
        ...(msg.resumed ? {} : { board: [], anchor: 0, roundOver: null, match: null, last: null, lobby: null, away: [], bots: defaultBots(players) }),
        pending: null,
      }
    }
    case 'lobby':
      return {
        ...m,
        lobby: msg,
        players: msg.num_players,
        teams: msg.teams ?? true,
        me: msg.your_seat ?? m.me,
        privateRoom: true,
        screen: m.screen === 'game' ? m.screen : 'room',
      }
    case 'room_full':
      return noted(m, t('toast.full'))
    case 'game_started': {
      const names = seatNames(msg.seat_names, msg.players)
      const next = { ...m, screen: 'game' as const, names, board: [], anchor: 0, arms: { up: [], down: [] }, spinner: -1, roundOver: null, last: null, thinking: null, pending: null }
      return noted(next, msg.round_no !== undefined && msg.starter !== undefined
        ? t('toast.round', { n: msg.round_no, x: seatLabel(next, msg.starter) }) : msg.message)
    }
    case 'game_state': {
      const s: GameStateMsg = msg
      const names = seatNames(s.seat_names, s.players)
      const tel = s.game === 'telefon'
      const base = withBoard({ ...m, screen: 'game', game: tel ? 'telefon' : '101', arms: s.arms ?? { up: [], down: [] },
        spinner: tel ? s.spinner ?? -1 : -1 }, s.board)
      return {
        ...base,
        me: s.your_index,
        names,
        players: s.num_players ?? 4,
        teams: s.teams ?? true,
        bots: s.bot_seats ?? defaultBots(s.num_players ?? 4),
        away: m.away.filter((p) => !(s.bot_seats ?? []).includes(p)),
        boneyard: s.boneyard_size ?? 0,
        mustDraw: !!s.must_draw && !s.is_game_over,
        drawBusy: false,
        hand: s.your_hand,
        handSizes: s.hand_sizes,
        current: s.current_player,
        legal: s.is_your_turn ? s.legal_moves : [],
        ends: [s.left_val, s.right_val],
        match: s.match,
        thinking: s.is_game_over ? null : m.thinking === s.current_player ? m.thinking : null,
        roundOver: s.is_game_over ? m.roundOver : null,
        pending: null,
      }
    }
    case 'agent_move':
    case 'human_move': {
      // kendi iyimser hamlemizin onayı: tahta zaten aynı
      const seq = m.seq + 1
      const sizes = [...m.handSizes]
      const mparts = msg.move.is_pass ? [] : partsOf(msg.move)
      sizes[msg.player] = Math.max(0, sizes[msg.player] - mparts.length)
      const mine = msg.player === m.me && m.pending !== null
      const base = withBoard({ ...m, arms: msg.arms ?? m.arms, spinner: msg.spinner ?? m.spinner }, msg.board)
      const next: Model = {
        ...base,
        handSizes: mine ? m.handSizes : sizes,
        thinking: null,
        legal: msg.player === m.me ? [] : m.legal,
        current: (msg.player + 1) % m.players,
        last: { player: msg.player, kind: msg.move.is_pass ? 'pass' : 'tile', tile: mparts.length ? tileId(mparts[mparts.length - 1].tile) : undefined, seq },
        seq,
        pending: mine ? null : m.pending,
      }
      // Telefon: puan yazan oynayış bildirilir
      if (msg.move.points) return noted(next, t('toast.points', { x: msg.player === m.me ? t('hud.you') : seatLabel(m, msg.player), n: msg.move.points }))
      return next
    }
    case 'drew': {
      // zorunlu çekiş (R-21): kim kaç taş çekti public, taşlar gizli (R-28). Kendi elim durum mesajıyla gelir.
      const sizes = [...m.handSizes]
      sizes[msg.player] = (sizes[msg.player] ?? 0) + msg.count
      const mine = msg.player === m.me
      // kendi elle çekişim: bazar panelinde görünüyor, bildirim yok (taş durum mesajıyla gelir)
      if (mine && m.mustDraw) return { ...m, handSizes: sizes, boneyard: msg.boneyard_size }
      // aynı oyuncunun art arda çekişleri tek bildirimde toplanır
      const total = m.drawRun && m.drawRun.player === msg.player && m.drawRun.seq === m.seq ? m.drawRun.n + msg.count : msg.count
      const text = mine ? t('toast.drewMe', { n: total }) : t('toast.drew', { x: seatLabel(m, msg.player), n: total })
      return noted({ ...m, handSizes: sizes, boneyard: msg.boneyard_size, drawRun: { player: msg.player, n: total, seq: m.seq } }, text)
    }
    case 'agent_thinking':
      return { ...m, thinking: msg.player, current: msg.player }
    case 'game_over':
      return { ...m, roundOver: msg, match: msg.match, legal: [], thinking: null, pending: null }
    case 'player_left': {
      // koltuk: yeni sunucu `seat` verir; eskisi slot (1 = koltuk 2). Bot devraldıysa beklenmiyor (bots durumla gelir)
      const seat = msg.seat ?? (msg.slot === 1 ? 2 : 0)
      const away = m.away.filter((p) => p !== seat)
      const who = m.names[seat] || seatLabel(m, seat)
      return noted({ ...m, away: msg.bot ? away : [...away, seat] }, t(msg.bot ? 'toast.botTook' : 'toast.left', { x: who }))
    }
    case 'player_back': {
      const seat = msg.seat ?? (msg.slot === 1 ? 2 : 0)
      return noted({ ...m, away: m.away.filter((p) => p !== seat) }, t('toast.back', { x: m.names[seat] || seatLabel(m, seat) }))
    }
    case 'error':
      // masaya girilemedi (kod yok, dolu, başladı): lobiye dön, hata göster
      if (msg.fatal) return { ...initialModel(), joinError: errText(msg.reason, msg.message) }
      // iyimser hamle reddedildi: önceki duruma dön
      return noted(m.pending ? { ...m.pending.snapshot, noticeSeq: m.noticeSeq } : { ...m, drawBusy: false }, errText(msg.reason, msg.message))
    case 'pong':
      return m
  }
  return m
}

/** Kendi hamlemizi hemen uygula (sunucu cevabını beklemeden), reddedilirse `error` ile geri alınır. */
export function playLocal(m: Model, mv: MoveDict): Model {
  const seq = m.seq + 1
  const sizes = [...m.handSizes]
  const parts = mv.is_pass ? [] : partsOf(mv)        // Telefon birlikte atma: birden çok çift
  sizes[m.me] = Math.max(0, sizes[m.me] - parts.length)
  let base: Model
  if (m.game === 'telefon' && !mv.is_pass) {
    let state: TelState = { line: m.board, up: m.arms.up, down: m.arms.down, spin: m.spinner }
    for (const p of parts) state = placeTel(state, p.tile, state.line.length ? p.side : 'R').state
    base = withBoard({ ...m, arms: { up: state.up, down: state.down }, spinner: state.spin }, state.line)
  } else base = withBoard(m, applyLocal(m.board, mv))
  const lastTile = parts.length ? parts[parts.length - 1].tile : undefined
  return {
    ...base,
    hand: mv.is_pass ? m.hand : m.hand.filter((t) => !parts.some((p) => sameTile(t, p.tile))),
    handSizes: sizes,
    legal: [],
    current: (m.me + 1) % m.players,
    last: { player: m.me, kind: mv.is_pass ? 'pass' : 'tile', tile: lastTile ? tileId(lastTile) : undefined, seq },
    seq,
    pending: { move: mv, snapshot: m },
  }
}

/** Ekranda gösterilecek el: tahtaya geçmiş taşlar düşülür (hamle mesajı durumdan önce gelir). */
export function visibleHand(m: Model): Tile[] {
  const onBoard = new Set([...m.board, ...m.arms.up, ...m.arms.down].map(tileId))
  return m.hand.filter((t) => !onBoard.has(tileId(t)))
}

/**
 * Bir taşın oynanabileceği uçlar. D-18: uçlar eşitken sunucu tek kanonik hamle (sol) verir; sol ve sağ oyun
 * açısından aynı hamlenin iki fiziksel yerleşimidir ve sunucu aynalı sağı da kabul edip gerçekten sağa koyar.
 * İnsan masada istediği uca koyabilsin diye burada aynalı sağ seçenek de sunulur.
 */
export function optionsFor(m: Model, t: Tile): MoveDict[] {
  // birlikte atma ayrı düğmeyle oynanır, tek taşın yerleri arasında değil
  const opts = m.legal.filter((mv) => !mv.is_pass && !mv.parts && sameTile(mv.tile, t))
  if (m.game === 'telefon') return opts               // Telefon: her kol ayrı hamle (sunucu hepsini verir)
  const [lv, rv] = m.ends
  if (m.board.length > 0 && lv === rv && opts.length === 1 && opts[0].to_left)
    opts.push({ ...opts[0], to_left: false })
  return opts
}

/** Telefon birlikte atma seçenekleri ve yazdıracakları puan (son uç toplamı). */
export function togetherMoves(m: Model): { mv: MoveDict; points: number }[] {
  return m.legal.filter((mv) => mv.parts && mv.parts.length > 1).map((mv) => {
    let st: TelState = { line: m.board, up: m.arms.up, down: m.arms.down, spin: m.spinner }
    for (const p of partsOf(mv)) st = placeTel(st, p.tile, p.side).state
    return { mv, points: endsSum(st) }
  })
}

export const mustPass = (m: Model) => m.legal.length > 0 && m.legal.every((mv) => mv.is_pass)
