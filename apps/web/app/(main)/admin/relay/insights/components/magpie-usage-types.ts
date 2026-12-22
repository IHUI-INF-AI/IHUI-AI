// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 用量账本前端类型（与 apps/api/src/services/relay-magpie-usage.ts 返回结构同形）。
 */
export interface UsageAttempt {
  provider_code: string
  account_ref?: string
  model?: string
  status: 'success' | 'failed' | 'skipped' | 'unknown'
  http_status?: number
  latency_ms: number
  wait_ms?: number
  error?: string
}

export interface UsageRow {
  id: string
  time: string
  agent: string
  provider: string
  model: string
  account: string
  callerKey: string
  purpose: string
  failed: boolean
  retried: boolean
  via: string
  computer: string
  in: number
  out: number
  tokens: number
  cache_read: number
  cache_write: number
  cost: number
  ms: number
  ttft_ms: number | null
  status: number | string | null
  origin: 'gateway' | 'session' | 'reported'
  source?: 'reported'
  tries?: number
  sent_model?: string
  upstream_stop?: string
  upstream_status?: number
  req?: string
  served?: string
  err?: string
  attempts?: UsageAttempt[]
  conversationId: string
}

export interface UsageSplit {
  requests: number
  tokens: number
}

export interface UsageRequestsPage {
  rows: UsageRow[]
  deleted: { id: string; seq: number }[]
  next_cursor?: string
  has_more?: boolean
  total: number
  through: UsageSplit
  direct: UsageSplit
  reported: UsageSplit
  limit: number
  offset: number
}

export interface UsageSummary {
  period: string
  total: {
    requests: number
    failed: number
    tokens: number
    in: number
    out: number
    cacheRead: number
    cacheWrite: number
    cost: number
  }
  sessionCount: number
  through: UsageSplit
  direct: UsageSplit
}
