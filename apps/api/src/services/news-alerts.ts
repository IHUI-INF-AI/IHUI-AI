// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯情报提醒服务。
 *
 * - 规则存 `user_preferences`（group=news_alerts, key=rules_v1），零新表、零迁移；
 * - 站内提醒与投递记录复用 `notifications`（type=news_alert，幂等键防重复投递）；
 * - 外部渠道仅允许飞书 / 钉钉官方自定义机器人 Webhook，发送前二次校验域名，防止 SSRF；
 * - 定时扫描每 5 分钟运行一次，单个 API 实例可通过 `NEWS_ALERTS_SCHEDULER_ENABLED=false` 关闭。
 */
import { randomUUID } from 'node:crypto'
import { and, desc, eq, gte, or } from 'drizzle-orm'
import { newsArticles, notifications, userPreferences } from '@ihui/database'
import {
  NEWS_ALERT_CHANNELS,
  NEWS_ALERT_DELIVERY_TYPE,
  buildNewsAlertDingtalkMarkdown,
  buildNewsAlertFeishuCard,
  emptyNewsAlertOverview,
  formatNewsAlertPlainText,
  matchNewsAlertRule,
  normalizeNewsAlertInput,
  parseNewsAlertDelivery,
  parseNewsAlertRule,
  parseNewsAlertWebhookResponse,
  validateNewsAlertRuleInput,
  validateNewsAlertWebhookUrl,
  type NewsAlertArticle,
  type NewsAlertChannel,
  type NewsAlertChannelResult,
  type NewsAlertDelivery,
  type NewsAlertDeliveryStatus,
  type NewsAlertOverview,
  type NewsAlertRule,
  type NewsAlertRuleInput,
} from '@ihui/shared/news'
import { config } from '../config/index.js'
import { db } from '../db/index.js'
import { createNotificationIdempotent } from '../db/notification-queries.js'
import { logger } from '../utils/logger.js'

const PREF_GROUP = 'news_alerts'
const PREF_KEY = 'rules_v1'
const SCAN_LOOKBACK_MS = 48 * 60 * 60 * 1000
const SCAN_OVERLAP_MS = 5 * 60 * 1000
const MAX_CANDIDATES = 80
const MAX_MATCHES_PER_RULE = 4
const DELIVERY_HISTORY_LIMIT = 50
const WEBHOOK_TIMEOUT_MS = 8000
const SCHEDULER_INTERVAL_MS = 5 * 60 * 1000
const SCHEDULER_INITIAL_DELAY_MS = 20 * 1000

export class NewsAlertError extends Error {
  statusCode: number
  constructor(message: string, statusCode = 400) {
    super(message)
    this.name = 'NewsAlertError'
    this.statusCode = statusCode
  }
}

interface CandidateRow {
  id: string
  title: string
  originalTitle: string | null
  summary: string | null
  content: string
  recommendReason: string | null
  topicTags: unknown
  aiScore: number | null
  isSelected: boolean
  sourceUrl: string | null
  publishedAt: Date | null
  originalPublishedAt: Date | null
  createdAt: Date
  ingestSource: string | null
}

