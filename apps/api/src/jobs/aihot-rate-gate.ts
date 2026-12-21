// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AIHOT 出站限流闸门（2026-12-21 立）。
 *
 * 背景：AIHOT 公开 API 按来源 IP 合计 150 请求/小时，超限返回 566/567 并封禁 1 小时且不带 Retry-After。
 * 旧同步每 10 分钟约 27 次请求（约 177 次/小时含事件档案），实测会把共享出口打到封禁。
 * 本模块提供：
 * 1) 纯函数判定 evaluateAihotResponse：命中 429/503/566/567 后给出冷却时长（优先尊重 Retry-After，缺省 60 分钟，封顶 2 小时）；
 * 2) 进程内共享冷却状态：任何一处（资讯同步 / 重置监控同步 / 按需富数据接口）撞上限流，全进程立即停发 AIHOT 请求。
 */
export const AIHOT_RATE_LIMIT_STATUSES = new Set([429, 503, 566, 567])
export const AIHOT_DEFAULT_COOLDOWN_MS = 60 * 60_000
export const AIHOT_MAX_COOLDOWN_MS = 2 * 60 * 60_000

export interface AihotCooldownDecision {
  limited: boolean
  cooldownMs: number
}

export function evaluateAihotResponse(
  status: number,
  retryAfterHeader: string | null | undefined,
  opts: { defaultCooldownMs?: number; maxCooldownMs?: number } = {},
): AihotCooldownDecision {
  if (!AIHOT_RATE_LIMIT_STATUSES.has(status)) return { limited: false, cooldownMs: 0 }
  const fallback = opts.defaultCooldownMs ?? AIHOT_DEFAULT_COOLDOWN_MS
  const cap = opts.maxCooldownMs ?? AIHOT_MAX_COOLDOWN_MS
  const retryRaw = String(retryAfterHeader ?? '').trim()
  const retrySeconds = retryRaw ? Number(retryRaw) : NaN
  const wanted = Number.isFinite(retrySeconds) && retrySeconds > 0 ? retrySeconds * 1000 : fallback
  return { limited: true, cooldownMs: Math.min(Math.max(wanted, 1000), cap) }
}

// ── 进程内共享冷却状态 ──
let aihotCooldownUntil = 0
let aihotCooldownReason = ''

export function isAihotCoolingDown(nowMs: number = Date.now()): boolean {
  return nowMs < aihotCooldownUntil
}

export function aihotCooldownRemainingMs(nowMs: number = Date.now()): number {
  return Math.max(0, aihotCooldownUntil - nowMs)
}

export function aihotCooldownState(nowMs: number = Date.now()): {
  coolingDown: boolean
  remainingMs: number
  reason: string
} {
  return {
    coolingDown: isAihotCoolingDown(nowMs),
    remainingMs: aihotCooldownRemainingMs(nowMs),
    reason: aihotCooldownReason,
  }
}

/** 命中限流状态码时登记冷却；返回 true 表示本次确实命中限流。 */
export function noteAihotRateLimitStatus(
  status: number,
  retryAfterHeader: string | null | undefined,
  path: string,
  nowMs: number = Date.now(),
): boolean {
  const decision = evaluateAihotResponse(status, retryAfterHeader)
  if (!decision.limited) return false
  aihotCooldownUntil = Math.max(aihotCooldownUntil, nowMs + decision.cooldownMs)
  const minutes = Math.max(1, Math.round(decision.cooldownMs / 60_000))
  aihotCooldownReason = `AIHOT ${path} HTTP ${status} · 冷却 ${minutes} 分钟`
  return true
}

export function assertAihotNotCoolingDown(nowMs: number = Date.now()): void {
  if (!isAihotCoolingDown(nowMs)) return
  const minutes = Math.ceil(aihotCooldownRemainingMs(nowMs) / 60_000)
  throw new Error(`AIHOT 限流冷却中（剩余约 ${minutes} 分钟，${aihotCooldownReason || '未知原因'}）`)
}

/** 仅供单测复位冷却状态，生产代码不要调用。 */
export function resetAihotCooldownForTests(): void {
  aihotCooldownUntil = 0
  aihotCooldownReason = ''
}