import { describe, expect, it } from 'vitest'
import { computeGeometry, handSlots, relSeat, seatAt } from '../src/geometry'
import { applyLocal, freeForAll, initialModel, myTeam, oppLabel, optionsFor, playLocal, reduce, seatLabel, sideOf, togetherMoves, visibleHand, type Model } from '../src/model'
import type { GameStateMsg, MoveDict, Tile } from '../src/protocol'
import { DICT, errText, setLang, t } from '../src/i18n'

// metin beklentileri Türkçe (Ü1: arayüz dili seçilebilir)
setLang('tr')

function state(over: Partial<GameStateMsg> = {}): GameStateMsg {
  return {
    type: 'game_state', board: [], your_hand: [[1, 1], [2, 5], [0, 3]], your_index: 0, current_player: 0,
    is_your_turn: true, legal_moves: [{ tile: [1, 1], to_left: false, is_pass: false }], left_val: -1, right_val: -1,
    hand_sizes: [3, 7, 7, 7], pass_count: 0, is_game_over: false, team_scores: [0, 0], players: { 0: 'A', 1: 'B' },
    missing_numbers: [], match: { score: [0, 0], pending: [0, 0], unlocked: [false, false], round_no: 1, target: 101 },
    ...over,
  }
}

describe('model', () => {
  it('M-1 iyimser hamle hemen uygulanır, sunucu hatasında önceki duruma dönülür', () => {
    let m: Model = reduce(initialModel(), state())
    const mv: MoveDict = { tile: [1, 1], to_left: false, is_pass: false }
    m = playLocal(m, mv)
    expect(m.board).toEqual([[1, 1]])
    expect(visibleHand(m).length).toBe(2)
    expect(m.legal).toEqual([])
    m = reduce(m, { type: 'error', message: 'Yasadışı hamle!' })
    expect(m.board).toEqual([])
    expect(visibleHand(m).length).toBe(3)
    expect(m.legal.length).toBe(1)
    expect(m.notice).toBe('Yasadışı hamle!')
  })
  it('M-2 hamle mesajı durumdan önce gelince taş elde ve masada aynı anda görünmez', () => {
    let m = reduce(initialModel(), state())
    m = reduce(m, { type: 'human_move', player: 0, move: { tile: [1, 1], to_left: false, is_pass: false }, board: [[1, 1]] })
    expect(visibleHand(m).map((t) => t.join())).toEqual(['2,5', '0,3'])
  })
  it('M-3 açılış indeksi sola eklemelerle ilerler, atlanan hamlelerden sonra da bulunur', () => {
    let m = reduce(initialModel(), state({ board: [[1, 1]] }))
    const mv = (b: Tile[]) => reduce(m, { type: 'agent_move', player: 1, move: { tile: [0, 1], to_left: true, is_pass: false }, board: b })
    m = mv([[0, 1], [1, 1]])
    expect(m.anchor).toBe(1)
    m = reduce(m, state({ board: [[3, 0], [0, 1], [1, 1], [1, 4]] }))
    expect(m.anchor).toBe(2)
  })
  it('M-4 bot hamlesinde el sayısı düşer, pas düşürmez; tur sonunda yasal hamle kalmaz', () => {
    let m = reduce(initialModel(), state({ is_your_turn: false, legal_moves: [], current_player: 1, board: [[1, 1]] }))
    m = reduce(m, { type: 'agent_move', player: 1, move: { tile: [0, 0], to_left: false, is_pass: true }, board: [[1, 1]] })
    expect(m.handSizes[1]).toBe(7)
    expect(m.last?.kind).toBe('pass')
    m = reduce(m, { type: 'agent_move', player: 2, move: { tile: [1, 6], to_left: false, is_pass: false }, board: [[1, 1], [1, 6]] })
    expect(m.handSizes[2]).toBe(6)
  })
  it('M-5 eşit uçlarda sunucu tek kanonik (sol) hamle verir, arayüz aynalı sağı da sunar (D-18)', () => {
    const m = reduce(initialModel(), state({ board: [[3, 3]], left_val: 3, right_val: 3, legal_moves: [{ tile: [3, 5], to_left: true, is_pass: false }], your_hand: [[3, 5]] }))
    expect(optionsFor(m, [5, 3]).map((x) => x.to_left)).toEqual([true, false])
    // uçlar farklıysa yalnız sunucunun verdiği
    const d = reduce(initialModel(), state({ board: [[3, 4]], left_val: 3, right_val: 4, legal_moves: [{ tile: [3, 5], to_left: true, is_pass: false }], your_hand: [[3, 5]] }))
    expect(optionsFor(d, [3, 5]).length).toBe(1)
    // aynalı sağ yerleşim tahtayı gerçekten sağa uzatır
    const r = playLocal(m, { tile: [3, 5], to_left: false, is_pass: false })
    expect(r.board).toEqual([[3, 3], [3, 5]])
  })
  it('M-6 applyLocal sunucunun yönlendirmesiyle aynı', () => {
    expect(applyLocal([[1, 2]], { tile: [1, 5], to_left: true, is_pass: false })).toEqual([[5, 1], [1, 2]])
    expect(applyLocal([[1, 2]], { tile: [5, 2], to_left: false, is_pass: false })).toEqual([[1, 2], [2, 5]])
  })
  it('M-7 yeniden bağlanma: joined(resumed) masayı silmez, yeni oda siler', () => {
    let m = reduce(initialModel(), state({ board: [[1, 1]] }))
    m = reduce(m, { type: 'joined', room_id: 'r', slot: 0, token: 't', resumed: true, message: '', waiting: false })
    expect(m.board.length).toBe(1)
    expect(m.screen).toBe('game')
    m = reduce(m, { type: 'joined', room_id: 'x', slot: 0, token: 't2', resumed: false, message: '', waiting: true })
    expect(m.board.length).toBe(0)
    expect(m.screen).toBe('waiting')
  })
})

