import { expect, test } from '@playwright/test'
import { model } from './helpers'

// Ü1 ana menü ve dil: oyun kartları, domino menüsüne giriş/dönüş, dil değişimi kalıcı, oyun ekranı seçilen dilde

test('E-12 ana menü: Domino açık, diğerleri yakında; dil RU/AZ seçilir, hatırlanır; oyun RU metinlerle başlar', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const p = await ctx.newPage()
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await p.goto('/')
  await expect(p.locator('.home h1')).toHaveText('Oyunlar')               // tarayıcı dili tr-TR
  await expect(p.locator('input.name')).toBeHidden()
  await expect(p.locator('.home .game.soon')).toHaveCount(3)
  for (const g of await p.locator('.home .game.soon').all()) await expect(g).toBeDisabled()
  await expect(p.locator('.langs .chip.on')).toHaveText('TR')
  // domino menüsü ve geri
  await p.locator('.home .game.open').click()
  await expect(p.locator('input.name')).toBeVisible()
  await p.reload()                                                         // menü seçimi sekmede kalır
  await expect(p.locator('input.name')).toBeVisible()
  await p.locator('.tohome').click()
  await expect(p.locator('.home')).toBeVisible()
  // Rusça: sayfa yenilenir, seçim kalıcı
  await p.locator('.langs .chip[data-lang="ru"]').click()
  await expect(p.locator('.home h1')).toHaveText('Игры')
  await expect.poll(() => p.evaluate(() => document.documentElement.lang)).toBe('ru')
  await p.goto('/')
  await expect(p.locator('.home h1')).toHaveText('Игры')
  await p.locator('.home .game.open').click()
  await expect(p.locator('button.duo')).toHaveText('Против бота (2 игрока)')
  await p.fill('input.name', 'Тест')
  await p.locator('button.duo').click()
  await expect.poll(async () => (await model(p)).screen).toBe('game')
  await expect(p.locator('.hud .team.b .lbl')).toHaveText('Бот')
  await expect.poll(async () => (await model(p)).notice ?? '').toMatch(/^Раунд 1: начинает /)
  // Azərbaycanca
  await p.evaluate(() => window.localStorage.setItem('domino.lang', 'az'))
  await p.reload()
  await expect(p.locator('.hud .team.a .lbl')).toHaveText('Sən')         // yenilemede masaya döner, AZ metin
  expect(errors).toEqual([])
  await ctx.close()
})

test('E-19 kurallar ekranı: domino menüsünden açılır, 101 ve Telefon sekmeleri, ✕/Esc/dış tık kapatır; telefonda sığar ve kayar; RU metni', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 700 } })
  const p = await ctx.newPage()
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(String(e)))
  await p.goto('/')
  await p.locator('.home .game.open').click()
  const dlg = p.locator('.rules')
  await expect(dlg).not.toHaveClass(/show/)
  await p.locator('.rulesbtn').click()
  await expect(dlg).toHaveClass(/show/)
  await expect(dlg).toHaveCSS('opacity', '1')
  await expect(dlg.locator('h2')).toHaveText('Oyun kuralları')
  await expect(dlg.locator('.rulestabs .chip.on')).toHaveText('101')
  await expect(dlg.locator('.rulesbody')).toContainText('101 puana ilk ulaşan')
  await expect(dlg.locator('.rulesbody')).not.toContainText('365')
  // kart ekrana sığar, gövde kayar
  const box = await dlg.locator('.rulescard').boundingBox()
  expect(box!.y).toBeGreaterThanOrEqual(0)
  expect(box!.y + box!.height).toBeLessThanOrEqual(700)
  expect(box!.x + box!.width).toBeLessThanOrEqual(390)
  expect(await dlg.locator('.rulesbody').evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true)
  await p.screenshot({ path: 'test-results/E-19-kurallar-101.png' })
  await dlg.locator('.rulestabs .chip[data-game="telefon"]').click()
  await expect(dlg.locator('.rulestabs .chip.on')).toHaveText('Telefon')
  await expect(dlg.locator('.rulesbody')).toContainText("İlk 365'e ulaşan")
  await expect(dlg.locator('.rulesbody')).toContainText('birlikte')
  await p.screenshot({ path: 'test-results/E-19-kurallar-telefon.png' })
  await dlg.locator('.rulesclose').click()
  await expect(dlg).not.toHaveClass(/show/)
  await expect(p.locator('input.name')).toBeVisible()
  // yeniden açınca son sekme; Esc ve dış tık kapatır
  await p.locator('.rulesbtn').click()
  await expect(dlg.locator('.rulestabs .chip.on')).toHaveText('Telefon')
  await p.keyboard.press('Escape')
  await expect(dlg).not.toHaveClass(/show/)
  await p.locator('.rulesbtn').click()
  await p.mouse.click(5, 5)
  await expect(dlg).not.toHaveClass(/show/)
  // Rusça
  await p.locator('.tohome').click()
  await p.locator('.langs .chip[data-lang="ru"]').click()
  await expect(p.locator('.home h1')).toHaveText('Игры')
  await p.locator('.home .game.open').click()
  await expect(p.locator('.rulesbtn')).toHaveText('Правила')
  await p.locator('.rulesbtn').click()
  await expect(dlg.locator('.rulesbody')).toContainText('Матч выигрывает сторона, первой набравшая 101')
  expect(errors).toEqual([])
  await ctx.close()
})

