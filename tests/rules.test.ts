import { describe, expect, it } from 'vitest'
import { RULES } from '../src/rules'

// Ü2 kurallar ekranı: üç dil aynı yapıda, aynı sayılarla; kaynak belgedeki (04, tez 03) temel değerler metinde

const nums = (s: string) => [...new Set(s.match(/\d+(\|\d+)?/g) ?? [])].sort()

describe('TR-1 kurallar metni', () => {
  it('her dilde iki tür, aynı bölüm ve madde sayısı, maddelerde aynı sayılar', () => {
    for (const g of ['101', 'telefon'] as const) {
      const base = RULES.tr[g]
      expect(base.length).toBeGreaterThan(3)
      for (const l of ['az', 'ru'] as const) {
        const other = RULES[l][g]
        expect(other.map((s) => s.items.length), `${l} ${g}`).toEqual(base.map((s) => s.items.length))
        base.forEach((sec, i) => sec.items.forEach((it, j) => {
          expect(nums(other[i].items[j]), `${l} ${g} ${i}.${j}: ${other[i].items[j]}`).toEqual(nums(it))
          expect(other[i].items[j].trim().length).toBeGreaterThan(10)
        }))
      }
    }
  })

  it('temel değerler: 101, 13 eşiği, 0|0 = 10, 365, 35, dominant 225, açılış 5|5 ve 5|0, birlikte atma örneği', () => {
    const t101 = RULES.tr['101'].flatMap((s) => s.items).join('\n')
    const tel = RULES.tr.telefon.flatMap((s) => s.items).join('\n')
    expect(t101).toMatch(/101 puana ilk ulaşan/)
    expect(t101).toMatch(/en az 13/)
    expect(t101).toMatch(/0\|0, 10 sayılır/)
    expect(t101).toMatch(/1\|1 sahibi 1\|1 ile açar/)
    expect(tel).toMatch(/İlk 365'e ulaşan/)
    expect(tel).toMatch(/5'in katıysa/)
    expect(tel).toMatch(/5\|5 \(10\) ve 5\|0 \(5\)/)
    expect(tel).toMatch(/İki yanı ilk kapanan çift telefon/)
    expect(tel).toMatch(/225/)
    expect(tel).toMatch(/13 eşiği yok/)
    expect(tel).toMatch(/4\|4 ve 1\|1.*10/)
    expect(t101).not.toMatch(/365/)
  })
})
