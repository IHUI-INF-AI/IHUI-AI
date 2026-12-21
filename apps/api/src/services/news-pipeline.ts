// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯生产流水线服务端：预筛、独立双评、中文写作、事实核验、人工更正与 SelectBench 校准。
 *
 * 模型调用只走本机 `/v1/chat/completions` 账号池通道（零付费），
 * 模型不可用或预算耗尽时自动回退到共享规则内核，保证流水线始终可用。
 */
import { desc, eq, inArray, sql } from 'drizzle-orm'
import {
  newsCrawlerArticles,
  newsCrawlerSources,
  newsEngineArticleFeedback,
  newsEnginePipelineRuns,
  newsEnginePipelineSettings,
  type NewsCrawlerArticle,
  type NewsCrawlerSource,
} from '@ihui/database'
import {
  NEWS_PIPELINE_VERSION,
  buildHeuristicNewsWriting,
  buildNewsPipelineModelWriting,
  classifyNewsPipelineCategory,
  combineNewsPipelineDualScore,
  evaluateNewsSelectBench,
  estimateNewsModelTokens,
  normalizeNewsPipelineConfig,
  parseNewsPipelineJson,
  parseNewsPipelineScorePass,
  parseNewsPipelineWritingPayload,
  prefilterNewsItem,
  rankNewsSelectBenchModels,
  scoreNewsPassHeuristic,
  validateNewsPipelineWriting,
  type NewsEngineSourceTier,
  type NewsPipelineConfig,
  type NewsPipelineDualScore,
  type NewsPipelineFactCheckResult,
  type NewsPipelineHumanReview,
  type NewsPipelineInput,
  type NewsPipelineJudgment,
  type NewsPipelineModelStep,
  type NewsPipelineScorePass,
  type NewsPipelineWriting,
  type NewsSelectBenchResult,
  type NewsSelectBenchSample,
} from '@ihui/shared/news'
import { config as apiConfig } from '../config/index.js'
import { db } from '../db/index.js'
import { buildInternalCallHeaders } from '../utils/internal-call-headers.js'
import {
  ACCOUNT_POOL_CHAT_SCOPE,
  ACCOUNT_POOL_ONLY_HEADER,
  ACCOUNT_POOL_SERVICE_SUBJECT,
} from './account-pool-gateway.js'
import { parseNewsEngineConfig } from './news-engine.js'
import { recordNewsModelCall } from './news-model-telemetry.js'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function resolveTier(article: NewsCrawlerArticle, source: NewsCrawlerSource): NewsEngineSourceTier {
  const payload = asRecord(article.rawPayload)
  const payloadTier = payload.tier
  if (payloadTier === 'T1' || payloadTier === 'T1_5' || payloadTier === 'T2') return payloadTier
  const sourceConfig = parseNewsEngineConfig(source.selectorConfig)
  const tier = sourceConfig.tier
  if (tier === 'T1' || tier === 'T1_5' || tier === 'T2') return tier
  return source.sourceType === 'rss' ? 'T1_5' : 'T2'
}

function resolveParticipationMode(article: NewsCrawlerArticle, source: NewsCrawlerSource) {
  const payload = asRecord(article.rawPayload)
  const mode = payload.participationMode
  if (mode === 'editorial' || mode === 'hot_signal' || mode === 'isolated') return mode
  const sourceConfig = parseNewsEngineConfig(source.selectorConfig)
  const configured = sourceConfig.participationMode
  if (configured === 'editorial' || configured === 'hot_signal' || configured === 'isolated') {
    return configured
  }
  return 'editorial' as const
}

function buildInput(article: NewsCrawlerArticle, source: NewsCrawlerSource): NewsPipelineInput {
  return {
    title: article.title,
    summary: article.summary ?? '',
    content: article.content ?? undefined,
    sourceName: source.name,
    sourceTier: resolveTier(article, source),
    participationMode: resolveParticipationMode(article, source),
    url: article.originalUrl,
  }
}

export async function getNewsPipelineConfig(): Promise<NewsPipelineConfig> {
  const rows = await db
    .select()
    .from(newsEnginePipelineSettings)
    .where(eq(newsEnginePipelineSettings.id, 1))
    .limit(1)
  return normalizeNewsPipelineConfig(rows[0]?.config)
}

