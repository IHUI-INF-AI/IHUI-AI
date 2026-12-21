// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯评测共享口径：关系评测（两篇报道四类关系）与 JSONL 金标解析。
 * 用于管理员后台上传标注样本，对规则或模型预测计算混淆矩阵、四类指标与置信度门槛扫描。
 */

export const NEWS_RELATION_LABELS = ['SAME_OCCURRENCE', 'SAME_STORY', 'UNRELATED', 'ROUNDUP'] as const

export type NewsRelationLabel = (typeof NEWS_RELATION_LABELS)[number]

export interface NewsRelationGoldArticle {
  title: string
  source?: string
  summary?: string
  url?: string
  firstParty?: boolean
  publishedAt?: string | null
}

export interface NewsRelationGoldCase {
  caseId: string
  a: NewsRelationGoldArticle
  b: NewsRelationGoldArticle
  samplingContext?: {
    benchmarkSplit?: string
    samplingStratum?: string
  }
  gold: {
    relation: NewsRelationLabel
  }
}

export interface NewsRelationEvalInput {
  caseId: string
  gold: NewsRelationLabel
  predicted: NewsRelationLabel | null
  confidence?: number | null
  error?: string | null
}

export interface NewsRelationClassMetric {
  label: NewsRelationLabel
  support: number
  predicted: number
  truePositive: number
  precision: number
  recall: number
  f1: number
}

export interface NewsRelationThresholdPoint {
  threshold: number
  goldLinks: number
  predictedLinks: number
  truePositive: number
  falsePositive: number
  trueNegative: number
  falseNegative: number
  precision: number
  recall: number
  f1: number
  coverage: number
  completeAccuracy: number
}

export interface NewsRelationEvalReport {
  total: number
  evaluated: number
  failed: number
  coverage: number
  accuracy: number
  completeAccuracy: number
  macroF1: number
  confusionMatrix: Record<NewsRelationLabel, Record<NewsRelationLabel, number>>
  perClass: NewsRelationClassMetric[]
  thresholds: NewsRelationThresholdPoint[]
  items: Array<{
    caseId: string
    gold: NewsRelationLabel
    predicted: NewsRelationLabel | null
    confidence: number | null
    correct: boolean
    error: string | null
  }>
}

export function isNewsRelationLabel(value: unknown): value is NewsRelationLabel {
  return typeof value === 'string' && (NEWS_RELATION_LABELS as readonly string[]).includes(value)
}

export function clusterRelationToEvalLabel(
  relation: 'same_event' | 'follow_up' | 'unrelated' | 'roundup',
): NewsRelationLabel {
  if (relation === 'same_event') return 'SAME_OCCURRENCE'
  if (relation === 'follow_up') return 'SAME_STORY'
  if (relation === 'roundup') return 'ROUNDUP'
  return 'UNRELATED'
}

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000
}

/** 解析每行一条的关系评测 JSONL 金标；格式错误时指明行号，避免静默丢样本。 */
export function parseNewsRelationGoldJsonl(text: string): NewsRelationGoldCase[] {
  const lines = text.split(/\r?\n/)
  const cases: NewsRelationGoldCase[] = []
  const seen = new Set<string>()
  lines.forEach((rawLine, lineIndex) => {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) return
    const lineNumber = lineIndex + 1
    let parsed: unknown
    try {
      parsed = JSON.parse(line)
    } catch {
      throw new Error(`第 ${lineNumber} 行不是合法 JSON`)
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(`第 ${lineNumber} 行必须是 JSON 对象`)
    }
    const record = parsed as Record<string, unknown>
    const caseId = typeof record.caseId === 'string' ? record.caseId.trim() : ''
    if (!caseId) throw new Error(`第 ${lineNumber} 行缺少 caseId`)
    if (seen.has(caseId)) throw new Error(`第 ${lineNumber} 行 caseId 重复：${caseId}`)
    const a = record.a as Record<string, unknown> | undefined
    const b = record.b as Record<string, unknown> | undefined
    if (!a || typeof a !== 'object' || typeof a.title !== 'string' || !a.title.trim()) {
      throw new Error(`第 ${lineNumber} 行缺少 a.title`)
    }
    if (!b || typeof b !== 'object' || typeof b.title !== 'string' || !b.title.trim()) {
      throw new Error(`第 ${lineNumber} 行缺少 b.title`)
    }
    const gold = record.gold as Record<string, unknown> | undefined
    if (!gold || !isNewsRelationLabel(gold.relation)) {
      throw new Error(`第 ${lineNumber} 行 gold.relation 必须是 ${NEWS_RELATION_LABELS.join(' / ')}`)
    }
    const context = record.samplingContext as Record<string, unknown> | undefined
    seen.add(caseId)
    cases.push({
      caseId,
      a: {
        title: a.title.trim(),
        source: typeof a.source === 'string' ? a.source : undefined,
        summary: typeof a.summary === 'string' ? a.summary : undefined,
        url: typeof a.url === 'string' ? a.url : undefined,
        firstParty: typeof a.firstParty === 'boolean' ? a.firstParty : undefined,
        publishedAt: typeof a.publishedAt === 'string' ? a.publishedAt : null,
      },
      b: {
        title: b.title.trim(),
        source: typeof b.source === 'string' ? b.source : undefined,
        summary: typeof b.summary === 'string' ? b.summary : undefined,
        url: typeof b.url === 'string' ? b.url : undefined,
        firstParty: typeof b.firstParty === 'boolean' ? b.firstParty : undefined,
        publishedAt: typeof b.publishedAt === 'string' ? b.publishedAt : null,
      },
      samplingContext:
        context && typeof context === 'object'
          ? {
              benchmarkSplit:
                typeof context.benchmarkSplit === 'string' ? context.benchmarkSplit : undefined,
              samplingStratum:
                typeof context.samplingStratum === 'string' ? context.samplingStratum : undefined,
            }
          : undefined,
      gold: { relation: gold.relation },
    })
  })
  return cases
}

