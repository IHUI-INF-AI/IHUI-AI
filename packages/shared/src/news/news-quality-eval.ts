// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯流水线质量评测共享口径：预筛（过/拒/均可）与首评写作（防编造、事实覆盖、分类、翻译）评测。
 * 所有出口共用同一套指标与 JSONL 金标解析，错误行给出明确行号。
 */
import type { NewsEngineParticipationMode, NewsEngineSourceTier } from './engine'
import {
  buildHeuristicNewsWriting,
  classifyNewsPipelineCategory,
  extractNewsPipelineFacts,
  prefilterNewsItem,
  scoreNewsPipelineHeuristic,
  validateNewsPipelineWriting,
  type NewsPipelineCategory,
  type NewsPipelineInput,
  type NewsPipelineWriting,
} from './pipeline'

export const NEWS_PREFILTER_DECISIONS = ['pass', 'reject', 'either'] as const
export type NewsPrefilterDecision = (typeof NEWS_PREFILTER_DECISIONS)[number]

const NEWS_WRITING_CATEGORIES: readonly NewsPipelineCategory[] = [
  '模型发布',
  '产品应用',
  '开源项目',
  '融资并购',
  '芯片算力',
  '研究评测',
  '政策安全',
  '行业动态',
]

export interface NewsPrefilterEvalCase {
  caseId: string
  input: NewsPipelineInput
  gold: NewsPrefilterDecision
  /** 不传时用共享规则预筛生成预测；传入可评测外部模型或人工输出。 */
  prediction?: {
    decision?: 'pass' | 'reject' | null
    error?: string | null
  }
}

export interface NewsPrefilterEvalItem {
  caseId: string
  gold: NewsPrefilterDecision
  predicted: 'pass' | 'reject' | null
  correct: boolean | null
  either: boolean
  source: 'heuristic' | 'provided'
  reason: string
  error: string | null
}

export interface NewsPrefilterBenchReport {
  total: number
  eitherCount: number
  scored: number
  evaluated: number
  failed: number
  coverage: number
  accuracy: number
  completeAccuracy: number
  truePositive: number
  falsePositive: number
  trueNegative: number
  falseNegative: number
  precision: number
  recall: number
  f1: number
  items: NewsPrefilterEvalItem[]
}

export interface NewsWritingEvalOutput {
  title: string
  summary: string
  reason?: string
  category?: string
  tags?: string[]
  translationExcerpt?: string
}

export interface NewsWritingEvalGold {
  category?: NewsPipelineCategory
  requiredFacts?: string[]
  forbiddenTerms?: string[]
  translationNeeded?: boolean
}

export interface NewsWritingEvalCase {
  caseId: string
  input: Pick<NewsPipelineInput, 'title' | 'summary'> & Partial<Omit<NewsPipelineInput, 'title' | 'summary'>>
  /** 不传时用共享启发式写作生成基线；传入可评测模型改写结果。 */
  output?: NewsWritingEvalOutput
  error?: string | null
  gold?: NewsWritingEvalGold
}

export interface NewsWritingEvalItem {
  caseId: string
  source: 'heuristic' | 'provided'
  evaluated: boolean
  title: string
  summary: string
  factCheckPassed: boolean
  issues: string[]
  category: string
  categoryCorrect: boolean | null
  requiredFacts: string[]
  missingFacts: string[]
  forbiddenHitTerms: string[]
  translationNeeded: boolean
  translated: boolean
  error: string | null
}

export interface NewsWritingBenchReport {
  total: number
  evaluated: number
  failed: number
  coverage: number
  factCheckPassed: number
  factCheckPassRate: number
  categoryTotal: number
  categoryEvaluated: number
  categoryCorrect: number
  categoryAccuracy: number
  requiredFactsTotal: number
  requiredFactsPreserved: number
  requiredFactCoverage: number
  forbiddenHits: number
  translationNeeded: number
  translationProvided: number
  translationCoverage: number
  lengthCompliant: number
  lengthComplianceRate: number
  avgTitleChars: number
  avgSummaryChars: number
  items: NewsWritingEvalItem[]
}

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function isPrefilterDecision(value: unknown): value is NewsPrefilterDecision {
  return typeof value === 'string' && (NEWS_PREFILTER_DECISIONS as readonly string[]).includes(value)
}

function isNewsWritingCategory(value: unknown): value is NewsPipelineCategory {
  return typeof value === 'string' && (NEWS_WRITING_CATEGORIES as readonly string[]).includes(value)
}

