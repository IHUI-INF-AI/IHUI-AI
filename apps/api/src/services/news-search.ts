// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯全域搜索服务：一次请求聚合资讯文章（标题/原标题/摘要/正文/主题标签/推荐理由全文命中）、
 * 热点事件、主题目录、日/周/月报与信源雷达；空查询返回发现数据（热门事件、趋势词、主题）。
 */
import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm'
import {
  newsArticles,
  newsCategories,
  newsCrawlerSources,
  newsHotTopics,
  newsReports,
} from '@ihui/database'
import {
  NEWS_TOPIC_GROUPS,
  NEWS_TOPICS,
  normalizeNewsSearchQuery,
  scoreNewsSearchText,
  tokenizeNewsSearchQuery,
  type NewsSearchArticleHit,
  type NewsSearchDiscovery,
  type NewsSearchReportHit,
  type NewsSearchResponse,
  type NewsSearchSourceHit,
  type NewsSearchStoryHit,
  type NewsSearchTopicHit,
} from '@ihui/shared/news'
import { db } from '../db/index.js'

const ARTICLE_CANDIDATE_LIMIT = 160
const ARTICLE_RESULT_LIMIT = 24
const STORY_RESULT_LIMIT = 8
const TOPIC_RESULT_LIMIT = 8
const REPORT_RESULT_LIMIT = 6
const SOURCE_RESULT_LIMIT = 6

function escapeLike(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_')
}

function tokenPattern(token: string): string {
  return `%${escapeLike(token)}%`
}

function toIso(value: Date | string | null | undefined): string | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isFinite(date.getTime()) ? date.toISOString() : null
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
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

function hostnameOf(url: string | null | undefined): string {
  if (!url) return ''
  try {
    return new URL(url).hostname.replace(/^www\./i, '')
  } catch {
    return ''
  }
}

function articleSearchCondition(tokens: string[]) {
  const clauses = tokens.slice(0, 6).map((token) => {
    const pattern = tokenPattern(token)
    return or(
      ilike(newsArticles.title, pattern),
      ilike(newsArticles.originalTitle, pattern),
      ilike(newsArticles.summary, pattern),
      ilike(newsArticles.content, pattern),
      ilike(newsArticles.recommendReason, pattern),
      sql`${newsArticles.topicTags}::text ILIKE ${pattern}`,
    )
  })
  return clauses.length > 0 ? and(...clauses) : undefined
}