/** 计算四类关系评测指标：混淆矩阵、逐类查准/查全/F1、覆盖率、完整准确率与门槛扫描。 */
export function evaluateNewsRelations(
  inputs: NewsRelationEvalInput[],
  options: { thresholds?: number[] } = {},
): NewsRelationEvalReport {
  const thresholds = (options.thresholds && options.thresholds.length > 0
    ? options.thresholds
    : [0.6, 0.7, 0.75, 0.8, 0.85, 0.9]
  )
    .filter((value) => Number.isFinite(value))
    .map((value) => Math.max(0, Math.min(1, value)))
    .sort((left, right) => left - right)

  const emptyMatrix = (): Record<NewsRelationLabel, Record<NewsRelationLabel, number>> => ({
    SAME_OCCURRENCE: { SAME_OCCURRENCE: 0, SAME_STORY: 0, UNRELATED: 0, ROUNDUP: 0 },
    SAME_STORY: { SAME_OCCURRENCE: 0, SAME_STORY: 0, UNRELATED: 0, ROUNDUP: 0 },
    UNRELATED: { SAME_OCCURRENCE: 0, SAME_STORY: 0, UNRELATED: 0, ROUNDUP: 0 },
    ROUNDUP: { SAME_OCCURRENCE: 0, SAME_STORY: 0, UNRELATED: 0, ROUNDUP: 0 },
  })
  const confusionMatrix = emptyMatrix()
  const items = inputs.map((input) => {
    const failed = Boolean(input.error) || !isNewsRelationLabel(input.predicted)
    const predicted = failed ? null : input.predicted
    const confidence =
      typeof input.confidence === 'number' && Number.isFinite(input.confidence)
        ? Math.max(0, Math.min(1, input.confidence))
        : null
    const correct = predicted !== null && predicted === input.gold
    if (predicted !== null) confusionMatrix[input.gold][predicted] += 1
    return {
      caseId: input.caseId,
      gold: input.gold,
      predicted,
      confidence,
      correct,
      error: input.error ?? null,
    }
  })

  const total = items.length
  const evaluatedItems = items.filter((item) => item.predicted !== null)
  const evaluated = evaluatedItems.length
  const correctCount = evaluatedItems.filter((item) => item.correct).length
  const coverage = total > 0 ? evaluated / total : 0
  const accuracy = evaluated > 0 ? correctCount / evaluated : 0
  const completeAccuracy = total > 0 ? correctCount / total : 0

  const perClass: NewsRelationClassMetric[] = NEWS_RELATION_LABELS.map((label) => {
    let support = 0
    let predictedCount = 0
    let truePositive = 0
    let falsePositive = 0
    let falseNegative = 0
    for (const item of evaluatedItems) {
      if (item.gold === label) {
        support += 1
        if (item.predicted === label) truePositive += 1
        else falseNegative += 1
      }
      if (item.predicted === label) {
        predictedCount += 1
        if (item.gold !== label) falsePositive += 1
      }
    }
    const precision = truePositive + falsePositive > 0 ? truePositive / (truePositive + falsePositive) : 0
    const recall = truePositive + falseNegative > 0 ? truePositive / (truePositive + falseNegative) : 0
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0
    return {
      label,
      support,
      predicted: predictedCount,
      truePositive,
      precision: round4(precision),
      recall: round4(recall),
      f1: round4(f1),
    }
  })
  const macroF1 =
    perClass.length > 0 ? round4(perClass.reduce((sum, metric) => sum + metric.f1, 0) / perClass.length) : 0
  const goldLinkCount = inputs.filter(
    (input) => input.gold === 'SAME_OCCURRENCE' || input.gold === 'SAME_STORY',
  ).length

  const thresholdPoints: NewsRelationThresholdPoint[] = thresholds.map((threshold) => {
    let truePositive = 0
    let falsePositive = 0
    let trueNegative = 0
    let falseNegative = 0
    items.forEach((item, index) => {
      const input = inputs[index]
      const goldLink = input
        ? input.gold === 'SAME_OCCURRENCE' || input.gold === 'SAME_STORY'
        : false
      const predictedLink =
        item.predicted === 'SAME_OCCURRENCE' || item.predicted === 'SAME_STORY'
          ? (item.confidence ?? 0) >= threshold
          : false
      if (goldLink && predictedLink) truePositive += 1
      else if (!goldLink && predictedLink) falsePositive += 1
      else if (!goldLink && !predictedLink) trueNegative += 1
      else falseNegative += 1
    })
    const precision = truePositive + falsePositive > 0 ? truePositive / (truePositive + falsePositive) : 0
    const recall = truePositive + falseNegative > 0 ? truePositive / (truePositive + falseNegative) : 0
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0
    return {
      threshold: round4(threshold),
      goldLinks: goldLinkCount,
      predictedLinks: truePositive + falsePositive,
      truePositive,
      falsePositive,
      trueNegative,
      falseNegative,
      precision: round4(precision),
      recall: round4(recall),
      f1: round4(f1),
      coverage: round4(coverage),
      completeAccuracy: round4(completeAccuracy),
    }
  })

  return {
    total,
    evaluated,
    failed: total - evaluated,
    coverage: round4(coverage),
    accuracy: round4(accuracy),
    completeAccuracy: round4(completeAccuracy),
    macroF1,
    confusionMatrix,
    perClass,
    thresholds: thresholdPoints,
    items,
  }
}
