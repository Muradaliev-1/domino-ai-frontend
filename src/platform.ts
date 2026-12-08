// Ü4 telefon paketi (Capacitor): uygulama içinde mi, web sitesinde mi çalışıyoruz.
// Uygulamada sayfa adresi https://localhost olur; paylaşılan davet bağlantısı web sitesini göstermeli.

/** Herkese açık web adresi (Vercel); uygulamadan paylaşılan bağlantılar buraya gider */
export const WEB_URL = 'https://domino-ai-frontend.vercel.app/'

type CapWindow = { Capacitor?: { isNativePlatform?: () => boolean } }

/** Capacitor paketi içinde mi (Android/iOS) */
export function isNative(w: unknown = typeof window === 'undefined' ? undefined : window): boolean {
  try { return !!(w as CapWindow | undefined)?.Capacitor?.isNativePlatform?.() } catch { return false }
}

/** Davet bağlantısının tabanı: web'de bu sayfa (yerel denemede ?ws=... korunur), uygulamada web sitesi */
export function shareBase(href: string, native: boolean): string {
  return native ? WEB_URL : href
}