async function searchArticles(
  query: string,
  tokens: string[],
): Promise<NewsSearchArticleHit[]> {
  const searchFilter = articleSearchCondition(tokens)
  if (!searchFilter) return []
  const rows = await db
    .select({
      id: newsArticles.id,
      title: newsArticles.title,
      summary: newsArticles.summary,
      content: newsArticles.content,
      coverImage: newsArticles.coverImage,
      authorName: newsArticles.authorName,
      sourceUrl: newsArticles.sourceUrl,
      originalTitle: newsArticles.originalTitle,
      originalPublishedAt: newsArticles.originalPublishedAt,
      publishedAt: newsArticles.publishedAt,
      aiScore: newsArticles.aiScore,
      recommendReason: newsArticles.recommendReason,
      isSelected: newsArticles.isSelected,
      storyPublicId: newsArticles.storyPublicId,
      topicTags: newsArticles.topicTags,
      categoryName: newsCategories.name,
    })
    .from(newsArticles)
    .leftJoin(newsCategories, eq(newsArticles.categoryId, newsCategories.id))
    .where(
      and(
        eq(newsArticles.isPublished, true),
        eq(newsArticles.status, 1),
        searchFilter,
      ),
    )
    .orderBy(desc(newsArticles.publishedAt), desc(newsArticles.createdAt))
    .limit(ARTICLE_CANDIDATE_LIMIT)

  const nowMs = Date.now()
  const scored = rows
    .map((row) => {
      const tags = stringArray(row.topicTags)
      const contentText = stripHtml(row.content ?? '')
      const matched = scoreNewsSearchText(
        query,
        {
          title: row.title,
          originalTitle: row.originalTitle,
          summary: row.summary,
          content: contentText,
          topicTags: tags,
          recommendReason: row.recommendReason,
          aiScore: row.aiScore,
          publishedAt: row.originalPublishedAt ?? row.publishedAt,
        },
        nowMs,
      )
      return { row, tags, contentText, matched }
    })
    .filter((item) => item.matched.score > 0)
    .sort((a, b) => {
      if (b.matched.score !== a.matched.score) return b.matched.score - a.matched.score
      const aTime = (a.row.originalPublishedAt ?? a.row.publishedAt)?.getTime() ?? 0
      const bTime = (b.row.originalPublishedAt ?? b.row.publishedAt)?.getTime() ?? 0
      return bTime - aTime
    })
    .slice(0, ARTICLE_RESULT_LIMIT)

  return scored.map(({ row, tags, contentText, matched }) => {
    const summary = (row.summary && row.summary.trim()) || contentText.slice(0, 180)
    const sourceUrl = row.sourceUrl ?? ''
    return {
      id: row.id,
      title: row.title,
      summary,
      sourceName: row.authorName?.trim() || hostnameOf(sourceUrl) || row.categoryName || 'IHUI 资讯',
      categoryName: row.categoryName ?? '',
      originalUrl: sourceUrl,
      coverImage: row.coverImage ?? '',
      aiScore: row.aiScore,
      isSelected: row.isSelected,
      storyPublicId: row.storyPublicId ?? null,
      topicTags: tags,
      publishedAt: toIso(row.originalPublishedAt ?? row.publishedAt),
      matchedIn: matched.matchedIn,
      score: matched.score,
    }
  })
}

