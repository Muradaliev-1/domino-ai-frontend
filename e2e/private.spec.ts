import { expect, test, type Page } from '@playwright/test'
import { model, playRound, openDomino } from './helpers'

// F-02 özel masa: masa kur, davet bağlantısıyla katıl, koltuk seç, boş koltuğu bota ver, kurucu başlatır

interface Lobby { code: string; your_seat: number | null; is_host: boolean; seats: { seat: number; name: string | null; bot: boolean }[] }
const lobby = async (p: Page) => ((await model(p)) as unknown as { lobby: Lobby | null }).lobby

function watchErrors(p: Page, errors: string[]) {
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
}

test('E-9 masa kur (4 kişi): davet bağlantısı, koltuk seçimi, bota ver, başlat; arkadaş rakip takımda, tur biter', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } })
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'])
  const a = await ctx.newPage()
  const b = await ctx.newPage()
  const errors: string[] = []
  watchErrors(a, errors)
  watchErrors(b, errors)
  await openDomino(a)
  await a.fill('input.name', 'Ayla')
  await a.click('button.create-open')
  // F-06'nın yeri: yalnız motorda olan modlar açık
  await expect(a.locator('.setup .chip', { hasText: 'Telefon' })).toBeEnabled()        // F-07 (Ü2)
  await expect(a.locator('.setup .chip', { hasText: 'Takımsız' })).toBeEnabled()     // F-08 (Ü2)
  // A-12 yapay zekâ seviyesi: varsayılan Zor, 2 kişide kapalı, Orta (eğitilmiş ağ) seçilir
  await expect(a.locator('.setup .chip.level.on')).toHaveText('Zor')
  await a.locator('.setup .chip', { hasText: '2 kişi' }).click()
  await expect(a.locator('.setup .chip.level').first()).toBeDisabled()
  await a.locator('.setup .chip', { hasText: '4 kişi' }).click()
  await a.locator('.setup .chip.level[data-level="orta"]').click()
  await expect(a.locator('.setup .lvnote')).toContainText('eğitilmiş')
  await a.click('button.create')
  await expect(a.locator('.room')).toBeVisible()
  await expect.poll(async () => ((await lobby(a)) as unknown as { level: string } | null)?.level).toBe('orta')
  await expect(a.locator('.room .rlevel')).toHaveText('Yapay zekâ: Orta')
  await expect.poll(async () => (await lobby(a))?.code ?? '').toMatch(/^[A-Z2-9]{5}$/)
  const code = (await lobby(a))!.code
  await expect(a.locator('.roomcode')).toHaveText(code)
  expect(new URL(a.url()).searchParams.get('oda')).toBe(code)          // adres çubuğu = davet bağlantısı
  await a.click('button.share')
  const link = await a.evaluate(() => navigator.clipboard.readText())
  expect(new URL(link).searchParams.get('oda')).toBe(code)
  await expect(a.locator('.room button.start')).toBeVisible()

  // arkadaş bağlantıyla gelir: kod yazılı, Katıl → önce partner koltuğu
  await b.goto(link.replace(/^https?:\/\/[^/]+/, ''))
  await expect(b.locator('.lobby .invite')).toContainText(code)
  await b.fill('input.name', 'Bora')
  await b.click('button.join')
  await expect(b.locator('.room')).toBeVisible()
  await expect.poll(async () => (await lobby(b))?.your_seat).toBe(2)
  await expect(b.locator('.room button.start')).toBeHidden()            // başlatmak kurucunun işi
  // Bora rakip takıma geçer (koltuk 1, Ayla'nın solu)
  await b.locator('.rseat.free[data-seat="1"]').click()
  await expect.poll(async () => (await lobby(a))?.seats[1].name).toBe('Bora')
  // Ayla 3. koltuğu bota verir, 2. koltuk boş kalır (başlayınca bot)
  await a.locator('.rseat[data-seat="3"] .tog').click()
  await expect.poll(async () => (await lobby(b))?.seats[3].bot).toBe(true)
  await a.click('.room button.start')
  for (const p of [a, b]) await expect.poll(async () => (await model(p)).screen).toBe('game')
  const ma = (await model(a)) as unknown as { me: number; bots: number[]; names: Record<number, string> }
  const mb = (await model(b)) as unknown as { me: number; bots: number[] }
  expect(ma.me).toBe(0)
  expect(mb.me).toBe(1)
  expect(ma.bots).toEqual([2, 3])
  expect(ma.names[1]).toBe('Bora')
  // Ayla'nın ekranında Bora solda (göreli koltuk 1) ve adıyla; HUD'da rakip 'Rakip'
  await expect(a.locator('.seat.rel1 .nm')).toHaveText('Bora')
  await expect(a.locator('.hud .team.b .lbl')).toHaveText('Rakip')
  await expect(b.locator('.seat.rel3 .nm')).toHaveText('Ayla')
  await playRound(a, b, 'tap')
  for (const p of [a, b]) await expect(p.locator('.overlay.show .card')).toBeVisible()
  const ra = (await model(a)).roundOver!
  const rb = (await model(b)).roundOver!
  expect(ra.hands).toEqual(rb.hands)
  // iki taraf da sonucu kendi takımına göre görür: biri kazandıysa öbürü kaybetti
  const wa = await a.locator('.overlay .card').getAttribute('class')
  const wb = await b.locator('.overlay .card').getAttribute('class')
  if (wa!.includes('win')) expect(wb).toContain('lose')
  if (wa!.includes('lose')) expect(wb).toContain('win')
  expect(errors).toEqual([])
  await ctx.close()
})