function parseInput(record: Record<string, unknown>, lineNumber: number): NewsPipelineInput {
  const input = asRecord(record.input)
  const title = asString(input.title).trim()
  if (!title) throw new Error(`第 ${lineNumber} 行缺少 input.title`)
  const summary = asString(input.summary).trim()
  const sourceName = asString(input.sourceName).trim() || '外部样本'
  const tierRaw = asString(input.sourceTier)
  const sourceTier: NewsEngineSourceTier =
    tierRaw === 'T1' || tierRaw === 'T1_5' || tierRaw === 'T2' ? tierRaw : 'T2'
  const modeRaw = asString(input.participationMode)
  const participationMode: NewsEngineParticipationMode =
    modeRaw === 'editorial' || modeRaw === 'hot_signal' || modeRaw === 'isolated' ? modeRaw : 'editorial'
  return {
    title,
    summary,
    sourceName,
    sourceTier,
    participationMode,
    url: asString(input.url) || undefined,
    content: asString(input.content) || undefined,
  }
}

/** 解析预筛评测 JSONL 金标，逐行校验并拒绝重复编号。 */
export function parseNewsPrefilterGoldJsonl(text: string): NewsPrefilterEvalCase[] {
  const lines = text.split(/\r?\n/)
  const cases: NewsPrefilterEvalCase[] = []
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
    const record = asRecord(parsed)
    const caseId = asString(record.caseId).trim()
    if (!caseId) throw new Error(`第 ${lineNumber} 行缺少 caseId`)
    if (seen.has(caseId)) throw new Error(`第 ${lineNumber} 行 caseId 重复：${caseId}`)
    const rawGold = record.gold
    const goldDecision =
      typeof rawGold === 'string' ? rawGold : asString(asRecord(rawGold).decision)
    if (!isPrefilterDecision(goldDecision)) {
      throw new Error(`第 ${lineNumber} 行 gold 必须是 pass / reject / either`)
    }
    const input = parseInput(record, lineNumber)
    let prediction: NewsPrefilterEvalCase['prediction']
    const rawPrediction = record.prediction
    if (rawPrediction !== undefined && rawPrediction !== null) {
      const pred = asRecord(rawPrediction)
      const decisionRaw = pred.decision
      if (decisionRaw === undefined && pred.passed === undefined) {
        throw new Error(`第 ${lineNumber} 行 prediction 缺少 decision`)
      }
      const decision =
        decisionRaw === 'pass' || decisionRaw === 'reject'
          ? decisionRaw
          : pred.passed === true
            ? 'pass'
            : pred.passed === false
              ? 'reject'
              : null
      prediction = { decision, error: asString(pred.error) || null }
    }
    seen.add(caseId)
    cases.push({ caseId, input, gold: goldDecision, prediction })
  })
  return cases
}

/** 预筛评测：either 样本不计入分母，失败样本计入 completeAccuracy 分母但不进 accuracy。 */
export function evaluateNewsPrefilterBench(cases: NewsPrefilterEvalCase[]): NewsPrefilterBenchReport {
  let truePositive = 0
  let falsePositive = 0
  let trueNegative = 0
  let falseNegative = 0
  let eitherCount = 0
  let evaluatedCount = 0
  let correctCount = 0
  const items: NewsPrefilterEvalItem[] = cases.map((item) => {
    const either = item.gold === 'either'
    if (either) eitherCount += 1
    const heuristic = prefilterNewsItem(item.input)
    const provided = item.prediction !== undefined
    const errorText = provided ? (item.prediction?.error ?? null) : null
    const decision = provided ? (item.prediction?.decision ?? null) : heuristic.passed ? 'pass' : 'reject'
    const failed = !either && (Boolean(errorText) || decision === null)
    const predicted: 'pass' | 'reject' | null = failed ? null : decision
    const reason =
      provided && item.prediction
        ? item.prediction.decision === null
          ? '外部预测未返回有效判定'
          : '外部预测'
        : heuristic.reason
    if (either) {
      return {
        caseId: item.caseId,
        gold: item.gold,
        predicted,
        correct: null,
        either: true,
        source: provided ? 'provided' : 'heuristic',
        reason,
        error: errorText,
      }
    }
    const correct = predicted !== null && predicted === item.gold
    if (predicted !== null) {
      evaluatedCount += 1
      if (correct) correctCount += 1
      if (item.gold === 'pass' && predicted === 'pass') truePositive += 1
      else if (item.gold === 'reject' && predicted === 'pass') falsePositive += 1
      else if (item.gold === 'reject' && predicted === 'reject') trueNegative += 1
      else falseNegative += 1
    }
    return {
      caseId: item.caseId,
      gold: item.gold,
      predicted,
      correct,
      either: false,
      source: provided ? 'provided' : 'heuristic',
      reason,
      error: errorText,
    }
  })
  const total = cases.length
  const scored = total - eitherCount
  const failed = scored - evaluatedCount
  const coverage = scored > 0 ? evaluatedCount / scored : 0
  const accuracy = evaluatedCount > 0 ? correctCount / evaluatedCount : 0
  const completeAccuracy = scored > 0 ? correctCount / scored : 0
  const precision = truePositive + falsePositive > 0 ? truePositive / (truePositive + falsePositive) : 0
  const recall = truePositive + falseNegative > 0 ? truePositive / (truePositive + falseNegative) : 0
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0
  return {
    total,
    eitherCount,
    scored,
    evaluated: evaluatedCount,
    failed,
    coverage: round4(coverage),
    accuracy: round4(accuracy),
    completeAccuracy: round4(completeAccuracy),
    truePositive,
    falsePositive,
    trueNegative,
    falseNegative,
    precision: round4(precision),
    recall: round4(recall),
    f1: round4(f1),
    items,
  }
}

