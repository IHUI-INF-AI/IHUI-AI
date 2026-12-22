/**
 * Magpie 配额窗口归一（2026-12-22 第 259 批，从 relay-magpie-remote-serving 抽出的单一真相源）。
 *
 * `/v1/magpie/quotas`、`/v1/magpie/quotas/cards`、状态栏与配额历史共用同一套字段归一：
 * 名称支持 name/label/window，百分比支持 used/usedPercent/used_percent 或
 * remaining/remainingPercent/remaining_percent，重置时间支持 resetsAt/resets_at/resetAt/reset_at；
 * 百分比统一截到 0–100（一位小数），没有任何可展示字段的条目跳过。
 */

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function finiteNumber(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value * 10) / 10))
}

/** 配额历史/缺口记录共用的时间解析：秒/毫秒时间戳或 ISO 字符串，统一返回毫秒。 */
export function parseQuotaTimeMs(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value < 1e12 ? Math.trunc(value * 1000) : Math.trunc(value)
  }
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!text) return null
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    const n = Number(text)
    if (!Number.isFinite(n)) return null
    return n < 1e12 ? Math.trunc(n * 1000) : Math.trunc(n)
  }
  const ms = Date.parse(text)
  return Number.isFinite(ms) ? ms : null
}

/** 统一输出到秒的 ISO 时间（去毫秒，保留 Z）。 */
export function isoQuotaSeconds(ms: number): string {
  return new Date(Math.floor(ms / 1000) * 1000).toISOString().replace('.000Z', 'Z')
}

export function normalizeQuotaWindows(raw: unknown): Record<string, unknown>[] {
  if (!Array.isArray(raw)) return []
  const out: Record<string, unknown>[] = []
  for (const item of raw.slice(0, 20)) {
    const w = asRecord(item)
    const name = String(w.name ?? w.label ?? w.window ?? '').trim()
    const usedRaw = finiteNumber(w.used ?? w.usedPercent ?? w.used_percent)
    const remainingRaw = finiteNumber(w.remaining ?? w.remainingPercent ?? w.remaining_percent)
    const used =
      usedRaw !== null
        ? clampPercent(usedRaw)
        : remainingRaw !== null
          ? clampPercent(100 - remainingRaw)
          : null
    const remaining =
      remainingRaw !== null
        ? clampPercent(remainingRaw)
        : used !== null
          ? clampPercent(100 - used)
          : null
    const resetsAt = w.resetsAt ?? w.resets_at ?? w.resetAt ?? w.reset_at ?? null
    if (!name && used === null && remaining === null && !resetsAt) continue
    out.push({
      name: name || 'window',
      ...(used !== null ? { used } : {}),
      ...(remaining !== null ? { remaining } : {}),
      ...(resetsAt ? { resetsAt: String(resetsAt) } : {}),
    })
  }
  return out
}
