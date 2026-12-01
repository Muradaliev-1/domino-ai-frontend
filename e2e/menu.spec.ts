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
