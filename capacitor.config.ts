import type { CapacitorConfig } from '@capacitor/cli'

// Ü4 telefon paketi (F-03, A-10). appId kullanıcı seçimi (2026-12-08); uygulama adı U-02 belli olunca değişir.
// Paket `dist`'i (vite build) içerir; sunucu adresi net.ts'teki varsayılan (Render), istemci kodu aynı.
const config: CapacitorConfig = {
  appId: 'az.azegames.domino',
  appName: 'Domino',
  webDir: 'dist',
}

export default config