test('E-20 istatistik: boşken not; maç sonu sayılır (aynı maç bir kez), türler ayrı, yenilemede kalır, menüde görünür', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const p = await ctx.newPage()
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(String(e)))
  await p.goto('/')
  await p.locator('.home .game.open').click()
  const box = p.locator('.lobby form.card .stats')
  await expect(box).toBeVisible()
  await expect(box).toContainText('Henüz biten maç yok')
  // sunucusuz: istemciye masa ve maç sonu verilir (sunucuya bir şey gitmez)
  const over = (o: Record<string, unknown>) => ({
    type: 'game_over', team_a_score: 30, team_b_score: 0, winner: 'Maç bitti', hands: [[], [], [], []], reason: 'out',
    round_winner_team: 0, match: { score: [105, 40], pending: [0, 0], unlocked: [true, true], round_no: 6, target: 101 },
    match_winner: 0, round_no: 6, ...o,
  })
  await p.evaluate(() => (window as any).__domino.feed({ type: 'joined', room_id: 'R1', slot: 0, seat: 0, num_players: 4, resumed: false, message: '' }))
  await p.evaluate((m) => (window as any).__domino.feed(m), over({}))
  await p.evaluate((m) => (window as any).__domino.feed(m), over({}))                  // yeniden gelen aynı maç sonu
  await p.evaluate((m) => (window as any).__domino.feed(m), over({ game: 'telefon', match_winner: 1, match: { score: [370, 200], pending: [0, 0], unlocked: [true, true], round_no: 9, target: 365 }, round_no: 9 }))
  await p.evaluate((m) => (window as any).__domino.feed(m), over({ match_winner: null, team_a_score: 12, round_no: 7 }))  // maç sürüyor: sayılmaz
  expect(await p.evaluate(() => (window as any).__domino.stats().games)).toEqual({ '101': { played: 1, won: 1 }, telefon: { played: 1, won: 0 } })
  await p.reload()
  await expect(box).toBeVisible()
  await expect(box.locator('.srow[data-game="101"]')).toHaveText(/101\s*1 maç · 1 galibiyet · %100/)
  await expect(box.locator('.srow[data-game="telefon"]')).toHaveText(/Telefon\s*1 maç · 0 galibiyet · %0/)
  await p.screenshot({ path: 'test-results/E-20-istatistik.png' })
  expect(errors).toEqual([])
  await ctx.close()
})

