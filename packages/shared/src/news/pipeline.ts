// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  cleanNewsEngineSummary,
  extractNewsEngineKeywords,
  stableNewsEngineHash,
  stripNewsEngineHtml,
  type NewsEngineParticipationMode,
  type NewsEngineSourceTier,
} from './engine'

/** 资讯生产流水线：预筛、独立双评、写作、事实核验与 SelectBench 校准的共享口径。 */
export const NEWS_PIPELINE_VERSION = 2

export type NewsPipelineStep = 'prefilter' | 'scoreFirst' | 'scoreSecond' | 'write' | 'factCheck'

export interface NewsPipelineModels {
  prefilter: string
  scoreFirst: string
  scoreSecond: string
  write: string
  factCheck: string
}

export interface NewsPipelineConfig {
  enabled: boolean
  useModel: boolean
  models: NewsPipelineModels
  budgetLimit: number
  batchSize: number
}

export const NEWS_PIPELINE_STEP_LABELS: Record<NewsPipelineStep, string> = {
  prefilter: '预筛',
  scoreFirst: '首评',
  scoreSecond: '复评',
  write: '中文写作',
  factCheck: '事实核验',
}

export const NEWS_PIPELINE_TIER_THRESHOLDS: Record<NewsEngineSourceTier, number> = {
  T1: 84,
  T1_5: 82,
  T2: 80,
}

export const NEWS_PIPELINE_DEFAULT_CONFIG: NewsPipelineConfig = {
  enabled: true,
  useModel: false,
  models: {
    prefilter: '',
    scoreFirst: '',
    scoreSecond: '',
    write: '',
    factCheck: '',
  },
  budgetLimit: 40,
  batchSize: 8,
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function asTrimmedString(value: unknown, max = 160): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, Math.floor(n)))
}

export function normalizeNewsPipelineConfig(raw: unknown): NewsPipelineConfig {
  const r = asRecord(raw)
  const models = asRecord(r.models)
  const defaults = NEWS_PIPELINE_DEFAULT_CONFIG
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : defaults.enabled,
    useModel: typeof r.useModel === 'boolean' ? r.useModel : defaults.useModel,
    models: {
      prefilter: asTrimmedString(models.prefilter, 120),
      scoreFirst: asTrimmedString(models.scoreFirst, 120),
      scoreSecond: asTrimmedString(models.scoreSecond, 120),
      write: asTrimmedString(models.write, 120),
      factCheck: asTrimmedString(models.factCheck, 120),
    },
    budgetLimit: clampInt(r.budgetLimit, defaults.budgetLimit, 0, 200),
    batchSize: clampInt(r.batchSize, defaults.batchSize, 1, 30),
  }
}

export interface NewsPipelineInput {
  title: string
  summary: string
  content?: string
  sourceName: string
  sourceTier: NewsEngineSourceTier
  participationMode?: NewsEngineParticipationMode
  url?: string
}

const PRE_FILTER_NOISE_PATTERN =
  /(招聘|活动预告|课程推荐|优惠|折扣|抽奖|广告|带货|直播预告|内推|实习|限时特惠|扫码领取)/i
const ACTION_PATTERN =
  /(发布|推出|上线|开源|更新|升级|融资|收购|合并|合作|突破|亮相|问世|宣布|定稿|获批|裁员|起诉|launch|release|unveil|open[- ]?sourc|raise|acquir|introduc|update|ship|announce|partner)/i
const NUMBER_DETECT_PATTERN = /\d+(?:\.\d+)?/
const NUMBER_GLOBAL_PATTERN = /\d+(?:\.\d+)?/g
const CJK_PATTERN = /[\u3400-\u9fff]/

export interface NewsPipelinePrefilterResult {
  passed: boolean
  score: number
  reason: string
}