test('E-10 yanlış kod: lobide hata; 2 kişilik masada iki insan oynar', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const a = await ctx.newPage()
  const b = await ctx.newPage()
  const errors: string[] = []
  watchErrors(a, errors)
  await a.goto('/?oda=ZZZZZ')
  await a.fill('input.name', 'Ayla')
  await a.press('input.name', 'Enter')                                  // davetle gelende Enter masaya katılır
  await expect(a.locator('.lobby .err')).toHaveText('Bu kodla masa bulunamadı.')
  expect((await model(a)).screen).toBe('lobby')
  // 2 kişilik masa
  await a.click('button.create-open')
  await a.locator('.setup .chip', { hasText: '2 kişi' }).click()
  await a.click('button.create')
  await expect.poll(async () => (await lobby(a))?.code ?? '').toMatch(/^[A-Z2-9]{5}$/)
  const code = (await lobby(a))!.code
  await openDomino(b)
  await b.fill('input.name', 'Bora')
  await b.fill('input.code', code.toLowerCase())
  await b.click('button.join')
  await expect.poll(async () => (await lobby(a))?.seats[1].name).toBe('Bora')
  await a.click('.room button.start')
  for (const p of [a, b]) await expect.poll(async () => (await model(p)).screen).toBe('game')
  expect(((await model(a)) as unknown as { bots: number[] }).bots).toEqual([])
  await expect(a.locator('.seat.rel2 .nm')).toHaveText('Bora')
  await expect(a.locator('.hud .team.b .lbl')).toHaveText('Bora')
  await playRound(a, b, 'tap')
  await expect(a.locator('.overlay.show .card')).toBeVisible()
  expect(((await model(a)) as unknown as { roundOver: { hands: unknown[] } }).roundOver.hands).toHaveLength(2)
  expect(errors).toEqual([])
  await ctx.close()
})

test('E-17 sunucu yanıt vermezken masa kurma sessiz kalmaz: lobide bağlanıyor bildirimi, düğme kilitli', async ({ browser }) => {
  // kullanıcı (2026-12-03): uyuyan sunucuda "Masayı kur"a basınca hiçbir şey olmuyor sanıldı
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } })
  const a = await ctx.newPage()
  await openDomino(a, '/?ws=ws://127.0.0.1:9/ws')          // ulaşılamayan sunucu: bağlantı hep yeniden denenir
  await expect(a.locator('.lobbynet')).not.toHaveClass(/show/)
  await a.fill('input.name', 'Ayla')
  await a.click('button.create-open')
  await a.locator('.setup .chip', { hasText: 'Telefon' }).click()
  await a.click('button.create')
  await expect(a.locator('.lobbynet.show')).toContainText('Sunucuya bağlanılıyor')
  await expect(a.locator('button.create')).toBeDisabled()
  await expect(a.locator('button.create')).toHaveText('Bağlantı kuruluyor…')
  await ctx.close()
})