test('E-21 ayarlar: ses ve titreşim düğmeleri (varsayılan açık, kalıcı); kapalıyken ses/titreşim yok; bota karşı gerçek oyunda sesler çalar', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const p = await ctx.newPage()
  await p.addInitScript(() => {
    const w = window as any
    w.__vib = []
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (ms: number) => { w.__vib.push(ms); return true } })
  })
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(String(e)))
  await p.goto('/')
  const snd = p.locator('.home .settings .chip[data-set="sound"]')
  const vib = p.locator('.home .settings .chip[data-set="vibration"]')
  await expect(snd).toHaveText('Ses')
  await expect(snd).toHaveAttribute('aria-pressed', 'true')
  await expect(vib).toHaveAttribute('aria-pressed', 'true')
  const played = () => p.evaluate(() => [...(window as any).__domino.played])
  const vibs = () => p.evaluate(() => [...(window as any).__vib])
  const other = { type: 'agent_move', player: 1, move: { tile: [2, 3], to_left: false, is_pass: false }, board: [[2, 3]] }
  // açık: başkasının taşı ses verir
  await p.evaluate((m) => (window as any).__domino.feed(m), other)
  expect((await played()).at(-1)).toBe('place')
  // ses kapat: örnek ses yok, sonraki taş sessiz; titreşim kapat; yenilemede kalır
  await snd.click()
  await expect(snd).toHaveAttribute('aria-pressed', 'false')
  const n = (await played()).length
  await p.evaluate((m) => (window as any).__domino.feed(m), other)
  expect((await played()).length).toBe(n)
  await vib.click()
  await expect(vib).toHaveAttribute('aria-pressed', 'false')
  await p.reload()
  await expect(snd).toHaveAttribute('aria-pressed', 'false')
  await expect(vib).toHaveAttribute('aria-pressed', 'false')
  expect(await p.evaluate(() => (window as any).__domino.settings())).toEqual({ sound: false, vibration: false })
  // kapalıyken sıra bana gelince titreşim yok
  await p.evaluate(() => { (window as any).__vib = [] })
  await p.evaluate((m) => (window as any).__domino.feed(m), { type: 'joined', room_id: 'R9', slot: 0, seat: 0, num_players: 2, resumed: false, message: '', waiting: false })
  await p.evaluate((m) => (window as any).__domino.feed(m), { type: 'game_started', message: '', players: { 0: 'A' } })
  await p.evaluate((m) => (window as any).__domino.feed(m), {
    type: 'game_state', board: [], your_hand: [[1, 1]], your_index: 0, current_player: 0, is_your_turn: true,
    legal_moves: [{ tile: [1, 1], to_left: false, is_pass: false }], left_val: -1, right_val: -1, hand_sizes: [1, 7],
    pass_count: 0, is_game_over: false, team_scores: [0, 0], players: { 0: 'A' }, missing_numbers: [],
    match: { score: [0, 0], pending: [0, 0], unlocked: [false, false], round_no: 1, target: 101 }, num_players: 2,
  })
  expect(await vibs()).toEqual([])
  // ikisini aç: açınca kısa örnek ses ve titreşim
  await p.goto('/')
  await snd.click()
  await vib.click()
  expect((await played()).at(-1)).toBe('place')
  expect((await vibs()).length).toBeGreaterThan(0)
  // gerçek oyun (bota karşı 2 kişi): sıra sesi ya da taş sesi sunucu mesajlarından gelir
  await p.locator('.home .game.open').click()
  await p.locator('input.name').fill('Ses')
  const k = (await played()).length
  await p.locator('button.duo').click()
  await expect.poll(async () => (await played()).slice(k).some((c: string) => c === 'turn' || c === 'place'), { timeout: 30_000 }).toBe(true)
  expect(errors).toEqual([])
  await ctx.close()
})

