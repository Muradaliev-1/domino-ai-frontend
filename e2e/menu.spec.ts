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
