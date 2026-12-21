// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 外部推送入口守卫：令牌最小长度、按客户端每分钟限流。
 * 限流默认每分钟 10 次，可用 NEWS_INGEST_RATE_LIMIT 调整，0 表示不限。
 */
export const NEWS_INGEST_TOKEN_MIN_LENGTH = 16
export const NEWS_INGEST_RATE_LIMIT_DEFAULT = 10
export const NEWS_INGEST_RATE_WINDOW_MS = 60_000

export interface NewsIngestRateBucket {
  windowStart: number
  count: number
}

export interface NewsIngestRateDecision {
  allowed: boolean
  limit: number
  remaining: number
  retryAfterSec: number
}

export function isConfiguredNewsIngestTokenValid(token: string): boolean {
  return token.trim().length >= NEWS_INGEST_TOKEN_MIN_LENGTH
}

export function resolveNewsIngestRateLimit(env: NodeJS.ProcessEnv = process.env): number {
  const raw = (env.NEWS_INGEST_RATE_LIMIT ?? '').trim()
  if (!raw) return NEWS_INGEST_RATE_LIMIT_DEFAULT
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed < 0) return NEWS_INGEST_RATE_LIMIT_DEFAULT
  return Math.min(1000, Math.floor(parsed))
}

/** 纯函数消费一次限流配额（窗口固定 60 秒）；limit=0 直接放行。 */
export function consumeNewsIngestRateLimit(
  buckets: Map<string, NewsIngestRateBucket>,
  clientKey: string,
  limit: number,
  nowMs: number = Date.now(),
): NewsIngestRateDecision {
  if (limit <= 0) return { allowed: true, limit: 0, remaining: 0, retryAfterSec: 0 }
  const current = buckets.get(clientKey)
  if (!current || nowMs - current.windowStart >= NEWS_INGEST_RATE_WINDOW_MS) {
    buckets.set(clientKey, { windowStart: nowMs, count: 1 })
    return { allowed: true, limit, remaining: limit - 1, retryAfterSec: 0 }
  }
  if (current.count >= limit) {
    const elapsed = nowMs - current.windowStart
    const retryAfterSec = Math.max(1, Math.ceil((NEWS_INGEST_RATE_WINDOW_MS - elapsed) / 1000))
    return { allowed: false, limit, remaining: 0, retryAfterSec }
  }
  current.count += 1
  return { allowed: true, limit, remaining: Math.max(0, limit - current.count), retryAfterSec: 0 }
}
