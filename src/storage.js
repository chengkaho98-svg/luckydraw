/* 設定持久化 — 用 localStorage 令設定(禮物/人數/機率/數量/紀錄/靜音) survive refresh */

const KEY = 'luckydraw-settings-v1'

/* 讀返已儲存設定;冇 / 損壞 → null(用家就用 default) */
export function loadSettings() {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return null
    const obj = JSON.parse(raw)
    return obj && typeof obj === 'object' ? obj : null
  } catch {
    return null
  }
}

/* 寫入設定;quota 爆 / private mode → 靜默失敗(唔阻用家) */
export function saveSettings(settings) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    /* 忽略:儲存空間滿或 browser 擋咗 */
  }
}

/* 清除已儲存設定(重置回 default 用) */
export function clearSettings() {
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    /* 忽略 */
  }
}