async function searchStories(query: string, tokens: string[]): Promise<NewsSearchStoryHit[]> {
  const clauses = tokens.slice(0, 6).map((token) => {
    const pattern = tokenPattern(token)
    return or(ilike(newsHotTopics.title, pattern), ilike(newsHotTopics.summary, pattern))
  })
  if (clauses.length === 0) return []
  const rows = await db
    .select({
      storyPublicId: newsHotTopics.storyPublicId,
      title: newsHotTopics.title,
      summary: newsHotTopics.summary,
      rank: newsHotTopics.rank,
      sourceCount: newsHotTopics.sourceCount,
      signalCount: newsHotTopics.signalCount,
      latestAt: newsHotTopics.latestAt,
    })
    .from(newsHotTopics)
    .where(and(...clauses))
    .orderBy(asc(newsHotTopics.rank), desc(newsHotTopics.latestAt))
    .limit(STORY_RESULT_LIMIT)

  return rows
    .map((row) => {
      const matched = scoreNewsSearchText(query, {
        title: row.title,
        summary: row.summary,
        publishedAt: row.latestAt,
      })
      const boost = Math.max(0, 12 - Math.min(12, row.rank)) + Math.min(10, row.sourceCount * 2)
      return {
        storyPublicId: row.storyPublicId,
        title: row.title,
        summary: row.summary ?? '',
        rank: row.rank,
        sourceCount: row.sourceCount,
        signalCount: row.signalCount,
        latestAt: toIso(row.latestAt),
        score: matched.score + boost,
      }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.rank - b.rank)
}

function topicCatalogMeta(): Map<string, { groupId: string; groupLabel: string }> {
  const map = new Map<string, { groupId: string; groupLabel: string }>()
  for (const group of NEWS_TOPIC_GROUPS) {
    for (const topic of group.topics) {
      map.set(topic.slug, { groupId: group.id, groupLabel: group.label })
    }
  }
  return map
}

async function loadTopicCounts(): Promise<Map<string, number>> {
  const rows = await db
    .select({ topicTags: newsArticles.topicTags })
    .from(newsArticles)
    .where(and(eq(newsArticles.isPublished, true), eq(newsArticles.status, 1)))
    .orderBy(desc(newsArticles.publishedAt), desc(newsArticles.createdAt))
    .limit(300)
  const counts = new Map<string, number>()
  for (const row of rows) {
    for (const slug of stringArray(row.topicTags, 12)) {
      const key = slug.toLowerCase()
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
  }
  return counts
}

function matchTopics(
  query: string,
  tokens: string[],
  counts: Map<string, number> | null,
): NewsSearchTopicHit[] {
  const meta = topicCatalogMeta()
  const lower = query.toLowerCase()
  const hits: NewsSearchTopicHit[] = []
  for (const topic of NEWS_TOPICS) {
    const label = topic.label.toLowerCase()
    const slug = topic.slug.toLowerCase()
    let score = 0
    if (label === lower || slug === lower) score += 140
    else if (label.includes(lower) || lower.includes(label) || slug.includes(lower)) score += 90
    for (const keyword of topic.keywords) {
      const kw = keyword.toLowerCase().trim()
      if (!kw) continue
      if (lower.includes(kw) || kw.includes(lower)) {
        score += 55
        break
      }
    }
    if (score === 0) {
      for (const token of tokens) {
        if (label.includes(token) || topic.keywords.some((kw) => kw.toLowerCase().includes(token))) {
          score += 22
        }
      }
    }
    if (score <= 0) continue
    const group = meta.get(topic.slug)
    hits.push({
      slug: topic.slug,
      label: topic.label,
      groupId: group?.groupId ?? '',
      groupLabel: group?.groupLabel ?? '',
      count: counts?.get(topic.slug.toLowerCase()) ?? 0,
      score: score + Math.min(12, Math.round(((counts?.get(topic.slug.toLowerCase()) ?? 0) * 5) / 10)),
    })
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, TOPIC_RESULT_LIMIT)
}

async function searchReports(query: string, tokens: string[]): Promise<NewsSearchReportHit[]> {
  const clauses = tokens.slice(0, 6).map((token) => {
    const pattern = tokenPattern(token)
    return or(
      ilike(newsReports.title, pattern),
      ilike(newsReports.summary, pattern),
      ilike(newsReports.period, pattern),
    )
  })
  if (clauses.length === 0) return []
  const rows = await db
    .select({
      kind: newsReports.kind,
      period: newsReports.period,
      title: newsReports.title,
      summary: newsReports.summary,
      generatedAt: newsReports.generatedAt,
    })
    .from(newsReports)
    .where(and(...clauses))
    .orderBy(desc(newsReports.generatedAt))
    .limit(REPORT_RESULT_LIMIT)
  return rows
    .map((row) => {
      const matched = scoreNewsSearchText(query, {
        title: row.title,
        summary: row.summary,
        publishedAt: row.generatedAt,
      })
      return {
        kind: row.kind,
        period: row.period,
        title: row.title || `${row.kind} ${row.period}`,
        summary: row.summary ?? '',
        generatedAt: toIso(row.generatedAt),
        score: matched.score,
      }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
}

async function searchSources(query: string, tokens: string[]): Promise<NewsSearchSourceHit[]> {
  const clauses = tokens.slice(0, 6).map((token) => {
    const pattern = tokenPattern(token)
    return or(ilike(newsCrawlerSources.name, pattern), ilike(newsCrawlerSources.url, pattern))
  })
  if (clauses.length === 0) return []
  const rows = await db
    .select({
      id: newsCrawlerSources.id,
      name: newsCrawlerSources.name,
      url: newsCrawlerSources.url,
      sourceType: newsCrawlerSources.sourceType,
      status: newsCrawlerSources.status,
      lastFetchAt: newsCrawlerSources.lastFetchAt,
    })
    .from(newsCrawlerSources)
    .where(and(eq(newsCrawlerSources.enabled, true), ...clauses))
    .orderBy(desc(newsCrawlerSources.lastFetchAt))
    .limit(SOURCE_RESULT_LIMIT)
  return rows
    .map((row) => {
      const matched = scoreNewsSearchText(query, {
        title: row.name,
        summary: row.url,
      })
      return {
        id: row.id,
        name: row.name,
        url: row.url,
        sourceType: row.sourceType,
        status: row.status,
        lastFetchAt: toIso(row.lastFetchAt),
        score: matched.score,
      }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
}

async function loadDiscovery(): Promise<NewsSearchDiscovery> {
  const [hotRows, counts] = await Promise.all([
    db
      .select({
        storyPublicId: newsHotTopics.storyPublicId,
        title: newsHotTopics.title,
        summary: newsHotTopics.summary,
        rank: newsHotTopics.rank,
        sourceCount: newsHotTopics.sourceCount,
        signalCount: newsHotTopics.signalCount,
        latestAt: newsHotTopics.latestAt,
      })
      .from(newsHotTopics)
      .orderBy(asc(newsHotTopics.rank), desc(newsHotTopics.latestAt))
      .limit(6),
    loadTopicCounts(),
  ])

  const meta = topicCatalogMeta()
  const catalogOrder = new Map(NEWS_TOPICS.map((topic, index) => [topic.slug, index]))
  const rankedTopics: NewsSearchTopicHit[] = NEWS_TOPICS.map((topic) => {
    const group = meta.get(topic.slug)
    const count = counts.get(topic.slug.toLowerCase()) ?? 0
    return {
      slug: topic.slug,
      label: topic.label,
      groupId: group?.groupId ?? '',
      groupLabel: group?.groupLabel ?? '',
      count,
      score: count,
    }
  })
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count
      return (catalogOrder.get(a.slug) ?? 0) - (catalogOrder.get(b.slug) ?? 0)
    })
    .slice(0, TOPIC_RESULT_LIMIT)

  const hotQueries = rankedTopics
    .filter((topic) => topic.count > 0)
    .slice(0, 6)
    .map((topic) => topic.label)
  const fallbackQueries = NEWS_TOPICS.slice(0, 6).map((topic) => topic.label)
  const hotStories: NewsSearchStoryHit[] = hotRows.map((row) => ({
    storyPublicId: row.storyPublicId,
    title: row.title,
    summary: row.summary ?? '',
    rank: row.rank,
    sourceCount: row.sourceCount,
    signalCount: row.signalCount,
    latestAt: toIso(row.latestAt),
    score: Math.max(0, 100 - row.rank),
  }))
  return {
    hotQueries: hotQueries.length > 0 ? hotQueries : fallbackQueries,
    hotStories,
    topics: rankedTopics.filter((topic) => topic.count > 0).length > 0 ? rankedTopics.filter((topic) => topic.count > 0) : rankedTopics.slice(0, 6),
  }
}

export async function searchNewsUnified(
  rawQuery: string | null | undefined,
): Promise<NewsSearchResponse> {
  const startedAt = Date.now()
  const query = normalizeNewsSearchQuery(rawQuery)
  if (!query) {
    const discovery = await loadDiscovery()
    return {
      query: '',
      tookMs: Date.now() - startedAt,
      total: 0,
      counts: { articles: 0, stories: 0, topics: 0, reports: 0, sources: 0 },
      articles: [],
      stories: [],
      topics: [],
      reports: [],
      sources: [],
      discovery,
      answerHref: null,
    }
  }

  const tokens = tokenizeNewsSearchQuery(query)
  const [articles, stories, reports, sources] = await Promise.all([
    searchArticles(query, tokens),
    searchStories(query, tokens),
    searchReports(query, tokens),
    searchSources(query, tokens),
  ])
  const topics = matchTopics(query, tokens, null)
  const counts = {
    articles: articles.length,
    stories: stories.length,
    topics: topics.length,
    reports: reports.length,
    sources: sources.length,
  }
  return {
    query,
    tookMs: Date.now() - startedAt,
    total: counts.articles + counts.stories + counts.topics + counts.reports + counts.sources,
    counts,
    articles,
    stories,
    topics,
    reports,
    sources,
    discovery: { hotQueries: [], hotStories: [], topics: [] },
    answerHref: `/news?search=${encodeURIComponent(query)}`,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
