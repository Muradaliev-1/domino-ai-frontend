// Telefon (365) masası (F-07): saf tahta mantığı (sunucudaki domino/telefon.py TelBoard'un aynısı, yalnız gösterim için).
// Ana sıra soldan sağa yönlü taşlar; çatal ("telefon") iki yanı ilk kapanan çifttir (masaya ilk gelen olmayabilir);
// o andan sonra yukarı (U) ve aşağı (D) kolları da açılır; kollardaki taşlar çataldan dışa doğru yönlüdür (a = içteki uç).

import { isDouble, type Side, type Tile } from './protocol'

export interface TelState {
  line: Tile[]
  up: Tile[]
  down: Tile[]
  spin: number // çatalın ana sıradaki yeri; iki yanı kapanana dek -1
}

export const emptyTel = (): TelState => ({ line: [], up: [], down: [], spin: -1 })

export const spinnerOpen = (s: TelState) => s.spin > 0 && s.spin < s.line.length - 1

export function endOf(s: TelState, side: Side): number {
  if (side === 'L') return s.line[0][0]
  if (side === 'R') return s.line[s.line.length - 1][1]
  const arm = side === 'U' ? s.up : s.down
  return arm.length ? arm[arm.length - 1][1] : s.line[s.spin][0]
}

export function openSides(s: TelState): Side[] {
  if (!s.line.length) return []
  return spinnerOpen(s) ? ['L', 'R', 'U', 'D'] : ['L', 'R']
}

/** Taşı kola koy: yeni durum ve taşın yeri (hangi dizide, kaçıncı). Yasallığı sunucu denetler. */
export function placeTel(s: TelState, tile: Tile, side: Side): { state: TelState; arm: 'line' | 'up' | 'down'; index: number } {
  const [a, b] = tile
  const line = [...s.line]
  const up = [...s.up]
  const down = [...s.down]
  let spin = s.spin
  if (!line.length) {
    line.push([a, b])
    return { state: { line, up, down, spin }, arm: 'line', index: 0 }
  }
  const v = endOf(s, side)
  if (side === 'L') {
    const closes = spin < 0 && line.length > 1 && isDouble(line[0])
    line.unshift(b === v ? [a, b] : [b, a])
    if (spin >= 0) spin += 1
    else if (closes) spin = 1
    return { state: { line, up, down, spin }, arm: 'line', index: 0 }
  }
  if (side === 'R') {
    const closes = spin < 0 && line.length > 1 && isDouble(line[line.length - 1])
    line.push(a === v ? [a, b] : [b, a])
    if (closes) spin = line.length - 2
    return { state: { line, up, down, spin }, arm: 'line', index: line.length - 1 }
  }
  const arm = side === 'U' ? up : down
  arm.push(a === v ? [a, b] : [b, a])
  return { state: { line, up, down, spin }, arm: side === 'U' ? 'up' : 'down', index: arm.length - 1 }
}

/** Uç toplamı (puan kuralı): kol ucundaki çift iki kez; açık çatalın boş kolu 0; masada tek taş: yalnız 5|5 ve 5|0. */
export function endsSum(s: TelState): number {
  if (!s.line.length) return 0
  if (s.line.length === 1) {
    const [a, b] = s.line[0]
    const k = `${Math.min(a, b)}${Math.max(a, b)}`
    return k === '55' ? 10 : k === '05' ? 5 : 0
  }
  const val = (t: Tile, v: number) => (isDouble(t) ? 2 * v : v)
  let sum = val(s.line[0], s.line[0][0]) + val(s.line[s.line.length - 1], s.line[s.line.length - 1][1])
  if (spinnerOpen(s)) for (const arm of [s.up, s.down]) if (arm.length) sum += val(arm[arm.length - 1], arm[arm.length - 1][1])
  return sum
}
