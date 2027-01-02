// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Agent Team 观测域共享契约（AT6-P2-04，2026-12-31 立）。
 *
 * 类型放共享层的原因：Web 总管团队面板、RN 共享团队屏、小程序镜像屏读的是同一份
 * `/api/agent-teams/observability` 快照；端内禁止各自再定义一套字段或格式化口径。
 * 本文件保持平台无关，不 import react / react-native / 任何端内模块。
 */

export interface AgentTeamObservabilitySeats {
  /** 90 秒窗口内仍有心跳且 status='online' 的席位 */
  online: number
  /** 已登记的席位总数 */
  total: number
  /** 在线判定窗口（毫秒），当前 = 90,000 */
  onlineWindowMs: number
}

export interface AgentTeamObservabilityThroughput {
  /** 统计窗口内创建的消息总数 */
  published: number
  /** 统计窗口内创建且已投递的消息数 */
  delivered: number
  publishedPerSec: number
  deliveredPerSec: number
}

export interface AgentTeamObservabilityLatency {
  /** 端到端投递耗时（delivered_at - created_at）的 P50 / P95 / P99，单位毫秒；无样本为 null */
  p50Ms: number | null
  p95Ms: number | null
  p99Ms: number | null
  samples: number
}

export interface AgentTeamObservabilityBacklog {
  /** 消息表里待处理（pending）的数量 */
  pending: number
  /** 消息表里投递失败、等待重试（failed）的数量 */
  failed: number
  /** pending + failed（尚未成功投递的工作量） */
  total: number
  /** Redis Streams 消费组 PEL 里已读未确认的条数 */
  streamPending: number
  /** Redis Streams 消费组滞后条数（各分片之和） */
  streamLag: number
}

export interface AgentTeamObservabilityDead {
  /** 消息表中 attempts 达到上限、标记 dead 的消息数 */
  messages: number
  /** 死信流里的条目数（含无效条目，可能多于 messages） */
  streamEntries: number
}

export interface AgentTeamObservabilityStreams {
  /** 配置的分片数 */
  shards: number
  /** 至少有一个消费者的分片数 */
  activeShards: number
  /** 各分片当前注册的消费者总数 */
  consumers: number
  /** 各分片流长度之和 */
  length: number
  group: string
}

export interface AgentTeamObservabilityMessages {
  pending: number
  delivered: number
  failed: number
  dead: number
}

/** `GET /api/agent-teams/observability` 的快照（AT6-P2-04） */
export interface AgentTeamObservabilitySnapshot {
  generatedAt: string
  /** 吞吐与延迟采用的滚动窗口秒数 */
  windowSec: number
  seats: AgentTeamObservabilitySeats
  throughput: AgentTeamObservabilityThroughput
  latency: AgentTeamObservabilityLatency
  backlog: AgentTeamObservabilityBacklog
  dead: AgentTeamObservabilityDead
  streams: AgentTeamObservabilityStreams
  messages: AgentTeamObservabilityMessages
}

/** 每秒消息速率展示：整数保持在 100 以上不显示无意义小数，小速率保留一位小数 */
export function formatObservabilityRate(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value >= 100) return String(Math.round(value))
  return value.toFixed(1)
}

/** 延迟展示：无样本显示破折号；1 秒以内显示整数毫秒，超过显示秒（两位小数） */
export function formatObservabilityLatency(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—'
  const safe = Math.max(0, ms)
  if (safe < 1000) return `${Math.round(safe)} ms`
  return `${(safe / 1000).toFixed(2)} s`
}

/** 计数展示：千分位，便于线上席位 60,000 这类大数一眼读数 */
export function formatObservabilityCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  return Math.round(value).toLocaleString('en-US')
}
