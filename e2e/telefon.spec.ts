import { expect, test, type Page } from '@playwright/test'
import { model, openDomino, playOne, settle } from './helpers'

// F-07 Telefon (365): masa kurma seçenekleri, çatallı tahta, puan, tur sonu genel skoru

interface Tel { game: string; board: number[][]; arms: { up: number[][]; down: number[][] }; spinner: number; players: number; boneyard: number }
const tel = async (p: Page) => (await model(p)) as unknown as Tel

async function createTelefon(page: Page, players: 2 | 4, opts: { draw1?: boolean; knockOff?: boolean; dominant?: number; solo?: boolean } = {}) {
  await openDomino(page)
  await page.fill('input.name', 'Tek')
  await page.click('button.create-open')
  await page.locator('.setup .chip', { hasText: 'Telefon' }).click()
  await page.locator('.setup .chip', { hasText: players === 2 ? '2 kişi' : '4 kişi' }).click()
  if (opts.solo) await page.locator('.setup .chip', { hasText: 'Takımsız' }).click()
  if (opts.draw1) await page.locator('.setup .chip', { hasText: 'Tek-tek' }).click()
  if (opts.knockOff) await page.locator('.setup .chip', { hasText: 'Kapalı' }).click()
  if (opts.dominant) await page.locator('.setup .chip', { hasText: String(opts.dominant) }).click()
  await expect(page.locator('.setup .chip.level').first()).toBeDisabled()          // Telefon'da seviye yok
  await page.click('button.create')
  await expect(page.locator('.room')).toBeVisible()
  for (let s = 1; s < players; s++) {
    await page.locator(`.rseat[data-seat="${s}"] .tog`).click()
    await expect.poll(async () => ((await model(page)) as unknown as { lobby: { seats: { bot: boolean }[] } }).lobby.seats[s].bot).toBe(true)
  }
}

/** Masadaki taşlar (ana sıra + kollar) ekranda çakışmıyor ve bitişik taşlarda eşleşen sayılar yan yana. */
async function checkTelBoard(page: Page) {
  await settle(page)
  const res = await page.evaluate(() => {
    const m = (window as unknown as { __domino: { model: Tel } }).__domino.model
    const key = (t: number[]) => (t[0] <= t[1] ? `${t[0]}-${t[1]}` : `${t[1]}-${t[0]}`)
    const all = [...m.board, ...m.arms.up, ...m.arms.down]
    const rect = (t: number[]) => document.querySelector(`.tile[data-id="${key(t)}"] .face`)!.getBoundingClientRect()
    const bad: string[] = []
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = rect(all[i]), b = rect(all[j])
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1.5) bad.push(`çakışma ${key(all[i])} ${key(all[j])}`)
    }
    const halves = (t: number[]) => [...document.querySelectorAll(`.tile[data-id="${key(t)}"] .half`)].map((h) => {
      const r = h.getBoundingClientRect()
      return { v: Number((h as HTMLElement).dataset.v), x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }
    })
    const seqs = [m.board]
    if (m.spinner >= 0) seqs.push([m.board[m.spinner], ...m.arms.up], [m.board[m.spinner], ...m.arms.down])
    for (const seq of seqs) for (let i = 0; i + 1 < seq.length; i++) {
      let best: { d: number; a: number; b: number } | null = null
      for (const a of halves(seq[i])) for (const b of halves(seq[i + 1])) {
        const d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2
        if (!best || d < best.d) best = { d, a: a.v, b: b.v }
      }
      if (best && best.a !== best.b) bad.push(`yön ${key(seq[i])} ${key(seq[i + 1])}`)
    }
    return bad
  })
  expect(res).toEqual([])
}

async function playToRoundEnd(page: Page) {
  for (let i = 0; i < 900; i++) {
    const m = await model(page)
    if (m.roundOver) return
    if (!(await playOne(page, 'tap'))) await page.waitForTimeout(120)
  }
  throw new Error('tur bitmedi')
}

test('E-15 Telefon 2 kişi (tek-tek, nokaut kapalı, eşik 235): kurallar satırı, bazar, 365 hedefi, tur sonu genel skor', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await createTelefon(page, 2, { draw1: true, knockOff: true, dominant: 235 })
  await expect(page.locator('.room .rlevel')).toHaveText('Telefon · Tek-tek · 35 nokaut: Kapalı · Dominant eşiği 235')
  await page.click('.room button.start')
  await expect.poll(async () => (await model(page)).screen).toBe('game')
  expect((await tel(page)).game).toBe('telefon')
  await expect(page.locator('.hud .meta')).toContainText("365'e")
  await expect(page.locator('.hud .meta')).toContainText('Bazar')
  await playToRoundEnd(page)
  await checkTelBoard(page)
  await expect(page.locator('.overlay.show')).toContainText('Genel skor')
  expect(errors).toEqual([])
  await ctx.close()
})

