// Ü2 ayarlar: ses ve titreşim (bu cihaz, localStorage). Varsayılan ikisi de açık.

export interface Settings { sound: boolean; vibration: boolean }

const STORE = 'domino.settings'

export function defaultSettings(): Settings {
  return { sound: true, vibration: true }
}

export function loadSettings(): Settings {
  const s = defaultSettings()
  try {
    const raw = window.localStorage.getItem(STORE)
    if (!raw) return s
    const d = JSON.parse(raw) as Partial<Settings>
    if (typeof d.sound === 'boolean') s.sound = d.sound
    if (typeof d.vibration === 'boolean') s.vibration = d.vibration
  } catch { /* depolama yok ya da bozuk: varsayılan */ }
  return s
}

export function saveSettings(s: Settings) {
  try { window.localStorage.setItem(STORE, JSON.stringify(s)) } catch { /* depolama yok */ }
}