/** 解析写作评测 JSONL：input 必填，output 可带外部模型改写结果，gold 为可选检查项。 */
export function parseNewsWritingGoldJsonl(text: string): NewsWritingEvalCase[] {
  const lines = text.split(/\r?\n/)
  const cases: NewsWritingEvalCase[] = []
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
    const record = asRecord(parsed)
    const caseId = asString(record.caseId).trim()
    if (!caseId) throw new Error(`第 ${lineNumber} 行缺少 caseId`)
    if (seen.has(caseId)) throw new Error(`第 ${lineNumber} 行 caseId 重复：${caseId}`)
    const input = parseInput(record, lineNumber)
    let output: NewsWritingEvalOutput | undefined
    const rawOutput = record.output
    if (rawOutput !== undefined && rawOutput !== null) {
      const out = asRecord(rawOutput)
      const categoryRaw = asString(out.category)
      output = {
        title: asString(out.title),
        summary: asString(out.summary),
        reason: asString(out.reason) || undefined,
        category: categoryRaw || undefined,
        tags: Array.isArray(out.tags)
          ? out.tags.filter((tag): tag is string => typeof tag === 'string')
          : undefined,
        translationExcerpt: asString(out.translationExcerpt) || undefined,
      }
    }
    const rawGold = record.gold
    let gold: NewsWritingEvalGold | undefined
    if (rawGold !== undefined && rawGold !== null) {
      const goldObj = asRecord(rawGold)
      const categoryRaw = goldObj.category
      if (categoryRaw !== undefined && !isNewsWritingCategory(categoryRaw)) {
        throw new Error(`第 ${lineNumber} 行 gold.category 不在支持的分类中`)
      }
      const stringList = (value: unknown): string[] | undefined =>
        Array.isArray(value)
          ? value.filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0)
          : undefined
      gold = {
        category: categoryRaw as NewsPipelineCategory | undefined,
        requiredFacts: stringList(goldObj.requiredFacts),
        forbiddenTerms: stringList(goldObj.forbiddenTerms),
        translationNeeded: typeof goldObj.translationNeeded === 'boolean' ? goldObj.translationNeeded : undefined,
      }
    }
    seen.add(caseId)
    cases.push({
      caseId,
      input,
      output,
      error: asString(record.error) || null,
      gold,
    })
  })
  return cases
}

function buildEvalWriting(
  output: NewsWritingEvalOutput,
  sourceText: string,
): NewsPipelineWriting {
  const category: NewsPipelineCategory = isNewsWritingCategory(output.category)
    ? output.category
    : classifyNewsPipelineCategory(`${output.title} ${output.summary}`)
  const translationExcerpt = output.translationExcerpt ?? ''
  return {
    title: output.title,
    summary: output.summary,
    reason: output.reason ?? '',
    translationStatus: translationExcerpt ? 'translated' : 'not_needed',
    translationExcerpt,
    category,
    tags: output.tags ?? [],
    facts: extractNewsPipelineFacts(sourceText),
    provider: 'model',
  }
}