test('E-16 Telefon 4 kişi takımlı: çatallı tahta çakışmasız ve doğru yönde, tur biter', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } })
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await createTelefon(page, 4)
  await expect(page.locator('.room .rlevel')).toHaveText('Telefon · 35 nokaut: Açık · Dominant eşiği 225')
  await page.click('.room button.start')
  await expect.poll(async () => (await model(page)).screen).toBe('game')
  // her hamleden sonra tahtayı denetle (kollar açıldıkça)
  for (let i = 0; i < 900; i++) {
    const m = await model(page)
    if (m.roundOver) break
    if (await playOne(page, 'tap')) await checkTelBoard(page)
    else await page.waitForTimeout(120)
  }
  expect((await model(page)).roundOver).not.toBeNull()
  await checkTelBoard(page)
  expect(errors).toEqual([])
  await ctx.close()
})

test('E-18 Telefon birlikte atma: düğme yalnız puanlı çift grubu için çıkar, basınca çiftler tek hamlede gider', async ({ browser }) => {
  // kullanıcı (2026-12-03): uçlara uyan 2-4 çift, son toplam 5'in katıysa birlikte atılır, puan bir kez yazılır.
  // Rastgele oyunda insana bu fırsat seyrek düşer: kullanıcının gösterdiği durum istemciye verilir (sunucu kuralı
  // backend T-T9 ve T-DM18'de), düğme, etiket, iyimser hamle ve sunucuya giden `parts` denetlenir.
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } })
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const sent: string[] = []
  page.on('websocket', (ws) => ws.on('framesent', (f) => sent.push(String(f.payload))))
  await createTelefon(page, 2)
  await page.click('.room button.start')
  await expect.poll(async () => (await model(page)).screen).toBe('game')
  // gerçek oyunda sıra bana gelsin (bot açtıysa hamlesi gelmiş olur): yoksa geç gelen sunucu durumu verilen durumu ezer
  await expect.poll(async () => { const m = await model(page); return m.current === m.me && m.legal.length > 0 }).toBe(true)
  const board = [[4, 3], [3, 6], [6, 0], [0, 5], [5, 6], [6, 1]]
  const multi = { tile: [4, 4], side: 'L', to_left: true, is_pass: false, parts: [{ tile: [4, 4], side: 'L' }, { tile: [1, 1], side: 'R' }] }
  const single = (tile: number[], side: string) => ({ tile, side, to_left: side === 'L', is_pass: false })
  const feed = (legal: unknown[]) => page.evaluate(({ board, legal }) => {
    const d = (window as unknown as { __domino: { model: { your_index?: number; me: number }; feed: (m: unknown) => void } }).__domino
    d.feed({ type: 'game_state', game: 'telefon', num_players: 2, teams: false, draw: 2, board, arms: { up: [], down: [] }, spinner: -1,
      spinner_open: false, ends: { L: 4, R: 1 }, your_hand: [[1, 1], [1, 2], [2, 5], [4, 4], [4, 5], [6, 6]], your_index: d.model.me,
      current_player: d.model.me, is_your_turn: true, legal_moves: legal, left_val: 4, right_val: 1, hand_sizes: [6, 5], pass_count: 0,
      is_game_over: false, team_scores: [0, 0], players: {}, missing_numbers: [], boneyard_size: 4, must_draw: false,
      match: { score: [0, 0], pending: [0, 0], unlocked: [true, true], round_no: 1, target: 365 } })
  }, { board, legal })
  // birlikte atma yokken düğme de yok
  await feed([single([1, 1], 'R'), single([4, 4], 'L')])
  await expect(page.locator('.together')).not.toHaveClass(/show/)
  await feed([single([1, 1], 'R'), single([1, 2], 'R'), single([4, 4], 'L'), single([4, 5], 'L'), multi])
  await expect(page.locator('.together.show .tgbtn')).toHaveCount(1)
  await expect(page.locator('.together.show .tgbtn')).toHaveText('4|4 + 1|1 birlikte at · +10')
  // bildirimle çakışmaz
  const [tb, tt] = [await page.locator('.together .tgbtn').boundingBox(), await page.locator('.toast').boundingBox()]
  if (tb && tt) expect(tb.y + tb.height <= tt.y || tt.y + tt.height <= tb.y).toBe(true)
  await page.screenshot({ path: 'test-results/E-18-birlikte-at.png' })
  // tıklama ve iyimser hamle aynı adımda okunur: gerçek oyunda bu hamle geçersiz, sunucunun yanıtı onu geri alır
  const after = await page.evaluate(() => {
    ;(document.querySelector('.together.show .tgbtn') as HTMLElement).click()
    const m = (window as unknown as { __domino: { model: { legal: unknown[]; board: unknown[]; hand: unknown[] } } }).__domino.model
    return { legal: m.legal.length, board: m.board.length, hand: m.hand.length }
  })
  expect(after).toEqual({ legal: 0, board: 8, hand: 4 })                 // iki çift birlikte tahtada, elden çıktı
  await expect.poll(() => sent.find((x) => x.includes('"parts"')) ?? '').toContain('"type":"move"')
  const msg = JSON.parse(sent.find((x) => x.includes('"parts"'))!)
  expect(msg.parts).toEqual([{ tile: [4, 4], side: 'L' }, { tile: [1, 1], side: 'R' }])
  expect(errors).toEqual([])
  await ctx.close()
})