function siteUrl(): string {
  const explicit = process.env.NEWS_ALERT_SITE_URL?.trim()
  if (explicit) return explicit.replace(/\/+$/, '')
  const publicUrl = config.PUBLIC_BASE_URL.trim()
  return (publicUrl || 'https://aizhs.top').replace(/\/+$/, '')
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, Math.max(1, max - 1))}…` : value
}

function hostnameOf(url: string | null): string {
  if (!url) return ''
  try {
    return new URL(url).hostname.replace(/^www\./i, '')
  } catch {
    return ''
  }
}

function stringArray(value: unknown, max = 12): string[] {
  if (!Array.isArray(value)) return []
  const out: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const text = item.trim()
    if (!text) continue
    out.push(text)
    if (out.length >= max) break
  }
  return out
}

function stripHtml(value: string): string {
  return value
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function toArticle(row: CandidateRow): NewsAlertArticle {
  const sourceName = hostnameOf(row.sourceUrl) || row.ingestSource || 'IHUI 情报台'
  return {
    id: String(row.id),
    title: row.title,
    originalTitle: row.originalTitle,
    summary: row.summary,
    content: stripHtml(row.content).slice(0, 6000),
    recommendReason: row.recommendReason,
    topicTags: stringArray(row.topicTags),
    aiScore: row.aiScore,
    isSelected: row.isSelected,
    sourceName,
    sourceUrl: row.sourceUrl,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
  }
}

function parseStoredRules(value: string | null): NewsAlertRule[] {
  if (!value) return []
  try {
    const parsed: unknown = JSON.parse(value)
    if (!Array.isArray(parsed)) return []
    return parsed.map(parseNewsAlertRule).filter((rule): rule is NewsAlertRule => rule !== null)
  } catch {
    return []
  }
}

async function readRules(userId: string): Promise<NewsAlertRule[]> {
  const rows = await db
    .select({ value: userPreferences.value })
    .from(userPreferences)
    .where(
      and(
        eq(userPreferences.userId, userId),
        eq(userPreferences.group, PREF_GROUP),
        eq(userPreferences.key, PREF_KEY),
      ),
    )
    .limit(1)
  return parseStoredRules(rows[0]?.value ?? null)
}

async function writeRules(userId: string, rules: NewsAlertRule[]): Promise<void> {
  const now = new Date()
  const value = JSON.stringify(rules)
  await db
    .insert(userPreferences)
    .values({
      userId,
      group: PREF_GROUP,
      key: PREF_KEY,
      value,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [userPreferences.userId, userPreferences.group, userPreferences.key],
      set: { value, updatedAt: now },
    })
}

function buildOverview(rules: NewsAlertRule[], deliveries: NewsAlertDelivery[]): NewsAlertOverview {
  return { ...emptyNewsAlertOverview(), rules, deliveries }
}

async function readDeliveries(userId: string): Promise<NewsAlertDelivery[]> {
  const rows = await db
    .select({ id: notifications.id, data: notifications.data, createdAt: notifications.createdAt })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.type, NEWS_ALERT_DELIVERY_TYPE)))
    .orderBy(desc(notifications.createdAt))
    .limit(DELIVERY_HISTORY_LIMIT)

  const deliveries: NewsAlertDelivery[] = []
  for (const row of rows) {
    const data =
      row.data && typeof row.data === 'object' && !Array.isArray(row.data)
        ? (row.data as Record<string, unknown>)
        : {}
    const delivery = parseNewsAlertDelivery({
      ...data,
      id: row.id,
      createdAt: row.createdAt.toISOString(),
    })
    if (delivery) deliveries.push(delivery)
  }
  return deliveries
}

export async function getNewsAlertOverview(userId: string): Promise<NewsAlertOverview> {
  const [rules, deliveries] = await Promise.all([readRules(userId), readDeliveries(userId)])
  return buildOverview(rules, deliveries)
}

export async function createNewsAlertRule(
  userId: string,
  rawInput: Partial<NewsAlertRuleInput>,
): Promise<NewsAlertOverview> {
  const input = normalizeNewsAlertInput(rawInput)
  const invalid = validateNewsAlertRuleInput(input)
  if (invalid) throw new NewsAlertError(invalid, 400)
  const rules = await readRules(userId)
  if (rules.length >= emptyNewsAlertOverview().limits.maxRules) {
    throw new NewsAlertError(
      `最多创建 ${emptyNewsAlertOverview().limits.maxRules} 条提醒规则，请先删除不用的规则`,
      400,
    )
  }
  const now = new Date().toISOString()
  const rule: NewsAlertRule = {
    ...input,
    id: randomUUID(),
    createdAt: now,
    updatedAt: now,
    lastRunAt: null,
    lastMatchAt: null,
  }
  rules.push(rule)
  await writeRules(userId, rules)
  return buildOverview(rules, await readDeliveries(userId))
}

export async function updateNewsAlertRule(
  userId: string,
  ruleId: string,
  rawInput: Partial<NewsAlertRuleInput>,
): Promise<NewsAlertOverview> {
  const input = normalizeNewsAlertInput(rawInput)
  const invalid = validateNewsAlertRuleInput(input)
  if (invalid) throw new NewsAlertError(invalid, 400)
  const rules = await readRules(userId)
  const index = rules.findIndex((rule) => rule.id === ruleId)
  if (index < 0) throw new NewsAlertError('提醒规则不存在或已被删除', 404)
  const current = rules[index]
  if (!current) throw new NewsAlertError('提醒规则不存在或已被删除', 404)
  rules[index] = {
    ...input,
    id: current.id,
    createdAt: current.createdAt,
    updatedAt: new Date().toISOString(),
    lastRunAt: current.lastRunAt,
    lastMatchAt: current.lastMatchAt,
  }
  await writeRules(userId, rules)
  return buildOverview(rules, await readDeliveries(userId))
}

export async function deleteNewsAlertRule(
  userId: string,
  ruleId: string,
): Promise<NewsAlertOverview> {
  const rules = await readRules(userId)
  const next = rules.filter((rule) => rule.id !== ruleId)
  if (next.length === rules.length) throw new NewsAlertError('提醒规则不存在或已被删除', 404)
  await writeRules(userId, next)
  return buildOverview(next, await readDeliveries(userId))
}

function aggregateStatus(results: NewsAlertChannelResult[]): NewsAlertDeliveryStatus {
  if (results.length === 0) return 'pending'
  if (results.some((item) => item.status === 'pending')) return 'pending'
  const hasSent = results.some((item) => item.status === 'sent')
  const hasFailed = results.some((item) => item.status === 'failed' || item.status === 'unknown')
  if (!hasFailed) return 'sent'
  return hasSent ? 'partial' : 'failed'
}

async function postWebhook(
  channel: Exclude<NewsAlertChannel, 'in_app'>,
  url: string,
  payload: Record<string, unknown>,
): Promise<NewsAlertChannelResult> {
  const urlError = validateNewsAlertWebhookUrl(channel, url)
  if (urlError) return { channel, status: 'failed', detail: urlError }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS)
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    const text = await response.text()
    const parsed = parseNewsAlertWebhookResponse(channel, response.status, text)
    return { channel, status: parsed.ok ? 'sent' : 'failed', detail: parsed.detail }
  } catch (error) {
    const isAbort = error instanceof Error && error.name === 'AbortError'
    return {
      channel,
      status: 'unknown',
      detail: isAbort
        ? '请求超时，送达状态未知，不会自动重试'
        : '网络异常，送达状态未知，不会自动重试',
    }
  } finally {
    clearTimeout(timer)
  }
}

async function runChannels(
  rule: NewsAlertRule,
  article: NewsAlertArticle,
  reasons: string[],
  options: { test?: boolean } = {},
): Promise<NewsAlertChannelResult[]> {
  const results: NewsAlertChannelResult[] = []
  const context = {
    ruleName: rule.name,
    article,
    reasons,
    siteUrl: siteUrl(),
  }
  for (const channel of NEWS_ALERT_CHANNELS) {
    if (!rule.channels.includes(channel)) continue
    if (channel === 'in_app') {
      results.push({
        channel,
        status: 'sent',
        detail: options.test ? '测试站内提醒已写入' : '已写入站内提醒',
      })
      continue
    }
    if (channel === 'feishu') {
      results.push(
        await postWebhook(channel, rule.feishuWebhookUrl, buildNewsAlertFeishuCard(context)),
      )
      continue
    }
    results.push(
      await postWebhook(channel, rule.dingtalkWebhookUrl, buildNewsAlertDingtalkMarkdown(context)),
    )
  }
  return results
}

async function claimAndDeliver(
  userId: string,
  rule: NewsAlertRule,
  article: NewsAlertArticle,
  reasons: string[],
): Promise<NewsAlertDeliveryStatus | null> {
  const summary = truncate(article.summary ?? '', 300)
  const idempotencyKey = `news-alert:${rule.id}:${article.id}`
  const baseData: Record<string, unknown> = {
    ruleId: rule.id,
    ruleName: rule.name,
    articleId: article.id,
    title: article.title,
    summary,
    sourceName: article.sourceName ?? '',
    sourceUrl: article.sourceUrl ?? '',
    aiScore: typeof article.aiScore === 'number' ? article.aiScore : null,
    matchedReasons: reasons,
    channels: rule.channels,
    channelResults: [],
    status: 'pending',
  }
  const claim = await createNotificationIdempotent({
    userId,
    type: NEWS_ALERT_DELIVERY_TYPE,
    title: truncate(`情报提醒 · ${rule.name}：${article.title}`, 250),
    content: formatNewsAlertPlainText({
      ruleName: rule.name,
      article,
      reasons,
      siteUrl: siteUrl(),
    }),
    data: baseData,
    idempotencyKey,
  })
  if (!claim.created) return null

  let channelResults: NewsAlertChannelResult[]
  try {
    channelResults = await runChannels(rule, article, reasons)
  } catch {
    channelResults = rule.channels.map((channel) => ({
      channel,
      status: 'failed',
      detail: '投递过程异常，请稍后重试',
    }))
  }
  const status = aggregateStatus(channelResults)
  await db
    .update(notifications)
    .set({ data: { ...baseData, channelResults, status } })
    .where(eq(notifications.id, claim.notification.id))
  return status
}

async function loadCandidates(since: Date): Promise<CandidateRow[]> {
  return db
    .select({
      id: newsArticles.id,
      title: newsArticles.title,
      originalTitle: newsArticles.originalTitle,
      summary: newsArticles.summary,
      content: newsArticles.content,
      recommendReason: newsArticles.recommendReason,
      topicTags: newsArticles.topicTags,
      aiScore: newsArticles.aiScore,
      isSelected: newsArticles.isSelected,
      sourceUrl: newsArticles.sourceUrl,
      publishedAt: newsArticles.publishedAt,
      originalPublishedAt: newsArticles.originalPublishedAt,
      createdAt: newsArticles.createdAt,
      ingestSource: newsArticles.ingestSource,
    })
    .from(newsArticles)
    .where(
      and(
        eq(newsArticles.isPublished, true),
        eq(newsArticles.status, 1),
        or(
          gte(newsArticles.publishedAt, since),
          gte(newsArticles.originalPublishedAt, since),
          gte(newsArticles.createdAt, since),
        ),
      ),
    )
    .orderBy(desc(newsArticles.publishedAt), desc(newsArticles.createdAt))
    .limit(MAX_CANDIDATES)
}

export interface NewsAlertScanSummary {
  scannedRules: number
  matched: number
  delivered: number
  failed: number
  pending: number
  skipped: number
}

/**
 * 扫描某个用户的提醒规则并投递。`ruleId` 存在时只跑指定规则（便于前端「立即扫描」）。
 */
export async function scanNewsAlertsForUser(
  userId: string,
  ruleId?: string,
): Promise<NewsAlertScanSummary> {
  const now = new Date()
  const rules = await readRules(userId)
  const summary: NewsAlertScanSummary = {
    scannedRules: 0,
    matched: 0,
    delivered: 0,
    failed: 0,
    pending: 0,
    skipped: 0,
  }
  if (rules.length === 0) return summary

  let changed = false
  for (const rule of rules) {
    if (ruleId && rule.id !== ruleId) continue
    if (!ruleId && !rule.enabled) continue
    summary.scannedRules += 1
    const previousRun = rule.lastRunAt ? new Date(rule.lastRunAt) : null
    const since = previousRun
      ? new Date(
          Math.max(previousRun.getTime() - SCAN_OVERLAP_MS, now.getTime() - SCAN_LOOKBACK_MS),
        )
      : new Date(now.getTime() - SCAN_LOOKBACK_MS)

    let matchedCount = 0
    try {
      const candidates = await loadCandidates(since)
      for (const row of candidates) {
        if (matchedCount >= MAX_MATCHES_PER_RULE) break
        const article = toArticle(row)
        const match = matchNewsAlertRule(rule, article)
        if (!match.matched) continue
        matchedCount += 1
        summary.matched += 1
        const status = await claimAndDeliver(userId, rule, article, match.reasons)
        if (status === null) summary.skipped += 1
        else if (status === 'sent') summary.delivered += 1
        else if (status === 'partial') summary.delivered += 1
        else if (status === 'pending') summary.pending += 1
        else summary.failed += 1
      }
    } catch (error) {
      logger.warn('[news-alerts] 规则扫描失败', {
        ruleId: rule.id,
        error: error instanceof Error ? error.message : String(error),
      })
    }

    rule.lastRunAt = now.toISOString()
    rule.updatedAt = now.toISOString()
    if (matchedCount > 0) rule.lastMatchAt = now.toISOString()
    changed = true
  }
  if (changed) await writeRules(userId, rules)
  return summary
}

/** 扫描全部用户的提醒规则（定时器调用）。 */
export async function scanAllNewsAlerts(): Promise<{
  users: number
  matched: number
  delivered: number
}> {
  const rows = await db
    .select({ userId: userPreferences.userId, value: userPreferences.value })
    .from(userPreferences)
    .where(and(eq(userPreferences.group, PREF_GROUP), eq(userPreferences.key, PREF_KEY)))
    .limit(1000)

  let users = 0
  let matched = 0
  let delivered = 0
  for (const row of rows) {
    const rules = parseStoredRules(row.value)
    if (!rules.some((rule) => rule.enabled)) continue
    try {
      const summary = await scanNewsAlertsForUser(row.userId)
      users += 1
      matched += summary.matched
      delivered += summary.delivered
    } catch (error) {
      logger.warn('[news-alerts] 用户扫描失败', {
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
  return { users, matched, delivered }
}

const TEST_ARTICLE: NewsAlertArticle = {
  id: '',
  title: '测试提醒：Claude 编程能力更新（示例消息）',
  summary:
    '这是一条来自 IHUI 情报台订阅规则的测试提醒，用于确认站内提醒与机器人 Webhook 已正确配置。',
  sourceName: 'IHUI-AI 情报台',
  aiScore: 92,
  isSelected: true,
  topicTags: ['anthropic', 'coding'],
}

/** 测试规则：站内渠道写入一条测试通知，外部渠道发送一条示例卡片。 */
export async function testNewsAlertRule(
  userId: string,
  ruleId: string,
): Promise<{ ok: boolean; results: NewsAlertChannelResult[] }> {
  const rules = await readRules(userId)
  const rule = rules.find((item) => item.id === ruleId)
  if (!rule) throw new NewsAlertError('提醒规则不存在或已被删除', 404)
  const reasons = ['这是一条测试消息，用于验证提醒渠道']
  if (rule.channels.includes('in_app')) {
    const baseData: Record<string, unknown> = {
      ruleId: rule.id,
      ruleName: rule.name,
      articleId: '',
      title: TEST_ARTICLE.title,
      summary: TEST_ARTICLE.summary ?? '',
      sourceName: TEST_ARTICLE.sourceName ?? '',
      sourceUrl: '',
      aiScore: TEST_ARTICLE.aiScore ?? null,
      matchedReasons: reasons,
      channels: rule.channels,
      channelResults: [],
      status: 'pending',
      isTest: true,
    }
    const claim = await createNotificationIdempotent({
      userId,
      type: NEWS_ALERT_DELIVERY_TYPE,
      title: truncate(`【测试】情报提醒 · ${rule.name}`, 250),
      content: formatNewsAlertPlainText({
        ruleName: rule.name,
        article: TEST_ARTICLE,
        reasons,
        siteUrl: siteUrl(),
      }),
      data: baseData,
      idempotencyKey: `news-alert-test:${rule.id}:${Date.now()}`,
    })
    if (claim.created) {
      const results = await runChannels(rule, TEST_ARTICLE, reasons, { test: true })
      const status = aggregateStatus(results)
      await db
        .update(notifications)
        .set({ data: { ...baseData, channelResults: results, status } })
        .where(eq(notifications.id, claim.notification.id))
      return { ok: results.every((item) => item.status === 'sent'), results }
    }
  }
  const results = await runChannels(rule, TEST_ARTICLE, reasons, { test: true })
  return { ok: results.every((item) => item.status === 'sent'), results }
}

let schedulerTimer: ReturnType<typeof setInterval> | null = null
let initialTimer: ReturnType<typeof setTimeout> | null = null
let scanning = false

async function schedulerTick(): Promise<void> {
  if (scanning) return
  scanning = true
  try {
    const result = await scanAllNewsAlerts()
    if (result.users > 0) logger.info('[news-alerts] 定时扫描完成', result)
  } catch (error) {
    logger.warn('[news-alerts] 定时扫描失败', {
      error: error instanceof Error ? error.message : String(error),
    })
  } finally {
    scanning = false
  }
}

/** 启动资讯提醒定时扫描（5 分钟一次；测试环境不启动）。 */
export function startNewsAlertScheduler(): void {
  if (schedulerTimer) return
  if (process.env.NODE_ENV === 'test') return
  const flag = process.env.NEWS_ALERTS_SCHEDULER_ENABLED?.trim().toLowerCase()
  if (flag === 'false' || flag === '0') return
  initialTimer = setTimeout(() => void schedulerTick(), SCHEDULER_INITIAL_DELAY_MS)
  initialTimer.unref?.()
  schedulerTimer = setInterval(() => void schedulerTick(), SCHEDULER_INTERVAL_MS)
  schedulerTimer.unref?.()
}

export function stopNewsAlertScheduler(): void {
  if (initialTimer) {
    clearTimeout(initialTimer)
    initialTimer = null
  }
  if (schedulerTimer) {
    clearInterval(schedulerTimer)
    schedulerTimer = null
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
