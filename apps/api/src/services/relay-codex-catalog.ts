// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:‌​​‌​​‌‍‍​‌​‌​‌‌‌‍‍‌‌​‌​‌‌‌‍‍‌​​‌‌​​‌‍‍‌​​‌‌‌​‍‍‌​‌​‌‌‌‍‍‌​​‌‌​​​‍‍​​‌​‌​‌‍‍​​​​​‌​‌‍‍‌‌​‌​‌‌‌‍‍‌‌‌‌​‌‌​‍‍‌​​​​​‌‍‍​‌​​​‌‌‌‍‍‌​‌‌​‌‌‌‍‍‌​​‌​‌‌​‍‍‌​​‌​‌​‍‍​‌‌​​​​‍‍​​‌​‌‌​‍‍‌​‌‌‌​​‍‍​​‌‌‌​‌‍‍‌​‌​‌​​​‍‍​‌‌‌​‌‌‍‍​‌‌‌​​‌​‍‍​​‌​‌‌‌‍‍​‌‌‌‌​​‌‍‍‌​‌‌​​​​‍‍‌‌​​​‌‌‍⁠
/**
 * Codex 模型目录（2026-12-22，第 255 批，对标 Magpie GET /v1/codex/models）。
 *
 * 单一真相源：直接消费平台 /v1/models 已算好的目录条目（含 DB 上架、可用性过滤、
 * 实测 PASS、BYOK 合并与 Pi 网关模型），只做 Codex model_catalog_json 形状映射，
 * 不另查数据库、不复制可用性判据。
 * 形状与 scripts/ops/sync-codex-catalog.py 的 build_entry 对齐。
 */
import { isRecord } from '@ihui/shared/utils/record-guard'

export interface CodexCatalogEntry {
  slug: string
  display_name: string
  description: string
  default_reasoning_level: string
  supported_reasoning_levels: Array<{ effort: string; description: string }>
  context_window: number
  effective_context_window_percent: number
  supports_parallel_tool_calls: boolean
  supports_image_detail_original: boolean
  input_modalities: string[]
  shell_type: 'default'
  visibility: 'list'
  supported_in_api: true
  priority: number
  base_instructions: string
  support_verbosity: false
  supports_reasoning_summaries: boolean
  experimental_supported_tools: string[]
  truncation_policy: { mode: 'bytes'; limit: number }
}

export interface CodexModelCatalog {
  models: CodexCatalogEntry[]
}

const DEFAULT_CONTEXT_WINDOW = 128_000
const DEFAULT_CATALOG_BYTES = 1024 * 1024

const LEVEL_DESC: Record<string, string> = {
  minimal: '最少思考',
  low: '快速',
  medium: '默认',
  high: '深入',
  xhigh: '极深',
}

function positiveNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : fallback
}

function fmtCtx(contextWindow: number): string {
  if (contextWindow >= 1_000_000) {
    return `${(contextWindow / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  }
  if (contextWindow >= 1000) return `${Math.round(contextWindow / 1000)}K`
  return String(contextWindow)
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.length > 0)
}

function mapEntry(raw: unknown, priority: number): CodexCatalogEntry | null {
  if (!isRecord(raw)) return null
  const slug = typeof raw['id'] === 'string' ? raw['id'].trim() : ''
  if (!slug) return null
  const contextWindow = positiveNumber(raw['context_window'], DEFAULT_CONTEXT_WINDOW)
  const caps = stringList(raw['capabilities'])
  const vision = caps.includes('vision') || caps.includes('image')
  const tools =
    caps.length === 0 ||
    caps.includes('tools') ||
    caps.includes('tool_call') ||
    caps.includes('chat')
  const thinking = isRecord(raw['thinking']) ? raw['thinking'] : {}
  const levels = stringList(thinking['levels'])
  const reasoningSupported = thinking['supported'] === true && levels.length > 0
  const supportedLevels = reasoningSupported
    ? levels.map((effort) => ({ effort, description: LEVEL_DESC[effort] ?? effort }))
    : [{ effort: 'medium', description: LEVEL_DESC['medium'] ?? '默认' }]
  const defaultLevelRaw = thinking['default_level']
  const defaultLevel =
    typeof defaultLevelRaw === 'string' && defaultLevelRaw
      ? defaultLevelRaw
      : reasoningSupported
        ? supportedLevels[0]!.effort
        : 'medium'
  const owner =
    typeof raw['owned_by'] === 'string' && raw['owned_by'].trim() ? raw['owned_by'].trim() : 'ihui'
  const truncation = Math.min(Math.max(Math.floor(contextWindow * 0.05), 10_000), 100_000)
  return {
    slug,
    display_name: slug,
    description: `${owner} · ${fmtCtx(contextWindow)} 上下文 · 实测可调通`,
    default_reasoning_level: defaultLevel,
    supported_reasoning_levels: supportedLevels,
    context_window: contextWindow,
    effective_context_window_percent: contextWindow <= 32_000 ? 85 : 95,
    supports_parallel_tool_calls: tools,
    supports_image_detail_original: vision,
    input_modalities: vision ? ['text', 'image'] : ['text'],
    shell_type: 'default',
    visibility: 'list',
    supported_in_api: true,
    priority,
    base_instructions: '',
    support_verbosity: false,
    supports_reasoning_summaries: reasoningSupported,
    experimental_supported_tools: [],
    truncation_policy: { mode: 'bytes', limit: truncation },
  }
}

/**
 * 把平台目录条目映射为 Codex model_catalog_json，并按 Magpie 字节上限裁剪。
 * 超过上限时保留靠前条目，返回 leftOut 供 X-Magpie-Left-Out 头宣告。
 */
export function buildCodexModelCatalog(
  entries: unknown,
  maxBytes = DEFAULT_CATALOG_BYTES,
): { catalog: CodexModelCatalog; leftOut: number } {
  const models: CodexCatalogEntry[] = []
  const seen = new Set<string>()
  if (Array.isArray(entries)) {
    for (const raw of entries) {
      const mapped = mapEntry(raw, models.length)
      if (!mapped || seen.has(mapped.slug)) continue
      seen.add(mapped.slug)
      models.push(mapped)
    }
  }
  let leftOut = 0
  const sizeOf = () => Buffer.byteLength(JSON.stringify({ models }), 'utf8')
  while (models.length > 0 && sizeOf() > maxBytes) {
    models.pop()
    leftOut++
  }
  return { catalog: { models }, leftOut }
}
