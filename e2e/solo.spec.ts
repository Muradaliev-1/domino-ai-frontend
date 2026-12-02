import { expect, test, type Page } from '@playwright/test'
import { model, openDomino, playOne } from './helpers'

// F-08 takımsız 101: 3 kişi bazarlı (tek-tek) ve 4 kişi herkes kendine; tek insan + yapay zekâlar

interface Extra { players: number; teams: boolean; boneyard: number; handSizes: number[]; match: { score: number[] } | null }
const ext = async (p: Page) => (await model(p)) as unknown as Extra

async function createSolo(page: Page, players: 3 | 4, draw?: 1 | 2) {
  await openDomino(page)
  await page.fill('input.name', 'Tek')
  await page.click('button.create-open')
  await page.locator('.setup .chip', { hasText: players === 3 ? '3 kişi' : '4 kişi' }).click()
  if (players === 4) await page.locator('.setup .chip', { hasText: 'Takımsız' }).click()
  if (draw === 1) await page.locator('.setup .chip', { hasText: 'Tek-tek' }).click()
  // takımsızda seviye yok (ajanlar 4 kişilik takımlı oyunla eğitildi)
  await expect(page.locator('.setup .chip.level').first()).toBeDisabled()
  await page.click('button.create')
  await expect(page.locator('.room')).toBeVisible()
  await expect(page.locator('.room .rlevel')).toContainText('Takımsız')
  await expect(page.locator('.room .rseat')).toHaveCount(players)
  for (const s of Array.from({ length: players - 1 }, (_, i) => i + 1)) {
    await page.locator(`.rseat[data-seat="${s}"] .tog`).click()
    await expect.poll(async () => ((await model(page)) as unknown as { lobby: { seats: { bot: boolean }[] } }).lobby.seats[s].bot).toBe(true)
  }
  await page.click('.room button.start')
  await expect.poll(async () => (await model(page)).screen).toBe('game')
}

async function playToRoundEnd(page: Page) {
  for (let i = 0; i < 900; i++) {
    const m = await model(page)
    if (m.roundOver) return m
    if (!(await playOne(page, 'tap'))) await page.waitForTimeout(120)
  }
  throw new Error('tur bitmedi')
}

test('E-13 takımsız 3 kişi (tek-tek): yan koltuklar, bazar, tur sonunda üç oyuncu', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await createSolo(page, 3, 1)
  await expect(page.locator('.room .rlevel')).toHaveCount(1)
  const m0 = await ext(page)
  expect(m0.players).toBe(3)
  expect(m0.teams).toBe(false)
  expect(m0.handSizes).toHaveLength(3)
  await expect(page.locator('.seat.rel1')).toBeVisible()
  await expect(page.locator('.seat.rel3')).toBeVisible()
  await expect(page.locator('.seat.rel2')).toBeHidden()
  await expect(page.locator('.hud .meta')).toContainText('Bazar')
  await expect(page.locator('.seat.rel1 .nm')).toHaveText('Yapay zekâ 2')
  await expect(page.locator('.seat.rel3 .nm')).toHaveText('Yapay zekâ 3')
  await playToRoundEnd(page)
  await expect(page.locator('.overlay.show .bars .row')).toHaveCount(3)
  await expect(page.locator('.overlay.show .bars .row').first().locator('.lbl')).toHaveText('Sen')
  const sc = (await ext(page)).match!.score
  expect(sc).toHaveLength(3)
  expect(errors).toEqual([])
  await ctx.close()
})

test('E-14 takımsız 4 kişi: bazar yok, renkler: yalnız ben A, tur sonunda dört oyuncu', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } })
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await createSolo(page, 4)
  const m0 = await ext(page)
  expect(m0.players).toBe(4)
  expect(m0.teams).toBe(false)
  await expect(page.locator('.hud .meta')).not.toContainText('Bazar')
  await expect(page.locator('.seat.team-a')).toHaveCount(0)            // partner yok: karşıdaki de rakip
  await expect(page.locator('.seat.rel2.team-b')).toBeVisible()
  await playToRoundEnd(page)
  await expect(page.locator('.overlay.show .bars .row')).toHaveCount(4)
  expect(errors).toEqual([])
  await ctx.close()
})