describe('2 kişilik mod (R-20..R-28)', () => {
  const duo = (over: Partial<GameStateMsg> = {}) =>
    state({ num_players: 2, boneyard_size: 14, hand_sizes: [7, 7], players: { 0: 'A' }, missing_numbers: [[], []], ...over })
  it('M-8 durumdan oyuncu sayısı ve bazar alınır; hamleden sonra sıra 2 kişide döner', () => {
    let m: Model = reduce(initialModel(), duo())
    expect(m.players).toBe(2)
    expect(m.boneyard).toBe(14)
    m = playLocal(m, { tile: [1, 1], to_left: false, is_pass: false })
    expect(m.current).toBe(1)
    m = reduce(m, { type: 'agent_move', player: 1, move: { tile: [1, 4], to_left: false, is_pass: false }, board: [[1, 1], [1, 4]] })
    expect(m.current).toBe(0)
  })
  it('M-9 çekiş: el sayısı artar, bazar güncellenir, art arda çekişler tek bildirimde toplanır', () => {
    let m: Model = reduce(initialModel(), duo({ is_your_turn: false, current_player: 1, legal_moves: [] }))
    m = reduce(m, { type: 'drew', player: 1, count: 2, boneyard_size: 12 })
    m = reduce(m, { type: 'drew', player: 1, count: 2, boneyard_size: 10 })
    expect(m.handSizes[1]).toBe(11)
    expect(m.boneyard).toBe(10)
    expect(m.notice).toBe('Yapay zekâ bazardan 4 taş çekti')
    m = reduce(m, { type: 'agent_move', player: 1, move: { tile: [1, 4], to_left: false, is_pass: false }, board: [[1, 4]] })
    m = reduce(m, { type: 'drew', player: 0, count: 2, boneyard_size: 8 })
    expect(m.notice).toBe('Bazardan 2 taş çektin')
  })
  it('M-11 özel masa (F-02): katılınca masa ekranı, lobi koltukları, koltuğum sunucudan', () => {
    let m = reduce(initialModel(), { type: 'joined', room_id: 'K7P2Q', slot: 1, message: '', waiting: true, num_players: 4, seat: 3, private: true, code: 'K7P2Q' })
    expect(m.screen).toBe('room')
    expect(m.me).toBe(3)
    expect(m.privateRoom).toBe(true)
    const seats = [0, 1, 2, 3].map((s) => ({ seat: s, name: s === 0 ? 'Ayla' : s === 1 ? 'Cem' : null, bot: s === 2, away: false, host: s === 0 }))
    m = reduce(m, { type: 'lobby', code: 'K7P2Q', num_players: 4, your_seat: 1, is_host: false, seats })
    expect(m.screen).toBe('room')
    expect(m.me).toBe(1)
    expect(m.lobby?.seats[2].bot).toBe(true)
    // otomatik eşleşme eskisi gibi bekleme ekranı
    expect(reduce(initialModel(), { type: 'joined', room_id: 'x', slot: 1, message: '', waiting: true }).screen).toBe('waiting')
  })
  it('M-12 özel masada adlar koltukla, botlar sunucudan; rakip insan olunca etiketler "Rakip"/ad', () => {
    let m = reduce(initialModel(), state({ your_index: 1, seat_names: { 0: 'Ayla', 1: 'Cem', 3: 'Bora' }, bot_seats: [2], players: { 0: 'Ayla', 1: 'Cem', 2: 'Bora' } }))
    expect(m.names).toEqual({ 0: 'Ayla', 1: 'Cem', 3: 'Bora' })
    expect(m.bots).toEqual([2])
    expect(seatLabel(m, 2)).toBe('Yapay zekâ')
    expect(seatLabel(m, 3)).toBe('Bora')
    expect(oppLabel(m)).toBe('Rakip')
    // eski sunucu: seat_names/bot_seats yok → slot düzeni ve sabit botlar
    const old = reduce(initialModel(), state())
    expect(old.names).toEqual({ 0: 'A', 2: 'B' })
    expect(old.bots).toEqual([1, 3])
    expect(oppLabel(old)).toBe('Yapay zekâ')
    // 2 kişide iki insan: rakibin adı
    const duo = reduce(initialModel(), state({ num_players: 2, hand_sizes: [7, 7], seat_names: { 0: 'Ayla', 1: 'Cem' }, bot_seats: [] }))
    expect(oppLabel(duo)).toBe('Cem')
  })
  it('M-13 kopan oyuncu beklenir; bot devralınca beklenmez; masaya girilemezse lobiye dönüp hata', () => {
    let m = reduce(initialModel(), state({ seat_names: { 0: 'Ayla', 2: 'Bora' }, bot_seats: [1, 3] }))
    m = reduce(m, { type: 'player_left', message: 'Bora bağlantısı koptu', slot: 1, seat: 2, grace: 60 })
    expect(m.away).toEqual([2])
    m = reduce(m, { type: 'player_left', message: 'Bora yerine yapay zekâ oynuyor.', slot: 1, seat: 2, bot: true })
    expect(m.away).toEqual([])
    m = reduce(m, state({ seat_names: { 0: 'Ayla', 2: 'Bora' }, bot_seats: [1, 2, 3] }))
    expect(seatLabel(m, 2)).toBe('Yapay zekâ')
    m = reduce(m, { type: 'player_back', message: 'geri döndü', slot: 1, seat: 2 })
    expect(m.away).toEqual([])
    const e = reduce(m, { type: 'error', message: 'Masa dolu.', fatal: true, reason: 'full' })
    expect(e.screen).toBe('lobby')
    expect(e.joinError).toBe('Masa dolu.')
  })
  it('M-14 elle çekiş: must_draw panel açar, hamle yok; kendi çekişimde bildirim yok, rakibinkinde var; hata meşguliyeti kaldırır', () => {
    let m = reduce(initialModel(), state({ num_players: 2, hand_sizes: [3, 5], boneyard_size: 10, must_draw: true, is_your_turn: false, legal_moves: [] }))
    expect(m.mustDraw).toBe(true)
    expect(m.legal).toEqual([])
    m = { ...m, drawBusy: true }
    const before = m.noticeSeq
    m = reduce(m, { type: 'drew', player: 0, count: 1, boneyard_size: 9 })
    expect(m.noticeSeq).toBe(before)
    expect(m.boneyard).toBe(9)
    expect(reduce(m, { type: 'error', message: 'Şimdi bazardan çekemezsin.' }).drawBusy).toBe(false)
    m = reduce(m, state({ num_players: 2, hand_sizes: [4, 5], boneyard_size: 9, must_draw: false }))
    expect(m.mustDraw).toBe(false)
    expect(m.drawBusy).toBe(false)
    m = reduce(m, { type: 'drew', player: 1, count: 2, boneyard_size: 7 })
    expect(m.noticeSeq).toBe(before + 1)
    expect(m.notice).toContain('2 taş çekti')
  })
  it('M-10 4 kişilik varsayılan değişmedi: num_players yoksa 4, sıra 4 kişide döner', () => {
    let m: Model = reduce(initialModel(), state())
    expect(m.players).toBe(4)
    m = playLocal(m, { tile: [1, 1], to_left: false, is_pass: false })
    expect(m.current).toBe(1)
    m = reduce(m, { type: 'agent_move', player: 3, move: { tile: [1, 4], to_left: false, is_pass: false }, board: [[1, 1], [1, 4]] })
    expect(m.current).toBe(0)
  })
  it('G-4 2 kişilikte çekişle büyüyen el (19 taşa kadar) ekrana sığar, 7 taşta yerleşim değişmez', () => {
    for (const [w, h] of [[360, 640], [390, 844], [844, 390], [1280, 720]]) {
      const g = computeGeometry(w, h)
      for (const n of [8, 12, 19]) {
        const s = handSlots(g, n)
        expect(s[0].x - g.uHand / 2).toBeGreaterThanOrEqual(0)
        expect(s[n - 1].x + g.uHand / 2).toBeLessThanOrEqual(w)
        expect(s[1].x - s[0].x).toBeGreaterThan(g.uHand * 0.25)
      }
      const s7 = handSlots(g, 7)
      expect(s7[1].x - s7[0].x).toBeCloseTo(g.uHand + g.handGap)
    }
  })
  it('G-3 2 kişilikte rakip karşı koltukta', () => {
    expect(relSeat(1, 0, 2)).toBe(2)
    expect(relSeat(0, 0, 2)).toBe(0)
    expect(relSeat(3, 0)).toBe(3)
  })
})

