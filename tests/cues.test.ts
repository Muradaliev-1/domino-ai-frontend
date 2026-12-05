import { afterEach, describe, expect, it } from 'vitest'
import { cuesFor } from '../src/cues'
import { initialModel, type Model } from '../src/model'
import type { GameOverMsg, MoveDict, ServerMsg } from '../src/protocol'
import { defaultSettings, loadSettings, saveSettings } from '../src/settings'

// Ü2 ses/titreşim: hangi mesajda hangi işaret; ayarların saklanması

const base = (o: Partial<Model> = {}): Model => ({ ...initialModel(), screen: 'game', me: 0, ...o })
const mv = (o: Partial<MoveDict> = {}): MoveDict => ({ tile: [2, 3], to_left: false, is_pass: false, ...o })
const move = (player: number, m: MoveDict): ServerMsg => ({ type: 'agent_move', player, move: m, board: [] })
const myLegal = [mv()]

describe('SN-1 ses işaretleri', () => {
  it('başkasının taşı tık, pası pas sesi; kendi hamlemin yankısı ses vermez (tıklarken çalındı)', () => {
    const m = base()
    expect(cuesFor(m, m, move(1, mv()))).toEqual(['place'])
    expect(cuesFor(m, m, move(1, mv({ is_pass: true })))).toEqual(['pass'])
    expect(cuesFor(m, m, { type: 'human_move', player: 0, move: mv(), board: [] })).toEqual([])
  })

  it('puan yazan oynayış (kimin olursa) puan sesi', () => {
    const m = base()
    expect(cuesFor(m, m, move(1, mv({ points: 10 })))).toEqual(['place', 'points'])
    expect(cuesFor(m, m, { type: 'human_move', player: 0, move: mv({ points: 15 }), board: [] })).toEqual(['points'])
  })

  it('sıra bana geçince bir kez sıra sesi; oyun ekranı dışında yok', () => {
    const before = base()
    const after = base({ legal: myLegal })
    expect(cuesFor(before, after, move(3, mv()))).toEqual(['place', 'turn'])
    expect(cuesFor(after, after, { type: 'pong' })).toEqual([])
    expect(cuesFor(base({ screen: 'room' }), base({ screen: 'room', legal: myLegal }), { type: 'pong' })).toEqual([])
  })

  it('başkasının çekişi çekiş sesi, kendiminki değil', () => {
    const m = base()
    expect(cuesFor(m, m, { type: 'drew', player: 1, count: 2, boneyard_size: 10 })).toEqual(['draw'])
    expect(cuesFor(m, m, { type: 'drew', player: 0, count: 2, boneyard_size: 10 })).toEqual([])
  })

  it('tur sonu: benim tarafım kazandıysa kazanma, kaybettiyse kaybetme, eşitlikte ses yok', () => {
    const over = (w: number | null): GameOverMsg => ({
      type: 'game_over', team_a_score: 0, team_b_score: 0, winner: '', hands: [], reason: 'out', round_winner_team: w,
      match: { score: [0, 0], pending: [0, 0], unlocked: [false, false], round_no: 1, target: 101 }, match_winner: null,
    })
    expect(cuesFor(base({ me: 2 }), base(), over(0))).toEqual(['win'])     // takımlı: koltuk 2 takım 0
    expect(cuesFor(base({ me: 1 }), base(), over(0))).toEqual(['lose'])
    expect(cuesFor(base(), base(), over(null))).toEqual([])
  })
})

const g = globalThis as unknown as { window?: unknown }
afterEach(() => { delete g.window })

describe('SN-2 ayarlar', () => {
  it('varsayılan ikisi de açık; kaydedilen okunur; bozuk ya da yanlış türde değer varsayılana döner; depo yoksa çökmez', () => {
    const d = new Map<string, string>()
    g.window = { localStorage: { getItem: (k: string) => d.get(k) ?? null, setItem: (k: string, v: string) => { d.set(k, v) } } }
    expect(loadSettings()).toEqual({ sound: true, vibration: true })
    saveSettings({ sound: false, vibration: true })
    expect(loadSettings()).toEqual({ sound: false, vibration: true })
    d.set('domino.settings', '{bozuk')
    expect(loadSettings()).toEqual(defaultSettings())
    d.set('domino.settings', JSON.stringify({ sound: 'no', vibration: false }))
    expect(loadSettings()).toEqual({ sound: true, vibration: false })
    g.window = { get localStorage(): never { throw new Error('engelli') } }
    expect(loadSettings()).toEqual(defaultSettings())
    expect(() => saveSettings({ sound: true, vibration: true })).not.toThrow()
  })
})