export function prefilterNewsItem(input: NewsPipelineInput): NewsPipelinePrefilterResult {
  if (input.participationMode && input.participationMode !== 'editorial') {
    return { passed: false, score: 0, reason: '仅作热度信号或隔离信源，不进入精选' }
  }
  const title = stripNewsEngineHtml(input.title)
  const summary = cleanNewsEngineSummary(input.summary)
  const text = `${title} ${summary}`
  if (title.length < 8) return { passed: false, score: 20, reason: '标题过短，信息不足' }
  if (/^[?？!！。.\s]+$/.test(title)) return { passed: false, score: 10, reason: '标题无有效文本' }
  if (PRE_FILTER_NOISE_PATTERN.test(text)) {
    return { passed: false, score: 25, reason: '疑似推广、招聘或活动预告' }
  }
  if (summary && summary.length < 12 && !ACTION_PATTERN.test(title)) {
    return { passed: false, score: 45, reason: '摘要过短且标题缺少明确事件动作' }
  }
  let score = 70
  if (title.length >= 16) score += 10
  if (summary.length >= 20) score += 8
  if (ACTION_PATTERN.test(text)) score += 8
  if (NUMBER_DETECT_PATTERN.test(text)) score += 4
  return {
    passed: true,
    score: Math.min(100, score),
    reason: score >= 90 ? '预筛通过：标题完整、信息充分' : '预筛通过：具备基本信息量',
  }
}

export interface NewsPipelineScorePass {
  pass: 'first' | 'second'
  score: number
  reason: string
  mode: 'model' | 'heuristic'
}

const PASS_BASE: Record<NewsEngineSourceTier, [number, number]> = {
  T1: [76, 74],
  T1_5: [72, 70],
  T2: [68, 66],
}

function tierLabel(tier: NewsEngineSourceTier): string {
  return tier === 'T1' ? '官方一手' : tier === 'T1_5' ? '官方账号 / 准官方' : '行业媒体 / 个人'
}

export function scoreNewsPassHeuristic(
  input: NewsPipelineInput,
  pass: 'first' | 'second',
): NewsPipelineScorePass {
  const title = stripNewsEngineHtml(input.title)
  const summary = cleanNewsEngineSummary(input.summary)
  const text = `${title} ${summary}`
  const base = PASS_BASE[input.sourceTier][pass === 'first' ? 0 : 1]
  let score = base
  const reasons: string[] = [tierLabel(input.sourceTier)]
  if (title.length >= 8) score += 4
  if (title.length >= 18) {
    score += 2
    reasons.push('标题信息完整')
  }
  if (pass === 'first') {
    if (ACTION_PATTERN.test(text)) {
      score += 12
      reasons.push('含明确事件动作')
    }
    if (NUMBER_DETECT_PATTERN.test(text)) {
      score += 4
      reasons.push('含关键数字')
    }
    if (summary.length >= 20) score += 3
  } else {
    if (summary.length >= 20) {
      score += 5
      reasons.push('有实质摘要')
    }
    if (summary.length >= 60) {
      score += 3
      reasons.push('摘要信息密度较高')
    }
    if (ACTION_PATTERN.test(text)) score += 10
    const numbers = text.match(NUMBER_GLOBAL_PATTERN) ?? []
    if (numbers.length >= 2) {
      score += 4
      reasons.push('多项数字证据')
    }
    if (/[a-z]{3,}/i.test(title)) {
      score += 4
      reasons.push('含明确主体或产品名')
    }
  }
  if (PRE_FILTER_NOISE_PATTERN.test(text)) {
    score -= 30
    reasons.push('疑似推广噪音')
  }
  score = Math.max(0, Math.min(100, Math.round(score)))
  return { pass, score, reason: reasons.join(' · '), mode: 'heuristic' }
}

export function parseNewsPipelineJson(raw: string): Record<string, unknown> | null {
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  if (!trimmed) return null
  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  const candidate = start >= 0 && end > start ? trimmed.slice(start, end + 1) : trimmed
  try {
    const parsed: unknown = JSON.parse(candidate)
    return asRecord(parsed)
  } catch {
    return null
  }
}