describe('geometry', () => {
  it('G-1 el 7 taşla ekrana sığar, koltuklar göreli', () => {
    for (const [w, h] of [[360, 640], [390, 844], [844, 390], [1280, 720], [1920, 1080]]) {
      const g = computeGeometry(w, h)
      const s = handSlots(g, 7)
      expect(s[0].x - g.uHand / 2).toBeGreaterThanOrEqual(0)
      expect(s[6].x + g.uHand / 2).toBeLessThanOrEqual(w)
      expect(g.handY + g.uHand).toBeLessThanOrEqual(h)
      expect(g.u).toBeGreaterThanOrEqual(10)
    }
    expect(relSeat(3, 0)).toBe(3)
    expect(relSeat(0, 2)).toBe(2)
    expect(relSeat(3, 2)).toBe(1)
  })
  it('G-2 dikey telefonda yılan dikey eksende (daha büyük taş), yatay ekranda yatay', () => {
    const p = computeGeometry(390, 844)
    const l = computeGeometry(1280, 720)
    expect(p.vertical).toBe(true)
    expect(l.vertical).toBe(false)
  })
})

describe('Ü1 dil altyapısı', () => {
  it('her anahtar üç dilde dolu, yer tutucular aynı', () => {
    for (const [k, e] of Object.entries(DICT)) {
      const ph = (x: string) => (x.match(/\{\w+\}/g) ?? []).sort().join()
      for (const l of ['az', 'tr', 'ru'] as const) {
        expect(e[l], `${k}.${l}`).toBeTruthy()
        expect(ph(e[l]), `${k}.${l}`).toBe(ph(e.tr))
      }
    }
  })
  it('sunucu hata kodu çevrilir, bilinmeyende sunucu metni', () => {
    setLang('ru')
    expect(errText('not_turn', 'x')).toBe('Сейчас не ваш ход!')
    expect(errText('yeni_kod', 'Sunucu metni')).toBe('Sunucu metni')
    expect(errText(undefined, 'Sunucu metni')).toBe('Sunucu metni')
    setLang('az')
    expect(t('level.show', { x: 'Orta' })).toBe('Süni intellekt: Orta')
    setLang('tr')
  })
  it('model bildirimleri seçili dilde: tur başı, hata, oyuncu ayrıldı', () => {
    setLang('ru')
    let m: Model = reduce(initialModel(), { type: 'joined', room_id: 'r', slot: 0, message: '', waiting: false, num_players: 2, seat: 0 })
    m = reduce(m, { type: 'game_started', message: 'Tur 1 başladı', players: { 0: 'Аня' }, round_no: 3, starter: 1 })
    expect(m.notice).toBe('Раунд 3: начинает ИИ')
    m = reduce(m, { type: 'error', reason: 'illegal', message: 'Yasadışı hamle!' })
    expect(m.notice).toBe('Недопустимый ход!')
    m = reduce(m, { type: 'game_started', message: 'Tur 1 başladı', players: { 0: 'Аня' } })
    expect(m.notice).toBe('Tur 1 başladı')                                  // eski sunucu: alan yoksa sunucu metni
    setLang('tr')
  })
})

