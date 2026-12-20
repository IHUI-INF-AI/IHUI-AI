// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 主题大事记服务(2026-12-21 立,对标 AIHOT 主题页大事记)。
 * 读取统计窗口内已发布资讯,按主题标签筛选后交给共享模型聚簇、评分并计算每日分布。
 */
import { and, desc, eq, gte } from 'drizzle-orm'
import { newsArticles, newsCategories } from '@ihui/database'
import {
  DEFAULT_NEWS_TOPIC_CHRONICLE_DAYS,
  buildNewsTopicChronicle,
  findNewsTopic,
  type NewsTopicChronicleArticle,
  type NewsTopicChronicleDays,
  type NewsTopicChroniclePayload,
} from '@ihui/shared/news'
import { db } from '../db/index.js'

const CHRONICLE_QUERY_LIMIT = 800

export class NewsTopicNotFoundError extends Error {
  constructor(slug: string) {
    super(`主题不存在: ${slug}`)
    this.name = 'NewsTopicNotFoundError'
  }
}

interface ChronicleRow {
  id: string
  title: string
  summary: string | null
  publishedAt: Date | null
  originalPublishedAt: Date | null
  aiScore: number | null
  isSelected: boolean
  storyPublicId: string | null
  authorName: string | null
  sourceUrl: string | null
  topicTags: unknown
  categoryName: string | null
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0)
}

function toIso(value: Date | null): string | null {
  return value ? value.toISOString() : null
}

export async function getNewsTopicChronicle(
  slug: string,
  days: NewsTopicChronicleDays = DEFAULT_NEWS_TOPIC_CHRONICLE_DAYS,
): Promise<NewsTopicChroniclePayload> {
  const topic = findNewsTopic(slug)
  if (!topic) throw new NewsTopicNotFoundError(slug)

  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
  const rows = (await db
    .select({
      id: newsArticles.id,
      title: newsArticles.title,
      summary: newsArticles.summary,
      publishedAt: newsArticles.publishedAt,
      originalPublishedAt: newsArticles.originalPublishedAt,
      aiScore: newsArticles.aiScore,
      isSelected: newsArticles.isSelected,
      storyPublicId: newsArticles.storyPublicId,
      authorName: newsArticles.authorName,
      sourceUrl: newsArticles.sourceUrl,
      topicTags: newsArticles.topicTags,
      categoryName: newsCategories.name,
    })
    .from(newsArticles)
    .leftJoin(newsCategories, eq(newsArticles.categoryId, newsCategories.id))
    .where(
      and(
        eq(newsArticles.isPublished, true),
        eq(newsArticles.status, 1),
        gte(newsArticles.publishedAt, cutoff),
      ),
    )
    .orderBy(desc(newsArticles.publishedAt))
    .limit(CHRONICLE_QUERY_LIMIT)) as ChronicleRow[]

  const articles: NewsTopicChronicleArticle[] = rows.map((row) => ({
    id: row.id,
    title: row.title,
    summary: row.summary,
    publishedAt: toIso(row.publishedAt),
    originalPublishedAt: toIso(row.originalPublishedAt),
    aiScore: row.aiScore,
    isSelected: row.isSelected,
    storyPublicId: row.storyPublicId,
    sourceName: row.authorName,
    sourceUrl: row.sourceUrl,
    categoryName: row.categoryName,
    topicTags: toStringArray(row.topicTags),
  }))

  return buildNewsTopicChronicle({
    topic: { slug: topic.slug, label: topic.label },
    articles,
    days,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