/** 写作评测：防编造事实核验、分类准确率、必含事实覆盖率、禁用词命中、翻译覆盖与长度合规。 */
export function evaluateNewsWritingBench(cases: NewsWritingEvalCase[]): NewsWritingBenchReport {
  let evaluatedCount = 0
  let factCheckPassed = 0
  let categoryTotal = 0
  let categoryEvaluated = 0
  let categoryCorrect = 0
  let requiredFactsTotal = 0
  let requiredFactsPreserved = 0
  let forbiddenHits = 0
  let translationNeeded = 0
  let translationProvided = 0
  let lengthCompliant = 0
  let titleCharsTotal = 0
  let summaryCharsTotal = 0

  const items: NewsWritingEvalItem[] = cases.map((item) => {
    const provided = item.output !== undefined
    const sourceText = `${item.input.title}\n${item.input.summary}\n${item.input.content ?? ''}`
    let output: NewsWritingEvalOutput
    if (provided && item.output) {
      output = item.output
    } else {
      const heuristic = buildHeuristicNewsWriting(
        {
          ...item.input,
          sourceName: item.input.sourceName ?? '外部样本',
          sourceTier: item.input.sourceTier ?? 'T2',
          summary: item.input.summary,
          title: item.input.title,
        },
        scoreNewsPipelineHeuristic({
          ...item.input,
          sourceName: item.input.sourceName ?? '外部样本',
          sourceTier: item.input.sourceTier ?? 'T2',
          summary: item.input.summary,
          title: item.input.title,
        }),
      )
      output = {
        title: heuristic.title,
        summary: heuristic.summary,
        reason: heuristic.reason,
        category: heuristic.category,
        tags: heuristic.tags,
        translationExcerpt: heuristic.translationExcerpt,
      }
    }
    const errorText = item.error ?? null
    const hasContent = Boolean(output.title.trim() || output.summary.trim())
    const evaluated = !errorText && hasContent
    const writing = buildEvalWriting(output, sourceText)
    const factCheck = validateNewsPipelineWriting(writing, sourceText)
    const issues = [...factCheck.issues]
    const categoryKnown = isNewsWritingCategory(output.category)
    if (output.category && !categoryKnown) issues.push(`分类不在受支持分类中：${output.category}`)
    const summaryLength = writing.summary.trim().length
    const titleLength = writing.title.trim().length
    if (summaryLength > 200) issues.push('摘要超过 200 字')
    const lengthOk = evaluated && titleLength <= 120 && summaryLength <= 200
    const category: string = isNewsWritingCategory(output.category)
      ? output.category
      : writing.category
    const goldCategory = item.gold?.category
    const isCategoryCorrect = goldCategory ? evaluated && category === goldCategory : null
    if (goldCategory) {
      categoryTotal += 1
      if (evaluated) categoryEvaluated += 1
      if (isCategoryCorrect) categoryCorrect += 1
    }
    const requiredFacts = item.gold?.requiredFacts ?? []
    const combined = `${writing.title}\n${writing.summary}`
    const missingFacts = evaluated
      ? requiredFacts.filter((fact) => !combined.includes(fact))
      : requiredFacts
    requiredFactsTotal += requiredFacts.length
    if (evaluated) requiredFactsPreserved += requiredFacts.length - missingFacts.length
    const forbiddenHitTerms = evaluated
      ? (item.gold?.forbiddenTerms ?? []).filter((term) => combined.includes(term))
      : []
    forbiddenHits += forbiddenHitTerms.length
    const translationNeededFlag = item.gold?.translationNeeded === true
    const translated = Boolean(writing.translationExcerpt.trim())
    if (translationNeededFlag) {
      translationNeeded += 1
      if (translated && evaluated) translationProvided += 1
    }
    if (evaluated) {
      evaluatedCount += 1
      if (factCheck.passed) factCheckPassed += 1
      if (lengthOk) lengthCompliant += 1
      titleCharsTotal += titleLength
      summaryCharsTotal += summaryLength
    }
    return {
      caseId: item.caseId,
      source: provided ? 'provided' : 'heuristic',
      evaluated,
      title: writing.title,
      summary: writing.summary,
      factCheckPassed: evaluated && factCheck.passed,
      issues: errorText ? [...issues, errorText] : issues,
      category,
      categoryCorrect: isCategoryCorrect,
      requiredFacts,
      missingFacts,
      forbiddenHitTerms,
      translationNeeded: translationNeededFlag,
      translated,
      error: errorText,
    }
  })

  const total = cases.length
  const failed = total - evaluatedCount
  return {
    total,
    evaluated: evaluatedCount,
    failed,
    coverage: round4(total > 0 ? evaluatedCount / total : 0),
    factCheckPassed,
    factCheckPassRate: round4(evaluatedCount > 0 ? factCheckPassed / evaluatedCount : 0),
    categoryTotal,
    categoryEvaluated,
    categoryCorrect,
    categoryAccuracy: round4(categoryEvaluated > 0 ? categoryCorrect / categoryEvaluated : 0),
    requiredFactsTotal,
    requiredFactsPreserved,
    requiredFactCoverage: round4(
      requiredFactsTotal > 0 ? requiredFactsPreserved / requiredFactsTotal : 0,
    ),
    forbiddenHits,
    translationNeeded,
    translationProvided,
    translationCoverage: round4(translationNeeded > 0 ? translationProvided / translationNeeded : 0),
    lengthCompliant,
    lengthComplianceRate: round4(evaluatedCount > 0 ? lengthCompliant / evaluatedCount : 0),
    avgTitleChars: round4(evaluatedCount > 0 ? titleCharsTotal / evaluatedCount : 0),
    avgSummaryChars: round4(evaluatedCount > 0 ? summaryCharsTotal / evaluatedCount : 0),
    items,
  }
}
