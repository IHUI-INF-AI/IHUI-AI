// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 信源周报服务：读取最近 90 天文章产出日，按每个信源自身更新节奏
 * 判定「7 天没有新内容」分类，并汇总抓取失败信源生成结构化周报与 Markdown。
 */
import { gte, or } from 'drizzle-orm'
import { newsCrawlerArticles } from '@ihui/database'
import { eq } from 'drizzle-orm'
import { users } from '@ihui/database'
import {
  buildNewsSourceWeeklyReport,
  evaluateNewsSourceCadence,
  formatNewsSourceWeeklyNotification,
  newsSourceWeeklyWeekKey,
  type NewsSourceWeeklyItem,
  type NewsSourceWeeklyReport,
} from '@ihui/shared/news'
import { db } from '../db/index.js'
import { createNotificationIdempotent } from '../db/notification-queries.js'
import { listNewsSourcesOps } from './news-source-ops.js'

export const NEWS_SOURCE_WEEKLY_NOTIFICATION_TYPE = 'news_source_weekly'

const CADENCE_WINDOW_DAYS = 90
const DAY_MS = 86_400_000

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

/** 读取全部信源并计算自身节奏，生成信源周报（JSON 结构 + Markdown）。 */
export async function getNewsSourceWeeklyReportOps(now = new Date()): Promise<NewsSourceWeeklyReport> {
  const cutoff = new Date(now.getTime() - CADENCE_WINDOW_DAYS * DAY_MS)
  const [sources, articleRows] = await Promise.all([
    listNewsSourcesOps(),
    db
      .select({
        sourceId: newsCrawlerArticles.sourceId,
        publishedAt: newsCrawlerArticles.publishedAt,
        fetchedAt: newsCrawlerArticles.fetchedAt,
        rawPayload: newsCrawlerArticles.rawPayload,
      })
      .from(newsCrawlerArticles)
      .where(or(gte(newsCrawlerArticles.publishedAt, cutoff), gte(newsCrawlerArticles.fetchedAt, cutoff))),
  ])

  const articlesBySource = new Map<
    string,
    Array<{ publishedAt: string | null; fetchedAt: string; firstImportBatch?: boolean }>
  >()
  for (const row of articleRows) {
    const fetchedAt = row.fetchedAt instanceof Date ? row.fetchedAt.toISOString() : String(row.fetchedAt ?? '')
    if (!fetchedAt) continue
    const publishedAt =
      row.publishedAt instanceof Date
        ? row.publishedAt.toISOString()
        : row.publishedAt
          ? String(row.publishedAt)
          : null
    const firstImportBatch = asRecord(row.rawPayload).firstImportBatch === true
    const bucket = articlesBySource.get(row.sourceId) ?? []
    bucket.push({ publishedAt, fetchedAt, firstImportBatch })
    articlesBySource.set(row.sourceId, bucket)
  }

  const items: NewsSourceWeeklyItem[] = sources.map((source) => ({
    sourceId: source.id,
    sourceName: source.name,
    sourceType: source.sourceType,
    enabled: source.enabled,
    lastFetchStatus: source.lastFetchStatus,
    lastFetchError: source.lastError,
    lastFetchAt: source.lastFetchAt,
    articles7d: source.articles7d,
    totalArticles: source.articlesTotal,
    cadence: evaluateNewsSourceCadence({
      now,
      totalArticles: source.articlesTotal,
      articles: articlesBySource.get(source.id) ?? [],
    }),
  }))

  return buildNewsSourceWeeklyReport({ sources: items, generatedAt: now })
}

export interface NewsSourceWeeklyPushResult {
  created: boolean
  notificationId: string
  weekKey: string
  idempotencyKey: string
  title: string
}

/**
 * 把信源周报推送为当前管理员的站内通知（复用统一通知出口，由通知层自动同步微信总管）。
 * 同一用户同一 ISO 周只创建一次，重复触发返回已存在的通知而不重复打扰。
 */
export async function pushNewsSourceWeeklyReportOps(input: {
  userId: string
  now?: Date
}): Promise<NewsSourceWeeklyPushResult> {
  const userId = input.userId.trim()
  if (!userId) throw new Error('缺少推送目标用户')
  const now = input.now ?? new Date()
  const report = await getNewsSourceWeeklyReportOps(now)
  const weekKey = newsSourceWeeklyWeekKey(now) || report.periodTo
  const idempotencyKey = `news-source-weekly:${userId}:${weekKey}`
  const formatted = formatNewsSourceWeeklyNotification(report)
  const claim = await createNotificationIdempotent({
    userId,
    type: NEWS_SOURCE_WEEKLY_NOTIFICATION_TYPE,
    title: formatted.title,
    content: formatted.content,
    data: { ...formatted.data, weekKey, generatedAt: report.generatedAt },
    idempotencyKey,
  })
  return {
    created: claim.created,
    notificationId: claim.notification.id,
    weekKey,
    idempotencyKey,
    title: formatted.title,
  }
}

export interface NewsSourceWeeklyAdminPushSummary {
  weekKey: string
  recipients: number
  pushed: number
  skipped: number
  failed: number
  results: Array<{
    userId: string
    ok: boolean
    created?: boolean
    notificationId?: string
    error?: string
  }>
}

/**
 * 每周一自动把信源周报推送给全部系统管理员；每个管理员按同一 ISO 周幂等，
 * 单个管理员失败不影响其余人。
 */
export async function pushNewsSourceWeeklyReportToAdminsOps(input: {
  now?: Date
} = {}): Promise<NewsSourceWeeklyAdminPushSummary> {
  const now = input.now ?? new Date()
  const weekKey = newsSourceWeeklyWeekKey(now)
  const admins = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.isSystemAdmin, true))
  const results: NewsSourceWeeklyAdminPushSummary['results'] = []
  for (const admin of admins) {
    try {
      const pushed = await pushNewsSourceWeeklyReportOps({ userId: admin.id, now })
      results.push({
        userId: admin.id,
        ok: true,
        created: pushed.created,
        notificationId: pushed.notificationId,
      })
    } catch (err) {
      results.push({
        userId: admin.id,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }
  const pushed = results.filter((item) => item.ok && item.created).length
  const skipped = results.filter((item) => item.ok && !item.created).length
  const failed = results.filter((item) => !item.ok).length
  return { weekKey, recipients: admins.length, pushed, skipped, failed, results }
}