export function parseNewsPipelineScorePass(
  raw: string,
  pass: 'first' | 'second',
  mode: 'model' | 'heuristic' = 'model',
): NewsPipelineScorePass | null {
  const obj = parseNewsPipelineJson(raw)
  if (!obj) return null
  const scoreRaw = typeof obj.score === 'number' ? obj.score : Number(obj.score)
  if (!Number.isFinite(scoreRaw)) return null
  const score = Math.max(0, Math.min(100, Math.round(scoreRaw)))
  const reason = asTrimmedString(obj.reason, 160) || '模型未给出理由'
  return { pass, score, reason, mode }
}

export interface NewsPipelineDualScore {
  score: number
  threshold: number
  selected: boolean
  passes: [NewsPipelineScorePass, NewsPipelineScorePass]
  summary: string
}

export function combineNewsPipelineDualScore(
  tier: NewsEngineSourceTier,
  first: NewsPipelineScorePass,
  second: NewsPipelineScorePass,
  overrideSelected?: boolean | null,
): NewsPipelineDualScore {
  const threshold = NEWS_PIPELINE_TIER_THRESHOLDS[tier]
  const score = Math.round((first.score + second.score) / 2)
  const consistent = Math.abs(first.score - second.score) <= 18
  const baseSelected = score >= threshold && Math.min(first.score, second.score) >= threshold - 6
  const selected =
    typeof overrideSelected === 'boolean' ? overrideSelected : baseSelected && consistent
  const summary = `双评均分 ${score}（首评 ${first.score} / 复评 ${second.score}），${tierLabel(tier)}精选线 ${threshold} 分${
    consistent ? '' : '；两次评分偏差较大需人工复核'
  }`
  return { score, threshold, selected, passes: [first, second], summary }
}

export function scoreNewsPipelineHeuristic(input: NewsPipelineInput): NewsPipelineDualScore {
  return combineNewsPipelineDualScore(
    input.sourceTier,
    scoreNewsPassHeuristic(input, 'first'),
    scoreNewsPassHeuristic(input, 'second'),
  )
}

export function isForeignNewsText(title: string, summary: string): boolean {
  const text = `${title} ${summary}`.trim()
  if (!text || CJK_PATTERN.test(text)) return false
  return /[a-z]{3,}/i.test(text)
}

const COMPANY_LEXICON = [
  'OpenAI',
  'Anthropic',
  'Google',
  'DeepMind',
  'Microsoft',
  'Meta',
  'Apple',
  'Amazon',
  'NVIDIA',
  'AMD',
  'Intel',
  'xAI',
  'Tesla',
  'Snowflake',
  'Canva',
  'GitHub',
  '字节跳动',
  '腾讯',
  '阿里巴巴',
  '阿里',
  '百度',
  '华为',
  '小米',
  'DeepSeek',
  '深度求索',
  '月之暗面',
  '智谱',
  'MiniMax',
  '零一万物',
  '商汤',
] as const

export interface NewsPipelineFacts {
  companies: string[]
  products: string[]
  numbers: string[]
}

export function extractNewsPipelineFacts(text: string): NewsPipelineFacts {
  const normalized = text.normalize('NFKC')
  const companies = COMPANY_LEXICON.filter((company) => normalized.includes(company))
  const products = [
    ...new Set(
      (normalized.match(/\b[A-Z][A-Za-z0-9]*(?:[- ][A-Z0-9][A-Za-z0-9]*){0,2}\b/g) ?? []).filter(
        (token) => token.length >= 3 && !(COMPANY_LEXICON as readonly string[]).includes(token),
      ),
    ),
  ].slice(0, 6)
  const numbers = [...new Set((normalized.match(NUMBER_GLOBAL_PATTERN) ?? []).map((value) => value))].slice(0, 8)
  return { companies, products, numbers }
}

export type NewsPipelineCategory =
  | '模型发布'
  | '产品应用'
  | '开源项目'
  | '融资并购'
  | '芯片算力'
  | '研究评测'
  | '政策安全'
  | '行业动态'

