// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-leaderboard-shared-model-20261221

/**
 * 模型榜共享模型（Web / RN 唯一消费口径）。
 *
 * `GET /api/model-leaderboard` 与九个官方源聚合的
 * `GET /api/ai-world/authoritative-leaderboard` 的条目归一、分类选项、
 * 价格/token 格式化全部收在这里，端内只负责渲染，不再各写一份。
 */
import type { AiWorldAuthoritativeLeaderboard } from '@ihui/types'

export type LeaderboardCategory =
  | 'overall'
  | 'llm'
  | 'image'
  | 'video'
  | 'multimodal'
  | 'audio'
  | 'embedding'
  | 'agent'

export interface ModelCapabilities {
  coding: number
  math: number
  reasoning: number
  creative: number
  chinese: number
}

export interface LeaderboardEntry {
  id: string
  modelId: string
  modelName: string
  vendor: string
  category: LeaderboardCategory
  subcategory: string | null
  arenaScore: number | null
  arenaRank: number | null
  rankDelta: number | null
  rankSpreadLow: number | null
  rankSpreadHigh: number | null
  scoreCi: number | null
  winRate: number | null
  voteCount: number | null
  contextWindow: string | null
  maxOutput: string | null
  inputPrice: string | null
  outputPrice: string | null
  releaseDate: string | null
  highlight: string | null
  capabilities: ModelCapabilities | null
  license: string
  isOverall: boolean
  sortOrder: number
}

export const LEADERBOARD_CATEGORY_OPTIONS: readonly {
  id: LeaderboardCategory
  label: string
}[] = [
  { id: 'overall', label: '综合' },
  { id: 'llm', label: '语言模型' },
  { id: 'image', label: '图像' },
  { id: 'video', label: '视频' },
  { id: 'multimodal', label: '多模态' },
  { id: 'agent', label: '智能体' },
  { id: 'audio', label: '音频' },
  { id: 'embedding', label: '向量嵌入' },
]

export const LEADERBOARD_LLM_SUBCATEGORY_OPTIONS: readonly {
  id: string
  label: string
}[] = [
  { id: 'general', label: '通用' },
  { id: 'coding', label: '代码' },
  { id: 'reasoning', label: '推理' },
]

export const LEADERBOARD_CAPABILITY_ROWS: readonly {
  key: keyof ModelCapabilities
  label: string
}[] = [
  { key: 'coding', label: '代码' },
  { key: 'math', label: '数学' },
  { key: 'reasoning', label: '推理' },
  { key: 'creative', label: '创作' },
  { key: 'chinese', label: '中文' },
]

export function leaderboardCategoryLabel(
  category: LeaderboardCategory,
  subcategory?: string | null,
): string {
  const base =
    LEADERBOARD_CATEGORY_OPTIONS.find((item) => item.id === category)?.label ?? '综合'
  if (category !== 'llm' || !subcategory) return base
  const sub = LEADERBOARD_LLM_SUBCATEGORY_OPTIONS.find((item) => item.id === subcategory)?.label
  return sub ? `${base} · ${sub}` : base
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function strOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null
}

function numOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function isCategory(value: unknown): value is LeaderboardCategory {
  return LEADERBOARD_CATEGORY_OPTIONS.some((item) => item.id === value)
}

function normalizeCapabilities(raw: unknown): ModelCapabilities | null {
  if (!isRecord(raw)) return null
  const pick = (key: keyof ModelCapabilities): number =>
    typeof raw[key] === 'number' && Number.isFinite(raw[key]) ? (raw[key] as number) : 0
  return {
    coding: pick('coding'),
    math: pick('math'),
    reasoning: pick('reasoning'),
    creative: pick('creative'),
    chinese: pick('chinese'),
  }
}

