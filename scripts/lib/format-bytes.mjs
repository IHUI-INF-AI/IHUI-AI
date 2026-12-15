/**
 * 人类可读的字节数(`B/KB/MB/GB`,一位小数)。
 *
 * 立因(2026-12-15,§0.6):resolve-desktop-download 与 sync-downloads
 * 各写一份 formatBytes,逐字同体。
 */
export function formatBytes(bytes) {
  if (bytes <= 0) return '-'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unitIndex = 0
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024
    unitIndex++
  }
  return unitIndex === 0 ? `${Math.round(value)} ${units[unitIndex]}` : `${value.toFixed(1)} ${units[unitIndex]}`
}