export function classifyNewsPipelineCategory(text: string): NewsPipelineCategory {
  if (/(融资|收购|并购|IPO|估值|投资|raise|acquir|funding)/i.test(text)) return '融资并购'
  if (/(开源|GitHub|GitHub|仓库|repo|open[- ]?source)/i.test(text)) return '开源项目'
  if (/(芯片|GPU|算力|半导体|晶圆|CUDA|NVIDIA|AMD)/i.test(text)) return '芯片算力'
  if (/(监管|法规|政策|合规|安全|漏洞|攻击|隐私|诉讼|起诉|罚款)/i.test(text)) return '政策安全'
  if (/(论文|研究|基准|评测|benchmark|paper|实验)/i.test(text)) return '研究评测'
  if (/(模型|大模型|LLM|GPT|Claude|Gemini|DeepSeek|Qwen|推理|参数)/i.test(text)) return '模型发布'
  if (/(应用|功能|上线|发布|更新|升级|插件|工具|Agent|智能体)/i.test(text)) return '产品应用'
  return '行业动态'
}

function truncateText(value: string, max: number): string {
  const trimmed = value.trim()
  if (trimmed.length <= max) return trimmed
  return `${trimmed.slice(0, Math.max(0, max - 1)).trimEnd()}…`
}

function cleanTags(text: string, category: NewsPipelineCategory): string[] {
  const tokens = extractNewsEngineKeywords(text, 8).filter(
    (token) => /^[a-z0-9][a-z0-9.-]*$/i.test(token) && token.length >= 2,
  )
  return [...new Set([...tokens.slice(0, 4), category])].slice(0, 5)
}

export interface NewsPipelineWriting {
  title: string
  summary: string
  reason: string
  translationStatus: 'not_needed' | 'translated' | 'unavailable'
  translationExcerpt: string
  category: NewsPipelineCategory
  tags: string[]
  facts: NewsPipelineFacts
  provider: 'model' | 'heuristic'
}

