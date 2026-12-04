// Ü2 temel istatistik: oyun türüne göre biten maç (oynanan) ve kazanılan maç sayısı.
// Hesap yok (Ü3): yalnız bu cihazda (localStorage). Yarıda bırakılan maç sayılmaz; bir maç tek kez sayılır
// (yeniden bağlanmada aynı maç sonu tekrar gelebilir: anahtar oda + tur + skor).

import { myTeam, type Model } from './model'
import type { GameOverMsg } from './protocol'

export type StatGame = '101' | 'telefon'
export interface GameStats { played: number; won: number }
export interface Stats { games: Record<StatGame, GameStats>; seen: string[] }
export interface MatchResult { key: string; game: StatGame; won: boolean }

const STORE = 'domino.stats'
const SEEN_MAX = 20

export function emptyStats(): Stats {
  return { games: { '101': { played: 0, won: 0 }, telefon: { played: 0, won: 0 } }, seen: [] }
}

/** Maç bittiyse sonucu (benim tarafım kazandı mı); bitmediyse null. `m` mesajdan önceki durum. */
export function matchResult(m: Model, msg: GameOverMsg): MatchResult | null {
  if (msg.match_winner === null || msg.match_winner === undefined) return null
  const game: StatGame = (msg.game ?? m.game) === 'telefon' ? 'telefon' : '101'
  const round = msg.round_no ?? msg.match?.round_no ?? 0
  const key = `${m.roomId ?? '-'}:${game}:${round}:${msg.team_a_score}:${msg.team_b_score}:${(msg.match?.score ?? []).join(',')}`
  return { key, game, won: msg.match_winner === myTeam(m) }
}

/** Sonucu ekler; aynı maç daha önce sayıldıysa değiştirmez. */
export function addResult(s: Stats, r: MatchResult): Stats {
  if (s.seen.includes(r.key)) return s
  const g = s.games[r.game]
  return {
    games: { ...s.games, [r.game]: { played: g.played + 1, won: g.won + (r.won ? 1 : 0) } },
    seen: [...s.seen, r.key].slice(-SEEN_MAX),
  }
}

const count = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0)

export function loadStats(): Stats {
  try {
    const raw = window.localStorage.getItem(STORE)
    if (!raw) return emptyStats()
    const d = JSON.parse(raw) as Partial<Stats>
    const s = emptyStats()
    for (const g of ['101', 'telefon'] as const) {
      const x = d.games?.[g]
      const played = count(x?.played)
      s.games[g] = { played, won: Math.min(count(x?.won), played) }
    }
    s.seen = Array.isArray(d.seen) ? d.seen.filter((k): k is string => typeof k === 'string').slice(-SEEN_MAX) : []
    return s
  } catch {
    return emptyStats()
  }
}

export function saveStats(s: Stats) {
  try { window.localStorage.setItem(STORE, JSON.stringify(s)) } catch { /* depolama yok */ }
}

/** Kazanma yüzdesi (tam sayı); maç yoksa null. */
export function winRate(g: GameStats): number | null {
  return g.played ? Math.round((100 * g.won) / g.played) : null
}