test('E-22 profil ve arkadaşlar: iki cihaz profil açar, kodla arkadaş olur (iki yönlü), hatalı/kendi kodu uyarır, yenilemede kalır, çıkarma iki yönden', async ({ browser }) => {
  const errors: string[] = []
  const open = async (w: number, h: number) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } })
    const p = await ctx.newPage()
    p.on('pageerror', (e) => errors.push(String(e)))
    p.on('dialog', (d) => d.accept())
    await p.goto('/')
    return { ctx, p }
  }
  const A = await open(390, 700)
  const B = await open(1280, 760)
  const profile = async (p: import('@playwright/test').Page, name: string) => {
    await p.locator('.home .acctbtn').click()
    await expect(p.locator('.acct')).toHaveClass(/show/)
    await expect(p.locator('.acct .acctcreate')).toBeVisible()
    await p.locator('.acct .acctname').fill(name)
    await p.locator('.acct .acctcreate').click()
    await expect(p.locator('.acct .acctmyname')).toHaveText(name)
    await expect(p.locator('.acct .acctnone')).toBeVisible()
    return (await p.locator('.acct .acctcode').textContent())!.trim()
  }
  // boş ad uyarır
  await A.p.locator('.home .acctbtn').click()
  await A.p.locator('.acct .acctname').fill('   ')
  await A.p.locator('.acct .acctcreate').click()
  await expect(A.p.locator('.acct .err')).toHaveText('Ad 1-20 karakter olmalı.')
  await A.p.locator('.acct .rulesclose').first().click()
  const codeA = await profile(A.p, 'Ali')
  const codeB = await profile(B.p, 'Banu')
  expect(codeA).toMatch(/^[A-Z2-9]{6}$/)
  expect(codeA).not.toBe(codeB)
  // hatalı ve kendi kodu
  await B.p.locator('.acct .acctadd').fill('ZZZZZZ')
  await B.p.locator('.acct .acctaddbtn').click()
  await expect(B.p.locator('.acct .err')).toHaveText('Bu kodla kimse yok.')
  await B.p.locator('.acct .acctadd').fill(codeB)
  await B.p.locator('.acct .acctaddbtn').click()
  await expect(B.p.locator('.acct .err')).toHaveText('Bu senin kendi kodun.')
  // küçük harfle yazılsa da büyür; Enter ekler
  await B.p.locator('.acct .acctadd').fill(codeA.toLowerCase())
  await expect(B.p.locator('.acct .acctadd')).toHaveValue(codeA)
  await B.p.locator('.acct .acctadd').press('Enter')
  await expect(B.p.locator('.acct .acctfriend .fname')).toHaveText(['Ali'])
  // öbür taraf: pencereyi yeniden açınca Banu listede (iki yönlü); yenilemede profil kalır
  await A.p.reload()
  await A.p.locator('.home .acctbtn').click()
  await expect(A.p.locator('.acct .acctmyname')).toHaveText('Ali')
  await expect(A.p.locator('.acct .acctfriend .fname')).toHaveText(['Banu'])
  await expect(A.p.locator('.acct .acctfriend')).toHaveAttribute('data-code', codeB)
  // telefonda pencere ekrana sığar
  const box = await A.p.locator('.acct .rulescard').boundingBox()
  expect(box!.y).toBeGreaterThanOrEqual(0)
  expect(box!.y + box!.height).toBeLessThanOrEqual(700)
  await expect(A.p.locator('.acct')).toHaveCSS('opacity', '1')
  await A.p.locator('.acct .rulescard').screenshot({ path: test.info().outputPath('acct-phone.png') })
  // çıkarma (onaylı) iki yönden
  await A.p.locator('.acct .acctrm').click()
  await expect(A.p.locator('.acct .acctnone')).toBeVisible()
  await B.p.locator('.acct .rulesclose').first().click()
  await B.p.locator('.home .acctbtn').click()
  await expect(B.p.locator('.acct .acctnone')).toBeVisible()
  // profil adı domino menüsündeki ad kutusunu doldurur
  await A.p.keyboard.press('Escape')
  await expect(A.p.locator('.acct')).not.toHaveClass(/show/)
  await A.p.locator('.home .game.open').click()
  await expect(A.p.locator('input.name')).toHaveValue('Ali')
  expect(errors).toEqual([])
  await A.ctx.close()
  await B.ctx.close()
})