export function buildHeuristicNewsWriting(
  input: NewsPipelineInput,
  dual: NewsPipelineDualScore,
): NewsPipelineWriting {
  const title = stripNewsEngineHtml(input.title).slice(0, 120)
  const rawSummary = cleanNewsEngineSummary(input.summary)
  const sentences = rawSummary
    .split(/(?<=[。！？.!?])\s*/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
  const answerFirst = sentences.length > 0 ? sentences.slice(0, 2).join(' ') : ''
  const summary = truncateText(
    answerFirst || `${input.sourceName} 报道：${title}。`,
    180,
  )
  const text = `${input.title} ${rawSummary}`
  const category = classifyNewsPipelineCategory(text)
  const foreign = isForeignNewsText(input.title, rawSummary)
  const facts = extractNewsPipelineFacts(text)
  const reasonParts = [`${tierLabel(input.sourceTier)}信源`]
  if (ACTION_PATTERN.test(text)) reasonParts.push('事件动作明确')
  if (facts.numbers.length > 0) reasonParts.push(`含 ${facts.numbers.length} 项关键数字`)
  reasonParts.push(`双评均分 ${dual.score}`)
  return {
    title,
    summary,
    reason: `推荐理由：${reasonParts.join('，')}。`,
    translationStatus: foreign ? 'unavailable' : 'not_needed',
    translationExcerpt: foreign ? '' : summary,
    category,
    tags: cleanTags(text, category),
    facts,
    provider: 'heuristic',
  }
}

export interface NewsPipelineFactCheckResult {
  passed: boolean
  issues: string[]
  checkedCompanies: string[]
}

export function validateNewsPipelineWriting(
  writing: NewsPipelineWriting,
  sourceText: string,
): NewsPipelineFactCheckResult {
  const issues: string[] = []
  const normalizedSource = sourceText.normalize('NFKC')
  const normalizedTitle = writing.title.normalize('NFKC')
  const titleCompanies = COMPANY_LEXICON.filter((company) => normalizedTitle.includes(company))
  const missingCompanies = titleCompanies.filter((company) => !normalizedSource.includes(company))
  if (missingCompanies.length > 0) {
    issues.push(`标题出现原文未提及的公司：${missingCompanies.join('、')}`)
  }
  const sourceNumbers = new Set(normalizedSource.match(NUMBER_GLOBAL_PATTERN) ?? [])
  const titleNumbers = normalizedTitle.match(NUMBER_GLOBAL_PATTERN) ?? []
  const missingNumbers = titleNumbers.filter((value) => !sourceNumbers.has(value))
  if (missingNumbers.length > 0) {
    issues.push(`标题出现原文未提及的数字：${missingNumbers.join('、')}`)
  }
  if (!writing.title.trim()) issues.push('标题为空')
  if (!writing.summary.trim()) issues.push('摘要为空')
  if (writing.title.length > 120) issues.push('标题过长')
  return { passed: issues.length === 0, issues, checkedCompanies: titleCompanies }
}

export function parseNewsPipelineWritingPayload(
  raw: string,
): Partial<Omit<NewsPipelineWriting, 'provider' | 'facts'>> | null {
  const obj = parseNewsPipelineJson(raw)
  if (!obj) return null
  const title = asTrimmedString(obj.title, 160)
  const summary = asTrimmedString(obj.summary, 400)
  if (!title && !summary) return null
  const tagsRaw = Array.isArray(obj.tags) ? obj.tags : []
  const tags = tagsRaw
    .map((tag) => asTrimmedString(tag, 32))
    .filter(Boolean)
    .slice(0, 6)
  const translation = asTrimmedString(obj.translation ?? obj.translationExcerpt, 2000)
  return {
    title,
    summary,
    reason: asTrimmedString(obj.reason, 240),
    translationStatus: translation ? 'translated' : undefined,
    translationExcerpt: translation,
    category: asTrimmedString(obj.category, 24) as NewsPipelineCategory | undefined,
    tags,
  }
}

export function buildNewsPipelineModelWriting(
  input: NewsPipelineInput,
  dual: NewsPipelineDualScore,
  payload: Partial<Omit<NewsPipelineWriting, 'provider' | 'facts'>>,
  sourceText: string,
): NewsPipelineWriting {
  const fallback = buildHeuristicNewsWriting(input, dual)
  const category = payload.category ?? fallback.category
  const title = stripNewsEngineHtml(payload.title || fallback.title).slice(0, 120)
  const summary = truncateText(cleanNewsEngineSummary(payload.summary || fallback.summary) || fallback.summary, 200)
  const writing: NewsPipelineWriting = {
    ...fallback,
    title,
    summary,
    reason: payload.reason ? `推荐理由：${payload.reason.replace(/^推荐理由[:：]\s*/, '')}` : fallback.reason,
    translationStatus: payload.translationExcerpt
      ? 'translated'
      : isForeignNewsText(input.title, input.summary)
        ? 'unavailable'
        : 'not_needed',
    translationExcerpt: payload.translationExcerpt ?? fallback.translationExcerpt,
    category,
    tags: payload.tags && payload.tags.length > 0 ? payload.tags : cleanTags(sourceText, category),
    facts: extractNewsPipelineFacts(sourceText),
    provider: 'model',
  }
  if (!validateNewsPipelineWriting(writing, sourceText).passed) {
    writing.title = fallback.title
  }
  return writing
}

export interface NewsPipelineHumanReview {
  humanScore?: number | null
  overrideSelected?: boolean | null
  note?: string
  reviewedAt: string
  correctedFields?: {
    title?: string
    summary?: string
    reason?: string
    category?: string
  }
}

export interface NewsPipelineJudgment {
  version: number
  mode: 'model' | 'heuristic' | 'mixed'
  processedAt: string
  prefilter: NewsPipelinePrefilterResult
  scores: [NewsPipelineScorePass, NewsPipelineScorePass]
  finalScore: number
  threshold: number
  selected: boolean
  writing: NewsPipelineWriting
  factCheck: NewsPipelineFactCheckResult
  modelCalls: number
  humanReview?: NewsPipelineHumanReview
}

export type NewsSelectBenchExpectedDecision = 'select' | 'reject' | 'either'

export interface NewsSelectBenchSample {
  id?: string
  title: string
  summary: string
  sourceTier: NewsEngineSourceTier
  /** 兼容旧调用：布尔标注；也可用 expectedDecision 明确标注两可 either。 */
  expectedSelected?: boolean
  expectedDecision?: NewsSelectBenchExpectedDecision
}

export interface NewsSelectBenchPrediction {
  index: number
  id: string
  expectedSelected: boolean
  expectedDecision: NewsSelectBenchExpectedDecision
  predictedSelected: boolean
  prefilterPassed: boolean
  score: number
  threshold: number
}

export interface NewsSelectBenchThresholdPoint {
  threshold: number
  selected: number
  truePositive: number
  falsePositive: number
  trueNegative: number
  falseNegative: number
  accuracy: number
  precision: number
  recall: number
  f1: number
}

export interface NewsSelectBenchResult {
  total: number
  eitherCount: number
  truePositive: number
  falsePositive: number
  trueNegative: number
  falseNegative: number
  accuracy: number
  precision: number
  recall: number
  f1: number
  /** 40–90 分每 2 分一档的门槛扫描，便于查看不同门槛下的查准/查全/F1。 */
  thresholdSweep: NewsSelectBenchThresholdPoint[]
  bestThreshold: NewsSelectBenchThresholdPoint | null
  predictions: NewsSelectBenchPrediction[]
  configHash: string
}

export interface NewsSelectBenchPredictionInput {
  score: number
  prefilterPassed: boolean
  selected?: boolean
  threshold?: number
}

export function evaluateNewsSelectBench(
  samples: NewsSelectBenchSample[],
  providedPredictions?: NewsSelectBenchPredictionInput[],
): NewsSelectBenchResult {
  const predictions = samples.map((sample, index) => {
    const expectedDecision: NewsSelectBenchExpectedDecision =
      sample.expectedDecision ?? (sample.expectedSelected ? 'select' : 'reject')
    let prefilterPassed: boolean
    let score: number
    let threshold: number
    let predictedSelected: boolean
    const provided = providedPredictions?.[index]
    if (provided) {
      score = Math.max(0, Math.min(100, Math.round(provided.score)))
      threshold =
        typeof provided.threshold === 'number' && Number.isFinite(provided.threshold)
          ? provided.threshold
          : NEWS_PIPELINE_TIER_THRESHOLDS[sample.sourceTier]
      prefilterPassed = provided.prefilterPassed
      predictedSelected =
        typeof provided.selected === 'boolean' ? provided.selected : prefilterPassed && score >= threshold
    } else {
      const input: NewsPipelineInput = {
        title: sample.title,
        summary: sample.summary,
        sourceName: 'SelectBench',
        sourceTier: sample.sourceTier,
        participationMode: 'editorial',
      }
      const prefilter = prefilterNewsItem(input)
      const dual = scoreNewsPipelineHeuristic(input)
      prefilterPassed = prefilter.passed
      score = dual.score
      threshold = dual.threshold
      predictedSelected = prefilterPassed && dual.selected
    }
    return {
      index,
      id: sample.id ?? `sample-${index + 1}`,
      expectedSelected: expectedDecision === 'select',
      expectedDecision,
      predictedSelected,
      prefilterPassed,
      score,
      threshold,
    }
  })
  let truePositive = 0
  let falsePositive = 0
  let trueNegative = 0
  let falseNegative = 0
  let eitherCount = 0
  for (const item of predictions) {
    if (item.expectedDecision === 'either') {
      eitherCount += 1
      continue
    }
    if (item.expectedSelected && item.predictedSelected) truePositive += 1
    else if (!item.expectedSelected && item.predictedSelected) falsePositive += 1
    else if (!item.expectedSelected && !item.predictedSelected) trueNegative += 1
    else falseNegative += 1
  }
  const total = truePositive + falsePositive + trueNegative + falseNegative
  const precision = truePositive + falsePositive > 0 ? truePositive / (truePositive + falsePositive) : 0
  const recall = truePositive + falseNegative > 0 ? truePositive / (truePositive + falseNegative) : 0
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0
  const accuracy = total > 0 ? (truePositive + trueNegative) / total : 0

  const thresholdSweep: NewsSelectBenchThresholdPoint[] = []
  for (let threshold = 40; threshold <= 90; threshold += 2) {
    let pointTp = 0
    let pointFp = 0
    let pointTn = 0
    let pointFn = 0
    for (const prediction of predictions) {
      if (prediction.expectedDecision === 'either') continue
      const predicted = prediction.prefilterPassed && prediction.score >= threshold
      if (prediction.expectedSelected && predicted) pointTp += 1
      else if (!prediction.expectedSelected && predicted) pointFp += 1
      else if (!prediction.expectedSelected && !predicted) pointTn += 1
      else pointFn += 1
    }
    const pointTotal = pointTp + pointFp + pointTn + pointFn
    const pointPrecision = pointTp + pointFp > 0 ? pointTp / (pointTp + pointFp) : 0
    const pointRecall = pointTp + pointFn > 0 ? pointTp / (pointTp + pointFn) : 0
    const pointF1 =
      pointPrecision + pointRecall > 0
        ? (2 * pointPrecision * pointRecall) / (pointPrecision + pointRecall)
        : 0
    thresholdSweep.push({
      threshold,
      selected: pointTp + pointFp,
      truePositive: pointTp,
      falsePositive: pointFp,
      trueNegative: pointTn,
      falseNegative: pointFn,
      accuracy: pointTotal > 0 ? (pointTp + pointTn) / pointTotal : 0,
      precision: pointPrecision,
      recall: pointRecall,
      f1: pointF1,
    })
  }
  let bestThreshold: NewsSelectBenchThresholdPoint | null = null
  for (const point of thresholdSweep) {
    if (
      bestThreshold === null ||
      point.f1 > bestThreshold.f1 ||
      (point.f1 === bestThreshold.f1 && point.accuracy > bestThreshold.accuracy) ||
      (point.f1 === bestThreshold.f1 &&
        point.accuracy === bestThreshold.accuracy &&
        Math.abs(point.threshold - 70) < Math.abs(bestThreshold.threshold - 70))
    ) {
      bestThreshold = point
    }
  }

  const configHash = stableNewsEngineHash(
    JSON.stringify({ version: NEWS_PIPELINE_VERSION, thresholds: NEWS_PIPELINE_TIER_THRESHOLDS }),
  )
  return {
    total,
    eitherCount,
    truePositive,
    falsePositive,
    trueNegative,
    falseNegative,
    accuracy,
    precision,
    recall,
    f1,
    thresholdSweep,
    bestThreshold,
    predictions,
    configHash,
  }
}

export interface NewsSelectBenchRankable {
  model: string
  report: NewsSelectBenchResult
}

export interface NewsSelectBenchRankedEntry extends NewsSelectBenchRankable {
  rank: number
  f1GapFromBest: number
}

export interface NewsSelectBenchModelEntry extends NewsSelectBenchRankedEntry {
  attempted: number
  evaluated: number
  prefilterRejected: number
  failed: number
  calls: number
  callFailures: number
  durationMs: number
}

export interface NewsSelectBenchModelComparison {
  generatedAt: string
  sampleCount: number
  sampleSource: 'human_feedback' | 'provided'
  entries: NewsSelectBenchModelEntry[]
}

/** 多模型同批样本对比排序：先比 F1，再比准确率、查准率、查全率，仍相同保持传入顺序。 */
export function rankNewsSelectBenchModels<T extends NewsSelectBenchRankable>(
  entries: T[],
): Array<T & { rank: number; f1GapFromBest: number }> {
  const bestF1 = entries.reduce((max, entry) => Math.max(max, entry.report.f1), 0)
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => {
      const ar = a.entry.report
      const br = b.entry.report
      if (br.f1 !== ar.f1) return br.f1 - ar.f1
      if (br.accuracy !== ar.accuracy) return br.accuracy - ar.accuracy
      if (br.precision !== ar.precision) return br.precision - ar.precision
      if (br.recall !== ar.recall) return br.recall - ar.recall
      return a.index - b.index
    })
    .map(({ entry }, index) => ({
      ...entry,
      rank: index + 1,
      f1GapFromBest: Math.round((bestF1 - entry.report.f1) * 10000) / 10000,
    }))
}