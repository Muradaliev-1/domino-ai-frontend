import { describe, expect, it } from 'vitest'
import { isNative, shareBase, WEB_URL } from '../src/platform'

// PL-1 telefon paketi: uygulama içi tespit; davet bağlantısı uygulamada web sitesine gider

describe('PL-1 platform', () => {
  it('Capacitor yoksa ya da web platformuysa uygulama değil', () => {
    expect(isNative(undefined)).toBe(false)
    expect(isNative({})).toBe(false)
    expect(isNative({ Capacitor: { isNativePlatform: () => false } })).toBe(false)
    expect(isNative({ Capacitor: { isNativePlatform: () => true } })).toBe(true)
    expect(isNative({ Capacitor: { isNativePlatform: () => { throw new Error('x') } } })).toBe(false)
  })

  it('davet tabanı: web’de sayfa, uygulamada web sitesi', () => {
    expect(shareBase('http://127.0.0.1:5199/?ws=ws://x/ws', false)).toBe('http://127.0.0.1:5199/?ws=ws://x/ws')
    expect(shareBase('https://localhost/', true)).toBe(WEB_URL)
    expect(new URL(WEB_URL).protocol).toBe('https:')
  })
})
