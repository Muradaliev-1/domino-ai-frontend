import { expect, test } from '@playwright/test'
import { model, playRound, openDomino } from './helpers'

// A-12 otomatik 4 kişilik oda: ana kartta yapay zekâ seviyesi; aynı seviyeyi seçenler eşleşir, seçim hatırlanır

test('E-11 Oyna (4 kişi) seviyeyle: farklı seviye eşleşmez, aynı seviye eşleşir, tur biter', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } })
  const a = await ctx.newPage()
  const b = await ctx.newPage()
  const errors: string[] = []
  for (const p of [a, b]) {
    p.on('pageerror', (e) => errors.push(String(e)))
    p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  }
  await openDomino(a)
  await expect(a.locator('.qlevel .chip.on')).toHaveText('Zor')          // varsayılan
  await a.fill('input.name', 'Ayla')
  await a.locator('.qlevel .chip[data-level="orta"]').click()
  await expect(a.locator('.lobby form .lvnote')).toContainText('eğitilmiş')
  await a.click('button.primary')
  await expect(a.locator('.waiting')).toBeVisible()
  await expect(a.locator('.waiting .wlevel')).toHaveText('Yapay zekâ: Orta')
  // Bora Usta seçer: Ayla'nın odasına düşmez, kendisi bekler
  await openDomino(b)
  await expect(b.locator('.qlevel .chip.on')).toHaveText('Orta')         // aynı tarayıcıda son seçim hatırlanır
  await b.fill('input.name', 'Bora')
  await b.locator('.qlevel .chip[data-level="usta"]').click()
  await b.click('button.primary')
  await expect(b.locator('.waiting .wlevel')).toHaveText('Yapay zekâ: Usta')
  expect((await model(a)).screen).toBe('waiting')
  // Bora vazgeçip Orta seçer: eşleşir
  await b.locator('.waiting button.secondary').click()
  await expect(b.locator('.lobby')).toBeVisible()
  await b.locator('.qlevel .chip[data-level="orta"]').click()
  await b.click('button.primary')
  for (const p of [a, b]) await expect.poll(async () => (await model(p)).screen).toBe('game')
  for (const p of [a, b]) expect(((await model(p)) as unknown as { level: string }).level).toBe('orta')
  await playRound(a, b, 'tap')
  for (const p of [a, b]) await expect(p.locator('.overlay.show .card')).toBeVisible()
  expect(errors).toEqual([])
  await ctx.close()
})