export async function saveNewsPipelineConfig(raw: unknown): Promise<NewsPipelineConfig> {
  const normalized = normalizeNewsPipelineConfig(raw)
  await db
    .insert(newsEnginePipelineSettings)
    .values({ id: 1, config: normalized, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: newsEnginePipelineSettings.id,
      set: { config: normalized, updatedAt: new Date() },
    })
  return normalized
}

interface ModelCallResult {
  text: string
  counted: boolean
}

function finiteTokenCount(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null
}

export async function callNewsPipelineModel(
  model: string,
  system: string,
  user: string,
  maxTokens = 600,
  step: NewsPipelineModelStep = 'unknown',
): Promise<ModelCallResult | null> {
  const trimmed = model.trim()
  if (!trimmed) return null
  const startedAt = Date.now()
  const recordFailure = (errorKind: string): null => {
    recordNewsModelCall({
      step,
      model: trimmed,
      ok: false,
      durationMs: Date.now() - startedAt,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      tokenSource: 'none',
      errorKind,
      recordedAt: new Date().toISOString(),
    })
    return null
  }
  const headers = await buildInternalCallHeaders({
    scope: ACCOUNT_POOL_CHAT_SCOPE,
    subject: ACCOUNT_POOL_SERVICE_SUBJECT,
    extra: { [ACCOUNT_POOL_ONLY_HEADER]: '1' },
  })
  if (!headers) return recordFailure('no_internal_headers')
  try {
    const response = await fetch(`http://127.0.0.1:${apiConfig.PORT}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify({
        model: trimmed,
        stream: false,
        temperature: 0,
        max_tokens: maxTokens,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: AbortSignal.timeout(25_000),
    })
    if (!response.ok) return recordFailure(`http_${response.status}`)
    const payload = asRecord(await response.json())
    const choices = Array.isArray(payload.choices) ? payload.choices : []
    const first = asRecord(choices[0])
    const message = asRecord(first.message)
    const text = typeof message.content === 'string' ? message.content : ''
    if (!text) return recordFailure('empty_content')
    const usage = asRecord(payload.usage)
    const providerPrompt = finiteTokenCount(usage.prompt_tokens)
    const providerCompletion = finiteTokenCount(usage.completion_tokens)
    const providerTotal = finiteTokenCount(usage.total_tokens)
    const hasProviderUsage = providerPrompt !== null || providerCompletion !== null || providerTotal !== null
    const promptTokens = providerPrompt ?? estimateNewsModelTokens(`${system}\n${user}`)
    const completionTokens = providerCompletion ?? estimateNewsModelTokens(text)
    const totalTokens = providerTotal ?? promptTokens + completionTokens
    recordNewsModelCall({
      step,
      model: trimmed,
      ok: true,
      durationMs: Date.now() - startedAt,
      promptTokens,
      completionTokens,
      totalTokens,
      tokenSource: hasProviderUsage ? 'provider' : 'estimated',
      errorKind: null,
      recordedAt: new Date().toISOString(),
    })
    return { text, counted: true }
  } catch (err) {
    const name = err instanceof Error ? err.name : ''
    return recordFailure(name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'network_error')
  }
}

interface RunBudget {
  used: number
  limit: number
  exceeded: boolean
}

function scorePrompt(input: NewsPipelineInput, pass: 'first' | 'second'): { system: string; user: string } {
  const focus =
    pass === 'first'
      ? '首评：重点看信源层级、事件动作是否明确、是否含关键数字。'
      : '复评：重点看摘要信息密度、数字证据是否充分、主体或产品名是否清楚。'
  return {
    system:
      '你是 AI 行业资讯精选评分员。只输出严格 JSON：{"score":0-100整数,"reason":"不超过60字的中文理由"}。同一标准独立判断，不要解释 JSON 之外的内容。',
    user: `${focus}\n信源：${input.sourceName}（${input.sourceTier}）\n标题：${input.title}\n摘要：${input.summary.slice(0, 800)}`,
  }
}

function writePrompt(input: NewsPipelineInput): { system: string; user: string } {
  return {
    system:
      '你是中文 AI 资讯编辑。只输出严格 JSON，字段：title(中文标题，不超过120字，不得新增原文没有的公司或数字)、summary(答案先行摘要，不超过180字)、reason(推荐理由，不超过80字)、translation(原文为外文时给出关键内容中文翻译，否则留空)、category(模型发布|产品应用|开源项目|融资并购|芯片算力|研究评测|政策安全|行业动态)、tags(最多5个标签数组)。',
    user: `信源：${input.sourceName}\n标题：${input.title}\n摘要：${input.summary.slice(0, 1200)}`,
  }
}

function factCheckPrompt(
  input: NewsPipelineInput,
  writing: NewsPipelineWriting,
): { system: string; user: string } {
  return {
    system:
      '你是事实核验员。对照原文检查改写后的标题与摘要是否编造公司、产品、数字或结论。只输出严格 JSON：{"passed":true|false,"issues":["问题描述"]}.',
    user: `原文标题：${input.title}\n原文摘要：${input.summary.slice(0, 1200)}\n改写标题：${writing.title}\n改写摘要：${writing.summary}`,
  }
}

async function resolvePassWithModel(
  input: NewsPipelineInput,
  pass: 'first' | 'second',
  model: string,
  budget: RunBudget,
): Promise<NewsPipelineScorePass> {
  const fallback = scoreNewsPassHeuristic(input, pass)
  if (!model.trim() || budget.used >= budget.limit) {
    if (model.trim() && budget.used >= budget.limit) budget.exceeded = true
    return fallback
  }
  budget.used += 1
  const prompt = scorePrompt(input, pass)
  const result = await callNewsPipelineModel(model, prompt.system, prompt.user, 300, pass === 'first' ? 'scoreFirst' : 'scoreSecond')
  if (!result) return fallback
  const parsed = parseNewsPipelineScorePass(result.text, pass, 'model')
  return parsed ?? fallback
}

async function resolveWriting(
  input: NewsPipelineInput,
  dual: NewsPipelineDualScore,
  sourceText: string,
  model: string,
  budget: RunBudget,
): Promise<NewsPipelineWriting> {
  const fallback = buildHeuristicNewsWriting(input, dual)
  if (!model.trim() || budget.used >= budget.limit) {
    if (model.trim() && budget.used >= budget.limit) budget.exceeded = true
    return fallback
  }
  budget.used += 1
  const prompt = writePrompt(input)
  const result = await callNewsPipelineModel(model, prompt.system, prompt.user, 800, 'write')
  if (!result) return fallback
  const payload = parseNewsPipelineWritingPayload(result.text)
  if (!payload) return fallback
  return buildNewsPipelineModelWriting(input, dual, payload, sourceText)
}

async function resolveFactCheck(
  input: NewsPipelineInput,
  writing: NewsPipelineWriting,
  sourceText: string,
  model: string,
  budget: RunBudget,
): Promise<NewsPipelineFactCheckResult> {
  const deterministic = validateNewsPipelineWriting(writing, sourceText)
  if (!model.trim() || budget.used >= budget.limit) {
    if (model.trim() && budget.used >= budget.limit) budget.exceeded = true
    return deterministic
  }
  budget.used += 1
  const prompt = factCheckPrompt(input, writing)
  const result = await callNewsPipelineModel(model, prompt.system, prompt.user, 300, 'factCheck')
  if (!result) return deterministic
  const obj = parseNewsPipelineJson(result.text)
  if (!obj) return deterministic
  const modelIssues = Array.isArray(obj.issues)
    ? obj.issues.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : []
  const modelPassed = obj.passed !== false
  const issues = [...new Set([...deterministic.issues, ...modelIssues])]
  return {
    passed: deterministic.passed && modelPassed && issues.length === 0,
    issues,
    checkedCompanies: deterministic.checkedCompanies,
  }
}

function applyHumanReview(
  judgment: NewsPipelineJudgment,
  review: NewsPipelineHumanReview,
): NewsPipelineJudgment {
  const writing: NewsPipelineWriting = {
    ...judgment.writing,
    ...(review.correctedFields?.title ? { title: review.correctedFields.title } : {}),
    ...(review.correctedFields?.summary ? { summary: review.correctedFields.summary } : {}),
    ...(review.correctedFields?.reason ? { reason: review.correctedFields.reason } : {}),
    ...(review.correctedFields?.category
      ? { category: review.correctedFields.category as NewsPipelineWriting['category'] }
      : {}),
  }
  const selected =
    typeof review.overrideSelected === 'boolean' ? review.overrideSelected : judgment.selected
  return {
    ...judgment,
    writing,
    selected,
    humanReview: review,
  }
}

function parseJudgment(rawPayload: unknown): NewsPipelineJudgment | null {
  const payload = asRecord(rawPayload)
  const pipeline = payload.pipeline
  if (!pipeline || typeof pipeline !== 'object' || Array.isArray(pipeline)) return null
  const record = pipeline as Record<string, unknown>
  if (typeof record.processedAt !== 'string' || typeof record.selected !== 'boolean') return null
  if (!record.writing || typeof record.writing !== 'object') return null
  return record as unknown as NewsPipelineJudgment
}

export interface NewsPipelineRunSummary {
  runId: string
  status: 'completed' | 'skipped' | 'failed'
  mode: 'heuristic' | 'model' | 'mixed'
  candidates: number
  prefilterPassed: number
  processedCount: number
  selectedCount: number
  modelCalls: number
  budgetLimit: number
  budgetExceeded: boolean
  durationMs: number
  errors: string[]
}

export interface NewsPipelineRunOptions {
  articleIds?: string[]
  limit?: number
  force?: boolean
  triggeredBy?: string
}

export async function runNewsPipeline(
  options: NewsPipelineRunOptions = {},
): Promise<NewsPipelineRunSummary> {
  const startedMs = Date.now()
  const config = await getNewsPipelineConfig()
  if (!config.enabled) {
    return {
      runId: '',
      status: 'skipped',
      mode: 'heuristic',
      candidates: 0,
      prefilterPassed: 0,
      processedCount: 0,
      selectedCount: 0,
      modelCalls: 0,
      budgetLimit: config.budgetLimit,
      budgetExceeded: false,
      durationMs: 0,
      errors: ['流水线已关闭'],
    }
  }

  const sourceRows = await db.select().from(newsCrawlerSources)
  const sourceById = new Map(sourceRows.map((row) => [row.id, row]))

  const articleLimit = options.articleIds?.length
    ? options.articleIds.length
    : Math.max(options.limit ?? config.batchSize, 1)
  let articleRows: NewsCrawlerArticle[]
  if (options.articleIds?.length) {
    articleRows = await db
      .select()
      .from(newsCrawlerArticles)
      .where(inArray(newsCrawlerArticles.id, options.articleIds))
  } else {
    // 未处理集合必须在数据库侧过滤后再截取：先取最近 300 条再筛会把积压较早的文章永久饿死。
    const recentOrder = desc(
      sql`coalesce(${newsCrawlerArticles.publishedAt}, ${newsCrawlerArticles.fetchedAt})`,
    )
    if (options.force) {
      articleRows = await db
        .select()
        .from(newsCrawlerArticles)
        .orderBy(recentOrder)
        .limit(articleLimit)
    } else {
      const pendingCondition = sql`coalesce(${newsCrawlerArticles.rawPayload}->'pipeline'->>'version', '') <> ${String(NEWS_PIPELINE_VERSION)}`
      articleRows = await db
        .select()
        .from(newsCrawlerArticles)
        .where(pendingCondition)
        .orderBy(recentOrder)
        .limit(articleLimit)
    }
  }

  const budget: RunBudget = { used: 0, limit: config.budgetLimit, exceeded: false }
  const errors: string[] = []
  let prefilterPassed = 0
  let selectedCount = 0
  let processedCount = 0
  let modelModeUsed = false
  let heuristicModeUsed = false

  const feedbackRows = articleRows.length
    ? await db
        .select()
        .from(newsEngineArticleFeedback)
        .where(
          inArray(
            newsEngineArticleFeedback.articleId,
            articleRows.map((row) => row.id),
          ),
        )
        .orderBy(desc(newsEngineArticleFeedback.createdAt))
    : []
  const latestFeedbackByArticle = new Map<string, (typeof feedbackRows)[number]>()
  for (const row of feedbackRows) {
    if (!latestFeedbackByArticle.has(row.articleId)) latestFeedbackByArticle.set(row.articleId, row)
  }

  for (const article of articleRows) {
    const source = sourceById.get(article.sourceId)
    if (!source) continue
    try {
      const input = buildInput(article, source)
      const prefilter = prefilterNewsItem(input)
      let selected = false
      let finalScore = 0
      let threshold = 0
      let writing: NewsPipelineWriting
      let factCheck: NewsPipelineFactCheckResult
      let dualSummary = prefilter.reason
      let scores: [NewsPipelineScorePass, NewsPipelineScorePass] = [
        { pass: 'first', score: 0, reason: prefilter.reason, mode: 'heuristic' },
        { pass: 'second', score: 0, reason: prefilter.reason, mode: 'heuristic' },
      ]
      const sourceText = `${input.title} ${input.summary}`.trim()

      if (prefilter.passed) {
        prefilterPassed += 1
        const useModel = config.useModel
        const first = await resolvePassWithModel(
          input,
          'first',
          useModel ? config.models.scoreFirst : '',
          budget,
          )
        const second = await resolvePassWithModel(
          input,
          'second',
          useModel ? config.models.scoreSecond : '',
          budget,
        )
        if (first.mode === 'model' || second.mode === 'model') modelModeUsed = true
        else heuristicModeUsed = true
        const dual = combineNewsPipelineDualScore(input.sourceTier, first, second)
        scores = dual.passes
        finalScore = dual.score
        threshold = dual.threshold
        selected = dual.selected
        dualSummary = dual.summary
        writing = await resolveWriting(
          input,
          dual,
          sourceText,
          useModel ? config.models.write : '',
          budget,
        )
        if (writing.provider === 'model') modelModeUsed = true
        else heuristicModeUsed = true
        factCheck = await resolveFactCheck(
          input,
          writing,
          sourceText,
          useModel ? config.models.factCheck : '',
          budget,
        )
        if (!factCheck.passed) {
          const fallback = buildHeuristicNewsWriting(input, dual)
          writing = { ...fallback, translationStatus: writing.translationStatus, translationExcerpt: writing.translationExcerpt }
          factCheck = validateNewsPipelineWriting(writing, sourceText)
        }
      } else {
        const emptyDual: NewsPipelineDualScore = {
          score: 0,
          threshold: 0,
          selected: false,
          passes: scores,
          summary: prefilter.reason,
        }
        writing = buildHeuristicNewsWriting(input, emptyDual)
        factCheck = { passed: false, issues: [prefilter.reason], checkedCompanies: [] }
      }

      let judgment: NewsPipelineJudgment = {
        version: NEWS_PIPELINE_VERSION,
        mode:
          modelModeUsed && heuristicModeUsed ? 'mixed' : modelModeUsed ? 'model' : 'heuristic',
        processedAt: new Date().toISOString(),
        prefilter,
        scores,
        finalScore,
        threshold,
        selected,
        writing,
        factCheck,
        modelCalls: budget.used,
      }

      const feedback = latestFeedbackByArticle.get(article.id)
      if (feedback) {
        const review: NewsPipelineHumanReview = {
          humanScore: feedback.humanScore,
          overrideSelected: feedback.overrideSelected,
          note: feedback.note ?? undefined,
          reviewedAt: feedback.createdAt.toISOString(),
          correctedFields: asRecord(feedback.correctedFields) as NewsPipelineHumanReview['correctedFields'],
        }
        judgment = applyHumanReview(judgment, review)
        selected = judgment.selected
      }
      if (selected) selectedCount += 1

      const rawPayload = {
        ...asRecord(article.rawPayload),
        pipeline: judgment,
        score: finalScore,
        selected,
        reason: judgment.writing.reason || dualSummary,
      }
      await db
        .update(newsCrawlerArticles)
        .set({ rawPayload, updatedAt: new Date() })
        .where(eq(newsCrawlerArticles.id, article.id))
      processedCount += 1
    } catch (err) {
      errors.push(`${article.id}: ${err instanceof Error ? err.message : '处理失败'}`)
    }
  }

  const durationMs = Date.now() - startedMs
  const mode: NewsPipelineRunSummary['mode'] =
    modelModeUsed && heuristicModeUsed ? 'mixed' : modelModeUsed ? 'model' : 'heuristic'
  const inserted = await db
    .insert(newsEnginePipelineRuns)
    .values({
      status: 'completed',
      mode,
      triggeredBy: options.triggeredBy ?? 'admin',
      finishedAt: new Date(),
      candidates: articleRows.length,
      prefilterPassed,
      selectedCount,
      processedCount,
      modelCalls: budget.used,
      budgetLimit: config.budgetLimit,
      durationMs,
      summary: {
        force: Boolean(options.force),
        modelHint: config.useModel ? config.models : null,
      },
      errors,
    })
    .returning({ id: newsEnginePipelineRuns.id })

  return {
    runId: inserted[0]?.id ?? '',
    status: 'completed',
    mode,
    candidates: articleRows.length,
    prefilterPassed,
    processedCount,
    selectedCount,
    modelCalls: budget.used,
    budgetLimit: config.budgetLimit,
    budgetExceeded: budget.exceeded,
    durationMs,
    errors,
  }
}

export interface NewsPipelineRunView {
  id: string
  status: string
  mode: string
  triggeredBy: string | null
  startedAt: string
  finishedAt: string | null
  candidates: number
  prefilterPassed: number
  selectedCount: number
  processedCount: number
  modelCalls: number
  budgetLimit: number
  durationMs: number | null
  errors: string[]
}

export async function listNewsPipelineRuns(limit = 12): Promise<NewsPipelineRunView[]> {
  const rows = await db
    .select()
    .from(newsEnginePipelineRuns)
    .orderBy(desc(newsEnginePipelineRuns.startedAt))
    .limit(Math.max(1, Math.min(50, limit)))
  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    mode: row.mode,
    triggeredBy: row.triggeredBy,
    startedAt: row.startedAt.toISOString(),
    finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
    candidates: row.candidates,
    prefilterPassed: row.prefilterPassed,
    selectedCount: row.selectedCount,
    processedCount: row.processedCount,
    modelCalls: row.modelCalls,
    budgetLimit: row.budgetLimit,
    durationMs: row.durationMs,
    errors: Array.isArray(row.errors)
      ? row.errors.filter((item): item is string => typeof item === 'string')
      : [],
  }))
}

export interface NewsPipelineArticleView {
  id: string
  title: string
  summary: string
  sourceName: string
  sourceTier: string
  publishedAt: string | null
  processed: boolean
  selected: boolean
  score: number
  reason: string
  writing: NewsPipelineWriting | null
  prefilterPassed: boolean
  factCheckPassed: boolean
  factCheckIssues: string[]
  humanScore: number | null
  overrideSelected: boolean | null
}

export async function listNewsPipelineArticles(limit = 30): Promise<NewsPipelineArticleView[]> {
  const sourceRows = await db.select().from(newsCrawlerSources)
  const sourceById = new Map(sourceRows.map((row) => [row.id, row]))
  const rows = await db
    .select()
    .from(newsCrawlerArticles)
    .orderBy(desc(sql`coalesce(${newsCrawlerArticles.publishedAt}, ${newsCrawlerArticles.fetchedAt})`))
    .limit(Math.max(1, Math.min(80, limit)))
  const feedbackRows = rows.length
    ? await db
        .select()
        .from(newsEngineArticleFeedback)
        .where(
          inArray(
            newsEngineArticleFeedback.articleId,
            rows.map((row) => row.id),
          ),
        )
        .orderBy(desc(newsEngineArticleFeedback.createdAt))
    : []
  const latestFeedback = new Map<string, (typeof feedbackRows)[number]>()
  for (const row of feedbackRows) {
    if (!latestFeedback.has(row.articleId)) latestFeedback.set(row.articleId, row)
  }
  return rows.map((row) => {
    const source = sourceById.get(row.sourceId)
    const payload = asRecord(row.rawPayload)
    const judgment = parseJudgment(row.rawPayload)
    const feedback = latestFeedback.get(row.id)
    const sourceTier = source ? resolveTier(row, source) : 'T2'
    return {
      id: row.id,
      title: judgment?.writing.title || row.title,
      summary: judgment?.writing.summary || row.summary || '',
      sourceName: source?.name ?? '未知信源',
      sourceTier,
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
      processed: Boolean(judgment),
      selected: typeof payload.selected === 'boolean' ? payload.selected : Boolean(judgment?.selected),
      score: typeof payload.score === 'number' ? payload.score : judgment?.finalScore ?? 0,
      reason: typeof payload.reason === 'string' ? payload.reason : judgment?.writing.reason ?? '',
      writing: judgment?.writing ?? null,
      prefilterPassed: judgment?.prefilter.passed ?? false,
      factCheckPassed: judgment?.factCheck.passed ?? false,
      factCheckIssues: judgment?.factCheck.issues ?? [],
      humanScore: feedback?.humanScore ?? null,
      overrideSelected: feedback?.overrideSelected ?? null,
    }
  })
}

export interface SubmitNewsFeedbackInput {
  articleId: string
  humanScore?: number | null
  overrideSelected?: boolean | null
  correctedFields?: NewsPipelineHumanReview['correctedFields']
  note?: string
  judgedBy?: string
}

export async function submitNewsArticleFeedback(input: SubmitNewsFeedbackInput) {
  const rows = await db
    .select()
    .from(newsCrawlerArticles)
    .where(eq(newsCrawlerArticles.id, input.articleId))
    .limit(1)
  const article = rows[0]
  if (!article) throw new Error('资讯条目不存在')

  const correctedFields = input.correctedFields ?? {}
  const feedbackInsert = await db
    .insert(newsEngineArticleFeedback)
    .values({
      articleId: input.articleId,
      humanScore:
        typeof input.humanScore === 'number' && Number.isFinite(input.humanScore)
          ? Math.max(0, Math.min(100, Math.round(input.humanScore)))
          : null,
      overrideSelected: typeof input.overrideSelected === 'boolean' ? input.overrideSelected : null,
      correctedFields,
      note: input.note?.slice(0, 500) ?? null,
      judgedBy: input.judgedBy?.slice(0, 100) ?? 'admin',
    })
    .returning()
  const feedback = feedbackInsert[0]
  if (!feedback) throw new Error('人工反馈保存失败')

  const existing = parseJudgment(article.rawPayload)
  if (existing) {
    const reviewed = applyHumanReview(existing, {
      humanScore: feedback.humanScore,
      overrideSelected: feedback.overrideSelected,
      note: feedback.note ?? undefined,
      reviewedAt: feedback.createdAt.toISOString(),
      correctedFields,
    })
    const payload = asRecord(article.rawPayload)
    await db
      .update(newsCrawlerArticles)
      .set({
        rawPayload: {
          ...payload,
          pipeline: reviewed,
          score: reviewed.finalScore,
          selected: reviewed.selected,
          reason: reviewed.writing.reason || payload.reason,
        },
        updatedAt: new Date(),
      })
      .where(eq(newsCrawlerArticles.id, article.id))
  }
  return {
    id: feedback.id,
    articleId: feedback.articleId,
    humanScore: feedback.humanScore,
    overrideSelected: feedback.overrideSelected,
    correctedFields,
    note: feedback.note,
    createdAt: feedback.createdAt.toISOString(),
  }
}

export interface NewsSelectBenchReport extends NewsSelectBenchResult {
  sampleSource: 'human_feedback'
  synthetic?: { total: number; accuracy: number }
}

async function loadNewsSelectBenchSamples(limit = 500): Promise<NewsSelectBenchSample[]> {
  const feedbackRows = await db
    .select()
    .from(newsEngineArticleFeedback)
    .orderBy(desc(newsEngineArticleFeedback.createdAt))
    .limit(500)
  const sourceRows = await db.select().from(newsCrawlerSources)
  const sourceById = new Map(sourceRows.map((row) => [row.id, row]))
  const latestByArticle = new Map<string, (typeof feedbackRows)[number]>()
  for (const row of feedbackRows) {
    if (!latestByArticle.has(row.articleId)) latestByArticle.set(row.articleId, row)
  }
  const articleIds = [...latestByArticle.keys()]
  const articles = articleIds.length
    ? await db
        .select()
        .from(newsCrawlerArticles)
        .where(inArray(newsCrawlerArticles.id, articleIds))
    : []
  const samples: NewsSelectBenchSample[] = []
  for (const article of articles) {
    const feedback = latestByArticle.get(article.id)
    if (!feedback) continue
    const expected =
      typeof feedback.overrideSelected === 'boolean'
        ? feedback.overrideSelected
        : typeof feedback.humanScore === 'number'
          ? feedback.humanScore >= 80
          : null
    if (expected === null) continue
    const source = sourceById.get(article.sourceId)
    const payload = asRecord(article.rawPayload)
    const tier =
      payload.tier === 'T1' || payload.tier === 'T1_5' || payload.tier === 'T2'
        ? payload.tier
        : source
          ? resolveTier(article, source)
          : 'T2'
    samples.push({
      id: article.id,
      title: article.title,
      summary: article.summary ?? '',
      sourceTier: tier,
      expectedSelected: expected,
    })
  }
  return samples.slice(0, Math.max(1, Math.min(500, limit)))
}

export async function runNewsSelectBench(limit = 500): Promise<NewsSelectBenchReport> {
  const samples = await loadNewsSelectBenchSamples(limit)
  const result = evaluateNewsSelectBench(samples)
  return { ...result, sampleSource: 'human_feedback' }
}

export interface NewsSelectBenchModelEntry {
  model: string
  rank: number
  f1GapFromBest: number
  report: NewsSelectBenchResult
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

/**
 * SelectBench 多模型并排对比：同一批样本用相同双评提示词分别评分，
 * 模型调用失败或输出无法解析的样本不计入该模型指标，并单独统计失败数。
 */
export async function runNewsSelectBenchModelComparison(input: {
  models: string[]
  limit?: number
  samples?: NewsSelectBenchSample[]
}): Promise<NewsSelectBenchModelComparison> {
  const models = [...new Set(input.models.map((m) => m.trim()).filter((m) => m.length > 0))].slice(0, 4)
  if (models.length === 0) throw new Error('至少指定一个用于对比的模型')
  const limit = Math.max(1, Math.min(20, Math.round(input.limit ?? 8)))
  const provided = input.samples && input.samples.length > 0
  const samples = provided ? input.samples!.slice(0, limit) : await loadNewsSelectBenchSamples(limit)
  const ranked: NewsSelectBenchModelEntry[] = []
  for (const model of models) {
    const startedAt = Date.now()
    const evaluatedSamples: NewsSelectBenchSample[] = []
    const predictions: Array<{ score: number; prefilterPassed: boolean; selected?: boolean; threshold?: number }> = []
    let calls = 0
    let callFailures = 0
    let failed = 0
    let prefilterRejected = 0
    for (const sample of samples) {
      const sampleInput: NewsPipelineInput = {
        title: sample.title,
        summary: sample.summary,
        sourceName: 'SelectBench',
        sourceTier: sample.sourceTier,
        participationMode: 'editorial',
      }
      const prefilter = prefilterNewsItem(sampleInput)
      if (!prefilter.passed) {
        prefilterRejected += 1
        evaluatedSamples.push(sample)
        predictions.push({ score: 0, prefilterPassed: false, selected: false })
        continue
      }
      calls += 2
      const firstPrompt = scorePrompt(sampleInput, 'first')
      const secondPrompt = scorePrompt(sampleInput, 'second')
      const [firstResult, secondResult] = await Promise.all([
        callNewsPipelineModel(model, firstPrompt.system, firstPrompt.user, 300, 'scoreFirst'),
        callNewsPipelineModel(model, secondPrompt.system, secondPrompt.user, 300, 'scoreSecond'),
      ])
      if (!firstResult) callFailures += 1
      if (!secondResult) callFailures += 1
      const firstPass = firstResult ? parseNewsPipelineScorePass(firstResult.text, 'first', 'model') : null
      const secondPass = secondResult ? parseNewsPipelineScorePass(secondResult.text, 'second', 'model') : null
      if (!firstPass || !secondPass) {
        failed += 1
        continue
      }
      const dual = combineNewsPipelineDualScore(sample.sourceTier, firstPass, secondPass)
      evaluatedSamples.push(sample)
      predictions.push({
        score: dual.score,
        prefilterPassed: true,
        selected: dual.selected,
        threshold: dual.threshold,
      })
    }
    const report = evaluateNewsSelectBench(evaluatedSamples, predictions)
    ranked.push({
      model,
      rank: 0,
      f1GapFromBest: 0,
      report,
      attempted: samples.length,
      evaluated: evaluatedSamples.length,
      prefilterRejected,
      failed,
      calls,
      callFailures,
      durationMs: Date.now() - startedAt,
    })
  }
  return {
    generatedAt: new Date().toISOString(),
    sampleCount: samples.length,
    sampleSource: provided ? 'provided' : 'human_feedback',
    entries: rankNewsSelectBenchModels(ranked),
  }
}

export function classifyPipelineCategoryForTest(text: string): string {
  return classifyNewsPipelineCategory(text)
}