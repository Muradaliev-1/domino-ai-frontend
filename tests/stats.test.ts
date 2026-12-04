import { afterEach, describe, expect, it } from 'vitest'
import { initialModel, type Model } from '../src/model'
import type { GameOverMsg } from '../src/protocol'
import { addResult, emptyStats, loadStats, matchResult, saveStats, winRate } from '../src/stats'

// Ü2 istatistik: maç sonu tespiti, benim tarafım, tür, bir kez sayma, bozuk depoya dayanıklılık

function over(o: Partial<GameOverMsg> = {}): GameOverMsg {
  return {
    type: 'game_over', team_a_score: 30, team_b_score: 0, winner: '', hands: [], reason: 'out',
    round_winner_team: 0, match: { score: [105, 40], pending: [0, 0], unlocked: [true, true], round_no: 6, target: 101 },
    match_winner: 0, round_no: 6, ...o,
  }
}
const model = (o: Partial<Model> = {}): Model => ({ ...initialModel(), roomId: 'R1', ...o })

function memoryStorage() {
  const d = new Map<string, string>()
  return { getItem: (k: string) => d.get(k) ?? null, setItem: (k: string, v: string) => { d.set(k, v) }, removeItem: (k: string) => { d.delete(k) } }
}
const g = globalThis as unknown as { window?: unknown }
afterEach(() => { delete g.window })

describe('ST-1 istatistik', () => {
  it('maç bitmediyse sonuç yok; bitince benim tarafım kazandı mı', () => {
    expect(matchResult(model(), over({ match_winner: null }))).toBeNull()
    // 4 kişi takımlı: ben koltuk 0, takım 0 (koltuk 0 ve 2); koltuk 2'deyken de takım 0
    expect(matchResult(model({ me: 0 }), over({ match_winner: 0 }))!.won).toBe(true)
    expect(matchResult(model({ me: 2 }), over({ match_winner: 0 }))!.won).toBe(true)
    expect(matchResult(model({ me: 1 }), over({ match_winner: 0 }))!.won).toBe(false)
    // takımsız 4 kişi: kazanan oyuncu numarası
    const ffa = model({ teams: false, me: 2 })
    expect(matchResult(ffa, over({ match_winner: 2, teams: false }))!.won).toBe(true)
    expect(matchResult(ffa, over({ match_winner: 0, teams: false }))!.won).toBe(false)
    // tür mesajdan, yoksa modelden
    expect(matchResult(model(), over({ game: 'telefon' }))!.game).toBe('telefon')
    expect(matchResult(model({ game: 'telefon' }), over())!.game).toBe('telefon')
    expect(matchResult(model(), over())!.game).toBe('101')
  })

  it('sayma: oynanan, kazanılan, aynı maç bir kez; türler ayrı', () => {
    let s = emptyStats()
    const m = model()
    const win = matchResult(m, over())!
    s = addResult(s, win)
    expect(s.games['101']).toEqual({ played: 1, won: 1 })
    expect(addResult(s, win)).toBe(s)                                        // yeniden bağlanmada aynı maç sonu
    s = addResult(s, matchResult(model({ me: 1 }), over({ match: { ...over().match, score: [101, 77] } }))!)
    expect(s.games['101']).toEqual({ played: 2, won: 1 })
    s = addResult(s, matchResult(m, over({ game: 'telefon', match_winner: 1 }))!)
    expect(s.games.telefon).toEqual({ played: 1, won: 0 })
    expect(winRate(s.games['101'])).toBe(50)
    expect(winRate(s.games.telefon)).toBe(0)
    expect(winRate({ played: 0, won: 0 })).toBeNull()
    // başka odada aynı skorlu maç ayrı sayılır
    expect(addResult(s, matchResult(model({ roomId: 'R2' }), over())!).games['101'].played).toBe(3)
  })

  it('depo: kaydet/oku; bozuk ya da eksik veri sıfırdan başlar, kazanılan oynananı geçmez; depo yoksa çökmez', () => {
    g.window = { localStorage: memoryStorage() }
    let s = addResult(emptyStats(), matchResult(model(), over())!)
    saveStats(s)
    expect(loadStats()).toEqual(s)
    const w = g.window as { localStorage: ReturnType<typeof memoryStorage> }
    w.localStorage.setItem('domino.stats', '{bozuk')
    expect(loadStats()).toEqual(emptyStats())
    w.localStorage.setItem('domino.stats', JSON.stringify({ games: { '101': { played: 2, won: 9 }, telefon: { played: -1, won: 'x' } }, seen: [1, 'a'] }))
    s = loadStats()
    expect(s.games['101']).toEqual({ played: 2, won: 2 })
    expect(s.games.telefon).toEqual({ played: 0, won: 0 })
    expect(s.seen).toEqual(['a'])
    g.window = { get localStorage(): never { throw new Error('engelli') } }
    expect(loadStats()).toEqual(emptyStats())
    expect(() => saveStats(s)).not.toThrow()
  })
})