describe('F-08 takımsız 101', () => {
  it('N-1 3 kişide koltuklar: sıradaki solda (1), sonraki sağda (3), üst boş; seatAt relSeat tersidir', () => {
    for (const me of [0, 1, 2]) {
      expect(relSeat(me, me, 3)).toBe(0)
      expect(relSeat((me + 1) % 3, me, 3)).toBe(1)
      expect(relSeat((me + 2) % 3, me, 3)).toBe(3)
      expect(seatAt(2, me, 3)).toBeNull()
      for (const rel of [1, 3] as const) expect(relSeat(seatAt(rel, me, 3)!, me, 3)).toBe(rel)
    }
    for (const me of [0, 1, 2, 3]) for (const rel of [1, 2, 3] as const) expect(relSeat(seatAt(rel, me, 4)!, me, 4)).toBe(rel)
    expect(seatAt(2, 0, 2)).toBe(1)
    expect(seatAt(1, 0, 2)).toBeNull()
  })
  it('N-2 takımsızda taraf = oyuncu, partner yok; birden çok yapay zekâ numarayla ayrılır', () => {
    const s3 = state({ num_players: 3, teams: false, hand_sizes: [7, 7, 7], your_index: 1, bot_seats: [0, 2],
      seat_names: { 1: 'Ali' }, match: { score: [10, 0, 30], pending: [0, 0, 0], unlocked: [true, false, true], round_no: 2, target: 101 } })
    const m = reduce(initialModel(), s3)
    expect(freeForAll(m)).toBe(true)
    expect(myTeam(m)).toBe(1)
    expect([0, 1, 2].map((p) => sideOf(m, p))).toEqual([0, 1, 2])
    expect(seatLabel(m, 0)).toBe('Yapay zekâ 1')
    expect(seatLabel(m, 2)).toBe('Yapay zekâ 3')
    expect(oppLabel(m)).toBe('Yapay zekâ')
    const m4 = reduce(initialModel(), state({ teams: false, bot_seats: [1], seat_names: { 0: 'A', 2: 'B', 3: 'C' } }))
    expect(freeForAll(m4)).toBe(true)
    expect(seatLabel(m4, 2)).toBe('B')
    expect(sideOf(m4, 2)).toBe(2)
    expect(oppLabel(m4)).toBe('Rakip')
    // takımlı 4 kişi değişmedi: partner aynı taraf
    const mt = reduce(initialModel(), state({ bot_seats: [1, 3], seat_names: { 0: 'A' } }))
    expect(freeForAll(mt)).toBe(false)
    expect(sideOf(mt, 2)).toBe(sideOf(mt, 0))
    expect(seatLabel(mt, 2)).toBe('Partner')
  })
  it('N-3 lobi ve katılış masanın takım ayarını taşır', () => {
    let m = reduce(initialModel(), { type: 'joined', room_id: 'X', slot: 0, message: '', waiting: true, num_players: 4, private: true, code: 'ABCDE', teams: false })
    expect(m.teams).toBe(false)
    m = reduce(m, { type: 'lobby', code: 'ABCDE', num_players: 3, your_seat: 0, is_host: true, seats: [], teams: false, draw: 1 })
    expect(m.players).toBe(3)
    expect(freeForAll(m)).toBe(true)
  })
})

