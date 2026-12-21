// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 资讯模型调用遥测与分步统计（共享纯函数）。
 *
 * 只记录调用元数据（步骤、模型、成败、耗时、token、错误类型），不保存提示词与正文，
 * 用于后台展示每一步当前模型、近期成功率、耗时与 token 用量。
 */

export const NEWS_MODEL_TELEMETRY_MAX_RECORDS = 500
export const NEWS_MODEL_RECENT_WINDOW = 20

export const NEWS_PIPELINE_MODEL_STEPS = [
  'prefilter',
  'scoreFirst',
  'scoreSecond',
  'write',
  'factCheck',
  'clusterClassify',
  'clusterReview',
  'issueEditorial',
  'unknown',
] as const

export type NewsPipelineModelStep = (typeof NEWS_PIPELINE_MODEL_STEPS)[number]

export const NEWS_MODEL_STEP_LABELS: Record<NewsPipelineModelStep, string> = {
  prefilter: '预筛',
  scoreFirst: '首评',
  scoreSecond: '复评',
  write: '中文写作',
  factCheck: '事实核验',
  clusterClassify: '聚簇判定',
  clusterReview: '聚簇复核',
  issueEditorial: '自动成刊',
  unknown: '未分类',
}

export type NewsModelTokenSource = 'provider' | 'estimated' | 'none'

export interface NewsModelCallRecord {
  step: NewsPipelineModelStep
  model: string
  ok: boolean
  durationMs: number
  promptTokens: number
  completionTokens: number
  totalTokens: number
  tokenSource: NewsModelTokenSource
  errorKind: string | null
  recordedAt: string
}

export interface NewsModelStepStats {
  step: NewsPipelineModelStep
  label: string
  currentModel: string
  total: number
  succeeded: number
  failed: number
  successRate: number | null
  recentTotal: number
  recentSucceeded: number
  recentSuccessRate: number | null
  avgDurationMs: number | null
  p95DurationMs: number | null
  promptTokens: number
  completionTokens: number
  totalTokens: number
  estimatedTokenRecords: number
  lastCalledAt: string | null
  lastOk: boolean | null
  lastErrorKind: string | null
}

export interface NewsModelTelemetrySummary {
  generatedAt: string
  windowSize: number
  recentWindow: number
  recordsConsidered: number
  steps: NewsModelStepStats[]
}

export interface SummarizeNewsModelTelemetryInput {
  records: NewsModelCallRecord[]
  models?: Partial<Record<NewsPipelineModelStep, string>>
  windowSize?: number
  recentWindow?: number
  steps?: NewsPipelineModelStep[]
  now?: Date
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000
}

function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * p) - 1))
  return Math.round(sorted[index] ?? 0)
}

function rate(succeeded: number, total: number): number | null {
  return total > 0 ? round4(succeeded / total) : null
}

function buildStepStats(
  step: NewsPipelineModelStep,
  records: NewsModelCallRecord[],
  model: string,
  recentWindow: number,
): NewsModelStepStats {
  const succeeded = records.filter((r) => r.ok).length
  const recent = records.slice(-recentWindow)
  const recentSucceeded = recent.filter((r) => r.ok).length
  const durations = records.map((r) => Math.max(0, Math.round(r.durationMs)))
  const last = records.length > 0 ? records[records.length - 1] : undefined
  return {
    step,
    label: NEWS_MODEL_STEP_LABELS[step],
    currentModel: model.trim(),
    total: records.length,
    succeeded,
    failed: records.length - succeeded,
    successRate: rate(succeeded, records.length),
    recentTotal: recent.length,
    recentSucceeded,
    recentSuccessRate: rate(recentSucceeded, recent.length),
    avgDurationMs: durations.length > 0 ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null,
    p95DurationMs: percentile(durations, 0.95),
    promptTokens: records.reduce((sum, r) => sum + Math.max(0, Math.round(r.promptTokens)), 0),
    completionTokens: records.reduce((sum, r) => sum + Math.max(0, Math.round(r.completionTokens)), 0),
    totalTokens: records.reduce((sum, r) => sum + Math.max(0, Math.round(r.totalTokens)), 0),
    estimatedTokenRecords: records.filter((r) => r.tokenSource === 'estimated').length,
    lastCalledAt: last?.recordedAt ?? null,
    lastOk: last ? last.ok : null,
    lastErrorKind: last && !last.ok ? last.errorKind : null,
  }
}

/**
 * 汇总模型调用遥测。先取最近 windowSize 条记录（默认 500），
 * 再按步骤统计；未在记录中出现但已配置模型的步骤也会返回 0 次调用的空档。
 */
export function summarizeNewsModelTelemetry(input: SummarizeNewsModelTelemetryInput): NewsModelTelemetrySummary {
  const windowSize = Math.max(1, Math.min(NEWS_MODEL_TELEMETRY_MAX_RECORDS, Math.round(input.windowSize ?? NEWS_MODEL_TELEMETRY_MAX_RECORDS)))
  const recentWindow = Math.max(1, Math.min(100, Math.round(input.recentWindow ?? NEWS_MODEL_RECENT_WINDOW)))
  const records = input.records.slice(-windowSize)
  const requestedSteps = input.steps && input.steps.length > 0 ? [...new Set(input.steps)] : [...NEWS_PIPELINE_MODEL_STEPS]
  const grouped = new Map<NewsPipelineModelStep, NewsModelCallRecord[]>()
  for (const record of records) {
    const list = grouped.get(record.step) ?? []
    list.push(record)
    grouped.set(record.step, list)
  }
  const steps = requestedSteps.map((step) =>
    buildStepStats(step, grouped.get(step) ?? [], input.models?.[step] ?? '', recentWindow),
  )
  return {
    generatedAt: (input.now ?? new Date()).toISOString(),
    windowSize,
    recentWindow,
    recordsConsidered: records.length,
    steps,
  }
}

/** 无 usage 时的保守 token 估算：按字符数 × 0.6 向上取整。 */
export function estimateNewsModelTokens(text: string): number {
  if (!text) return 0
  return Math.max(1, Math.ceil(text.length * 0.6))
}