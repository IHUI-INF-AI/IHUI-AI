// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Magpie 本地 Agent 会话 trace → OTLP 导出（第 235 批）。
 *
 * 参考 Magpie internal/otlp/otel/sessions.go：把本地会话采集到的新增模型调用记录
 * 转成 OTLP generation span，写入 Langfuse 会话归属属性（langfuse.session.id /
 * langfuse.trace.name / magpie.timing.source=inferred），并用确定性 TraceID/SpanID
 * 保证同一记录重复导出稳定、不抖动。本地会话读取只拿用量元数据，因此不附提示词/
 * 回复正文（Bodies 开启时也无正文可传），也不伪造 tool span 或未观测到的耗时。
 */
import { createHash } from 'node:crypto'
import type { LocalSessionUsageEntry } from './relay-magpie-local-sessions.js'
import {
  captureRelayOtelCall,
  resolveOtelSettings,
  type RelayOtelCapture,
  type RelayOtelSettings,
} from './relay-otel-export-service.js'

const SESSION_TRACE_NAMESPACE = 'ihui-magpie-session-trace-v1'

function sha256Hex(seed: string): string {
  return createHash('sha256').update(seed).digest('hex')
}

/** 每次本地模型调用一条独立 inferred interaction trace；同一记录（agent+session+rid）稳定映射同一 TraceID。 */
export function localSessionTraceId(
  entry: Pick<LocalSessionUsageEntry, 'agent' | 'session' | 'rid'>,
): string {
  const hex = sha256Hex(
    `${SESSION_TRACE_NAMESPACE}|trace|${entry.agent}|${entry.session ?? ''}|${entry.rid}`,
  ).slice(0, 32)
  return /^0+$/.test(hex) ? `0000000000000001${hex.slice(16)}` : hex
}

/** 同一本地记录稳定映射 16 位 SpanID（首尾非全零）。 */
export function localSessionSpanId(entry: Pick<LocalSessionUsageEntry, 'rid'>): string {
  const hex = sha256Hex(`${SESSION_TRACE_NAMESPACE}|span|${entry.rid}`).slice(0, 16)
  return /^0+$/.test(hex) ? '0000000000000001' : hex
}

/** 本地会话用量条目 → OTLP generation 捕获记录（只含元数据，不伪造正文与延迟）。 */
export function localSessionToOtelCapture(entry: LocalSessionUsageEntry): RelayOtelCapture {
  const totalTokens = entry.in + entry.out + entry.cache_read + entry.cache_write
  const isError = entry.status >= 400
  return {
    agent: entry.agent,
    providerCode: entry.provider,
    model: entry.model,
    prompt: '',
    response: '',
    promptTokens: entry.in,
    completionTokens: entry.out,
    totalTokens,
    cacheReadTokens: entry.cache_read,
    cacheCreationTokens: entry.cache_write,
    reasoningTokens: entry.reasoning,
    latencyMs: 0,
    status: isError ? 'error' : 'success',
    httpStatus: entry.status || 200,
    callType: 'chat',
    mode: 'session',
    conversationId: entry.session,
    traceId: localSessionTraceId(entry),
    spanId: localSessionSpanId(entry),
    traceName: `${entry.agent} interaction`,
    sessionTrace: true,
    timingSource: 'inferred',
  }
}

/** 仅在 OTLP 已启用且开启「导出会话」时把条目送入队列；返回是否已投递。 */
export function offerLocalSessionOtel(
  entry: LocalSessionUsageEntry,
  settings: RelayOtelSettings = resolveOtelSettings(),
): boolean {
  if (!settings.enabled || !settings.endpoint || !settings.sessions) return false
  captureRelayOtelCall(localSessionToOtelCapture(entry))
  return true
}