/** 把 `/api/model-leaderboard` 单条原始响应归一为类型安全条目；缺关键字段返回 null。 */
export function normalizeLeaderboardEntry(raw: unknown): LeaderboardEntry | null {
  if (!isRecord(raw)) return null
  const modelName = str(raw.modelName).trim()
  if (!modelName) return null
  const id = str(raw.id) || str(raw.modelId) || modelName
  return {
    id,
    modelId: str(raw.modelId) || id,
    modelName,
    vendor: str(raw.vendor, '未知厂商'),
    category: isCategory(raw.category) ? raw.category : 'overall',
    subcategory: strOrNull(raw.subcategory),
    arenaScore: numOrNull(raw.arenaScore),
    arenaRank: numOrNull(raw.arenaRank),
    rankDelta: numOrNull(raw.rankDelta),
    rankSpreadLow: numOrNull(raw.rankSpreadLow),
    rankSpreadHigh: numOrNull(raw.rankSpreadHigh),
    scoreCi: numOrNull(raw.scoreCi),
    winRate: numOrNull(raw.winRate),
    voteCount: numOrNull(raw.voteCount),
    contextWindow: strOrNull(raw.contextWindow),
    maxOutput: strOrNull(raw.maxOutput),
    inputPrice: strOrNull(raw.inputPrice),
    outputPrice: strOrNull(raw.outputPrice),
    releaseDate: strOrNull(raw.releaseDate),
    highlight: strOrNull(raw.highlight),
    capabilities: normalizeCapabilities(raw.capabilities),
    license: str(raw.license, '—'),
    isOverall: raw.isOverall === true,
    sortOrder: numOrNull(raw.sortOrder) ?? 0,
  }
}

export function normalizeLeaderboardList(raw: unknown): LeaderboardEntry[] {
  if (!isRecord(raw) || !Array.isArray(raw.list)) return []
  return raw.list
    .map(normalizeLeaderboardEntry)
    .filter((item): item is LeaderboardEntry => item !== null)
}

export function normalizeAuthoritativeLeaderboard(
  raw: unknown,
): AiWorldAuthoritativeLeaderboard | null {
  if (!isRecord(raw)) return null
  if (!Array.isArray(raw.overallAll) || !Array.isArray(raw.cross)) return null
  if (!isRecord(raw.lmarena) || !isRecord(raw.refresh)) return null
  if (!Array.isArray(raw.aa) || !Array.isArray(raw.openrouter)) return null
  return {
    ...(raw as unknown as AiWorldAuthoritativeLeaderboard),
    boards: Array.isArray(raw.boards)
      ? (raw.boards as AiWorldAuthoritativeLeaderboard['boards'])
      : [],
  }
}

export const AUTHORITATIVE_SOURCE_LABELS: readonly { id: string; label: string }[] = [
  { id: 'aa', label: 'AA' },
  { id: 'lmarena', label: 'LMArena' },
  { id: 'openrouter', label: 'OpenRouter' },
  { id: 'helm', label: 'HELM' },
  { id: 'opencompass', label: 'OpenCompass' },
  { id: 'superclue', label: 'SuperCLUE' },
  { id: 'livebench', label: 'LiveBench' },
  { id: 'swebench', label: 'SWE' },
  { id: 'epoch', label: 'Epoch' },
]

export function formatLeaderboardTokens(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  if (n >= 1e12) return `${(n / 1e12).toFixed(1)}T`
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`
  return Math.round(n).toLocaleString('en-US')
}

export function formatLeaderboardPrice(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  return n < 1 ? `$${n.toFixed(2)}` : `$${n.toFixed(2).replace(/\.00$/, '')}`
}

export function formatLeaderboardContext(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`
  if (n >= 1000) return `${Math.round(n / 1000)}K`
  return String(Math.round(n))
}

export function formatLeaderboardDelta(delta: number | null | undefined): string {
  if (delta === null || delta === undefined || !Number.isFinite(delta)) return '—'
  if (delta > 0) return `↑${delta}`
  if (delta < 0) return `↓${Math.abs(delta)}`
  return '持平'
}