describe('F-07 Telefon modeli', () => {
  const tel = (over: Partial<GameStateMsg> = {}) => state({
    game: 'telefon', board: [[3, 6], [6, 6], [6, 4]], arms: { up: [], down: [] }, spinner: 1, spinner_open: true,
    your_hand: [[6, 1], [3, 3], [6, 6], [0, 2]], left_val: 3, right_val: 4,
    legal_moves: [{ tile: [1, 6], side: 'U', to_left: false, is_pass: false }, { tile: [1, 6], side: 'D', to_left: false, is_pass: false },
      { tile: [3, 3], side: 'L', to_left: true, is_pass: false }],
    ...over,
  })
  it('TM-1 durum: kollar ve çatal; eldeki tahta taşları gösterilmez; her kol ayrı seçenek (aynalı sağ yok)', () => {
    const m = reduce(initialModel(), tel({ arms: { up: [[6, 2]], down: [] }, your_hand: [[6, 1], [3, 3], [2, 6]] }))
    expect(m.game).toBe('telefon')
    expect(m.spinner).toBe(1)
    expect(m.anchor).toBe(1)
    expect(visibleHand(m).map((x) => x.join())).toEqual(['6,1', '3,3'])
    expect(optionsFor(m, [6, 1]).map((x) => x.side)).toEqual(['U', 'D'])
    expect(optionsFor(m, [3, 3]).map((x) => x.side)).toEqual(['L'])
  })
  it('TM-2 iyimser U hamlesi kola eklenir, ana sıra değişmez; sunucu reddederse geri döner', () => {
    let m = reduce(initialModel(), tel())
    m = playLocal(m, { tile: [1, 6], side: 'U', to_left: false, is_pass: false })
    expect(m.arms.up).toEqual([[6, 1]])
    expect(m.board).toEqual([[3, 6], [6, 6], [6, 4]])
    expect(visibleHand(m).some((x) => x.join() === '6,1')).toBe(false)
    m = reduce(m, { type: 'error', message: 'x', reason: 'illegal' })
    expect(m.arms.up).toEqual([])
    // sola eklenen taş çatalın yerini kaydırır
    let m2 = reduce(initialModel(), tel())
    m2 = playLocal(m2, { tile: [3, 3], side: 'L', to_left: true, is_pass: false })
    expect(m2.spinner).toBe(2)
    expect(m2.anchor).toBe(2)
  })
  it('TM-3 puan yazan oynayış bildirilir; yeni tur kolları temizler', () => {
    let m = reduce(initialModel(), tel({ your_index: 0, current_player: 1, is_your_turn: false, legal_moves: [] }))
    m = reduce(m, { type: 'agent_move', player: 1, move: { tile: [4, 5], side: 'R', to_left: false, is_pass: false, points: 15 },
      board: [[3, 6], [6, 6], [6, 4], [4, 5]], arms: { up: [], down: [] }, spinner: 1 })
    expect(m.notice).toBe('Yapay zekâ +15 yazdı')
    m = reduce(m, { type: 'game_started', message: '', players: {}, round_no: 2, starter: 0 })
    expect(m.arms).toEqual({ up: [], down: [] })
    expect(m.spinner).toBe(-1)
  })
  it('TM-4 birlikte atma (kullanıcı, 2026-12-03): ayrı düğme seçeneği, tek taş yerleri arasında değil; iyimser hamle ikisini de koyar', () => {
    const board: Tile[] = [[4, 3], [3, 6], [6, 0], [0, 5], [5, 6], [6, 1]]
    const multi: MoveDict = { tile: [4, 4], side: 'L', to_left: true, is_pass: false,
      parts: [{ tile: [4, 4], side: 'L' }, { tile: [1, 1], side: 'R' }] }
    let m = reduce(initialModel(), tel({ board, spinner: -1, spinner_open: false, left_val: 4, right_val: 1,
      your_hand: [[1, 1], [4, 4], [2, 3]], hand_sizes: [3, 7, 7, 7],
      legal_moves: [{ tile: [1, 1], side: 'R', to_left: false, is_pass: false }, { tile: [4, 4], side: 'L', to_left: true, is_pass: false }, multi] }))
    expect(optionsFor(m, [4, 4]).map((x) => x.side)).toEqual(['L'])
    expect(togetherMoves(m)).toEqual([{ mv: multi, points: 10 }])
    m = playLocal(m, multi)
    expect(m.board).toEqual([[4, 4], ...board, [1, 1]])
    expect(visibleHand(m)).toEqual([[2, 3]])
    expect(m.handSizes[0]).toBe(1)
    expect(m.last?.tile).toBe('1-1')
    // başkasının birlikte atması: el sayısı iki düşer, puan bildirilir
    let o = reduce(initialModel(), tel({ board, spinner: -1, your_index: 0, current_player: 1, is_your_turn: false, legal_moves: [], hand_sizes: [3, 5, 7, 7] }))
    o = reduce(o, { type: 'agent_move', player: 1, move: { ...multi, points: 10 }, board: [[4, 4], ...board, [1, 1]], arms: { up: [], down: [] }, spinner: -1 })
    expect(o.handSizes[1]).toBe(3)
    expect(o.notice).toBe('Yapay zekâ +10 yazdı')
  })
})
