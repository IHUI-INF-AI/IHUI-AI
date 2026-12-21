// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 信源周报服务：读取最近 90 天文章产出日，按每个信源自身更新节奏
 * 判定「7 天没有新内容」分类，并汇总抓取失败信源生成结构化周报与 Markdown。
 */
import { gte, or } from 'drizzle-orm'
import { newsCrawlerArticles } from '@ihui/database'
import {
  buildNewsSourceWeeklyReport,
  evaluateNewsSourceCadence,
  type NewsSourceWeeklyItem,
  type NewsSourceWeeklyReport,
} from '@ihui/shared/news'
import { db } from '../db/index.js'
import { listNewsSourcesOps } from './news-source-ops.js'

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
