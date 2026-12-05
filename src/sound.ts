// Ü2 sesler: dosya yok, WebAudio ile kısa sentez (lisans ve indirme yükü yok).
// Tarayıcı sesi ilk kullanıcı dokunuşundan sonra açar: bağlam ilk çalmada kurulur, askıdaysa sürdürülür.

import type { Cue } from './cues'

let ctx: AudioContext | null = null
/** testler için: çalınan son işaretler (ses kartı olmasa da) */
export const played: Cue[] = []

function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return null
      ctx = new AC()
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined)
    return ctx
  } catch {
    return null
  }
}

/** Kısa ton: frekans, süre (sn), başlangıç gecikmesi, dalga, ses düzeyi. */
function tone(a: AudioContext, f: number, dur: number, at = 0, type: OscillatorType = 'sine', vol = 0.15, fEnd?: number) {
  const t0 = a.currentTime + at
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(f, t0)
  if (fEnd) o.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  o.connect(g).connect(a.destination)
  o.start(t0)
  o.stop(t0 + dur + 0.02)
}

/** Taş sesi: kısa gürültü patlaması, bant geçiren süzgeçle "tık". */
function click(a: AudioContext, at = 0, freq = 1800, vol = 0.5) {
  const t0 = a.currentTime + at
  const n = Math.floor(a.sampleRate * 0.04)
  const buf = a.createBuffer(1, n, a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4)
  const src = a.createBufferSource()
  src.buffer = buf
  const bp = a.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = freq
  bp.Q.value = 1.2
  const g = a.createGain()
  g.gain.value = vol
  src.connect(bp).connect(g).connect(a.destination)
  src.start(t0)
}

export function playCue(c: Cue) {
  played.push(c)
  if (played.length > 30) played.shift()
  const a = audio()
  if (!a) return
  switch (c) {
    case 'place': click(a); break
    case 'pass': tone(a, 220, 0.12, 0, 'triangle', 0.08, 180); break
    case 'draw': click(a, 0, 1100, 0.35); click(a, 0.07, 1300, 0.3); break
    case 'points': tone(a, 880, 0.12, 0.04, 'sine', 0.12); tone(a, 1320, 0.18, 0.12, 'sine', 0.12); break
    case 'turn': tone(a, 660, 0.14, 0, 'sine', 0.08); break
    case 'win': [523, 659, 784].forEach((f, i) => tone(a, f, 0.22, i * 0.11, 'triangle', 0.12)); break
    case 'lose': [392, 330].forEach((f, i) => tone(a, f, 0.26, i * 0.14, 'triangle', 0.1)); break
  }
}

/** Ses izni: ilk kullanıcı dokunuşunda bağlamı aç (iOS/Chrome otomatik çalma kuralı). */
export function unlockOnGesture() {
  const go = () => { audio(); window.removeEventListener('pointerdown', go) }
  window.addEventListener('pointerdown', go)
}