test('E-23 masaya çağırma (A-19): arkadaşın çevrimiçi noktası, lobide Çağır, öbür cihazda Katıl ile aynı masaya oturur, çıkınca çevrimdışı', async ({ browser }) => {
  const errors: string[] = []
  const open = async (w: number, h: number) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } })
    const p = await ctx.newPage()
    p.on('pageerror', (e) => errors.push(String(e)))
    await p.goto('/')
    return { ctx, p }
  }
  const A = await open(1280, 760)
  const B = await open(390, 700)
  const profile = async (p: import('@playwright/test').Page, name: string) => {
    await p.locator('.home .acctbtn').click()
    await p.locator('.acct .acctname').fill(name)
    await p.locator('.acct .acctcreate').click()
    await expect(p.locator('.acct .acctmyname')).toHaveText(name)
    return (await p.locator('.acct .acctcode').textContent())!.trim()
  }
  const codeA = await profile(A.p, 'Ali')
  await profile(B.p, 'Banu')
  await B.p.locator('.acct .acctadd').fill(codeA)
  await B.p.locator('.acct .acctaddbtn').click()
  await expect(B.p.locator('.acct .acctfriend .fname')).toHaveText(['Ali'])
  await expect(B.p.locator('.acct .acctfriend')).toHaveClass(/\bon\b/)               // Ali çevrimiçi
  await B.p.keyboard.press('Escape')
  // A: pencereyi yeniden açınca Banu listede ve çevrimiçi
  await A.p.keyboard.press('Escape')
  await A.p.locator('.home .acctbtn').click()
  await expect(A.p.locator('.acct .acctfriend .fname')).toHaveText(['Banu'])
  await expect(A.p.locator('.acct .acctfriend')).toHaveClass(/\bon\b/)
  await A.p.keyboard.press('Escape')
  // A masa kurar; lobide çevrimiçi arkadaşlar
  await A.p.locator('.home .game.open').click()
  await A.p.click('button.create-open')
  await A.p.click('button.create')
  await expect(A.p.locator('.room')).toBeVisible()
  await expect(A.p.locator('.roomcode')).toHaveText(/^[A-Z2-9]{5}$/)
  const table = (await A.p.locator('.roomcode').textContent())!.trim()
  await expect(A.p.locator('.roomfriends .acctfriend .fname')).toHaveText(['Banu'])
  await A.p.locator('.roomfriends .callbtn').click()
  await expect(A.p.locator('.roomfriends .callbtn')).toHaveText('Çağrıldı')
  await expect(A.p.locator('.roomfriends .callbtn')).toBeDisabled()
  await A.p.locator('.room .card').screenshot({ path: test.info().outputPath('room-friends.png') })
  // B ana menüde: çağrı kutusu, Katıl → aynı masa, profil adıyla
  await expect(B.p.locator('.invitetoast')).toHaveClass(/show/)
  await expect(B.p.locator('.invitetoast .itext')).toHaveText('Ali seni masasına çağırıyor')
  await expect(B.p.locator('.invitetoast')).toHaveCSS('opacity', '1')
  await B.p.screenshot({ path: test.info().outputPath('invite-phone.png') })
  await B.p.locator('.invitetoast .ijoin').click()
  await expect(B.p.locator('.invitetoast')).not.toHaveClass(/show/)
  await expect(B.p.locator('.room')).toBeVisible()
  await expect(B.p.locator('.roomcode')).toHaveText(table)
  await expect(A.p.locator('.rseat .nm', { hasText: 'Banu' })).toHaveCount(1)
  // B uygulamayı kapatınca A'nın listesinde çevrimiçi arkadaş kalmaz
  await B.ctx.close()
  await expect(A.p.locator('.roomfriends .acctnone')).toBeVisible({ timeout: 20_000 })
  expect(errors).toEqual([])
  await A.ctx.close()
})
