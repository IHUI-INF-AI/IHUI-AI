// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 主题大事记共享模型(2026-12-21 立,对标 AIHOT 主题页大事记)。
 *
 * 口径:
 * - 只统计命中该主题标签、且处于统计窗口内的已发布资讯;
 * - 同一事件(storyPublicId)合并为一条大事记,并汇总来源数与报道数;
 * - 重要度 = AI 评分 + 精选加成 + 多来源加成 + 多报道加成,封顶 100;
 * - 日期按北京时间自然日切分,跨端与后端共用同一套算法。
 */

import { beijingDayKey } from './trends'

export const NEWS_TOPIC_CHRONICLE_RANGES = [7, 14, 30, 60, 90] as const
export type NewsTopicChronicleDays = (typeof NEWS_TOPIC_CHRONICLE_RANGES)[number]
export const DEFAULT_NEWS_TOPIC_CHRONICLE_DAYS: NewsTopicChronicleDays = 30
export const NEWS_TOPIC_CHRONICLE_MAX_EVENTS = 24

const DAY_MS = 24 * 60 * 60 * 1000

export interface NewsTopicChronicleTopic {
  slug: string
  label: string
}

export interface NewsTopicChronicleArticle {
  id: string
  title: string
  summary?: string | null
  publishedAt?: string | null
  originalPublishedAt?: string | null
  aiScore?: number | null
  isSelected?: boolean | null
  storyPublicId?: string | null
  sourceName?: string | null
  sourceUrl?: string | null
  categoryName?: string | null
  topicTags?: readonly string[] | null
}

export interface NewsTopicChronicleEvent {
  key: string
  articleId: string
  storyId: string | null
  title: string
  summary: string
  publishedAt: string
  firstPublishedAt: string
  sourceName: string
  sourceNames: string[]
  sourceCount: number
  articleCount: number
  aiScore: number | null
  isSelected: boolean
  important: boolean
  importance: number
  matchedTopics: string[]
}

export interface NewsTopicChronicleDay {
  date: string
  count: number
  eventCount: number
}

export interface NewsTopicChronicleStats {
  totalArticles: number
  totalEvents: number
  majorEvents: number
  activeDays: number
  selectedCount: number
  averageScore: number | null
  peakDate: string | null
  peakCount: number
}

export interface NewsTopicChroniclePayload {
  type: 'topic-chronicle'
  topic: NewsTopicChronicleTopic
  days: NewsTopicChronicleDays
  generatedAt: string
  stats: NewsTopicChronicleStats
  daily: NewsTopicChronicleDay[]
  events: NewsTopicChronicleEvent[]
}

export function isNewsTopicChronicleDays(value: number): value is NewsTopicChronicleDays {
  return (NEWS_TOPIC_CHRONICLE_RANGES as readonly number[]).includes(value)
}

/** 把任意入参归一为受支持的统计窗口,非法值回落到默认 30 天。 */
export function normalizeNewsTopicChronicleDays(value: unknown): NewsTopicChronicleDays {
  const numeric = typeof value === 'number' ? value : Number(value)
  return isNewsTopicChronicleDays(numeric) ? numeric : DEFAULT_NEWS_TOPIC_CHRONICLE_DAYS
}

export function newsChronicleDayKey(value: string | number | Date): string {
  const time = toTime(value)
  if (Number.isNaN(time)) return ''
  return beijingDayKey(time)
}

function clipText(value: string, max: number): string {
  const normalized = value.replace(/\s+/g, ' ').trim()
  if (normalized.length <= max) return normalized
  return `${normalized.slice(0, Math.max(1, max - 1))}…`
}

function toTime(value: string | Date | number | null | undefined): number {
  if (value === null || value === undefined) return Number.NaN
  const date = value instanceof Date ? value : new Date(value)
  const time = date.getTime()
  return Number.isNaN(time) ? Number.NaN : time
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, Math.round(value)))
}

function sourceLabelOf(article: NewsTopicChronicleArticle): string {
  const explicit = article.sourceName?.replace(/\s+/g, ' ').trim()
  if (explicit) return explicit
  if (article.sourceUrl) {
    try {
      return new URL(article.sourceUrl).hostname.replace(/^www\./, '')
    } catch {
      // 非法链接继续回落
    }
  }
  const category = article.categoryName?.replace(/\s+/g, ' ').trim()
  if (category) return category
  return '公开信源'
}

interface NormalizedArticle {
  article: NewsTopicChronicleArticle
  time: number
  day: string
  score: number | null
  source: string
}

interface EventBucket {
  key: string
  storyId: string | null
  items: NormalizedArticle[]
}

function buildDailyWindow(nowMs: number, days: number): NewsTopicChronicleDay[] {
  const windowDays: NewsTopicChronicleDay[] = []
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    windowDays.push({
      date: newsChronicleDayKey(nowMs - offset * DAY_MS),
      count: 0,
      eventCount: 0,
    })
  }
  return windowDays
}

function compareEventsByImportance(
  left: NewsTopicChronicleEvent,
  right: NewsTopicChronicleEvent,
): number {
  if (right.importance !== left.importance) return right.importance - left.importance
  if (right.aiScore !== left.aiScore) return (right.aiScore ?? -1) - (left.aiScore ?? -1)
  return toTime(right.publishedAt) - toTime(left.publishedAt)
}

export function buildNewsTopicChronicle(input: {
  topic: NewsTopicChronicleTopic
  articles: readonly NewsTopicChronicleArticle[]
  days?: unknown
  now?: string | number | Date
}): NewsTopicChroniclePayload {
  const days = normalizeNewsTopicChronicleDays(input.days)
  const nowMs = toTime(input.now ?? Date.now())
  const referenceNow = Number.isNaN(nowMs) ? Date.now() : nowMs
  const cutoff = referenceNow - days * DAY_MS
  const tolerance = referenceNow + 5 * 60 * 1000

  const normalized: NormalizedArticle[] = []
  for (const article of input.articles) {
    if (!article || !article.id || !article.title) continue
    const tags = Array.isArray(article.topicTags) ? article.topicTags : []
    if (!tags.includes(input.topic.slug)) continue
    const time = toTime(article.publishedAt ?? article.originalPublishedAt)
    if (Number.isNaN(time) || time < cutoff || time > tolerance) continue
    const day = newsChronicleDayKey(time)
    if (!day) continue
    const score =
      typeof article.aiScore === 'number' && Number.isFinite(article.aiScore)
        ? clampScore(article.aiScore)
        : null
    normalized.push({
      article,
      time,
      day,
      score,
      source: sourceLabelOf(article),
    })
  }

  const buckets = new Map<string, EventBucket>()
  for (const item of normalized) {
    const storyId = item.article.storyPublicId?.trim() || null
    const titleKey = item.article.title.replace(/\s+/g, ' ').trim().toLowerCase()
    // 无 storyPublicId 时按归一标题兜底合并,减少同一事件跨来源重复上榜
    const key = storyId ? `story:${storyId}` : `title:${titleKey}`
    const existing = buckets.get(key)
    if (existing) {
      existing.items.push(item)
    } else {
      buckets.set(key, { key, storyId, items: [item] })
    }
  }

  const allEvents: NewsTopicChronicleEvent[] = []
  for (const bucket of buckets.values()) {
    const items = [...bucket.items].sort((left, right) => {
      const scoreDiff = (right.score ?? -1) - (left.score ?? -1)
      if (scoreDiff !== 0) return scoreDiff
      return right.time - left.time
    })
    const primary = items[0]
    if (!primary) continue
    const sourceNames: string[] = []
    for (const item of items) {
      if (!sourceNames.includes(item.source)) sourceNames.push(item.source)
    }
    const sourceCount = sourceNames.length
    const articleCount = items.length
    const isSelected = items.some((item) => Boolean(item.article.isSelected))
    const aiScore = primary.score
    const latestTime = Math.max(...items.map((item) => item.time))
    const firstTime = Math.min(...items.map((item) => item.time))
    const summarySource =
      items.map((item) => item.article.summary?.trim() ?? '').find(Boolean) ?? primary.article.title
    const importance = clampScore(
      (aiScore ?? 45) +
        (isSelected ? 6 : 0) +
        Math.min(18, Math.max(0, sourceCount - 1) * 6) +
        Math.min(6, Math.max(0, articleCount - 1) * 2),
    )
    const important = isSelected || (aiScore ?? 0) >= 60 || sourceCount >= 2
    const matchedTopics = new Set<string>([input.topic.slug])
    for (const item of items) {
      for (const tag of item.article.topicTags ?? []) {
        if (typeof tag === 'string' && tag.trim()) matchedTopics.add(tag.trim())
      }
    }
    allEvents.push({
      key: bucket.key,
      articleId: primary.article.id,
      storyId: bucket.storyId,
      title: clipText(primary.article.title, 140),
      summary: clipText(summarySource, 260),
      publishedAt: new Date(latestTime).toISOString(),
      firstPublishedAt: new Date(firstTime).toISOString(),
      sourceName: primary.source,
      sourceNames: sourceNames.slice(0, 8),
      sourceCount,
      articleCount,
      aiScore,
      isSelected,
      important,
      importance,
      matchedTopics: [...matchedTopics].slice(0, 8),
    })
  }

  const daily = buildDailyWindow(referenceNow, days)
  const dayIndex = new Map(daily.map((entry, index) => [entry.date, index]))
  for (const item of normalized) {
    const index = dayIndex.get(item.day)
    const day = index === undefined ? undefined : daily[index]
    if (day) day.count += 1
  }

  let majorEvents = allEvents.filter((event) => event.important)
  if (majorEvents.length === 0 && allEvents.length > 0) {
    majorEvents = [...allEvents]
      .sort(compareEventsByImportance)
      .slice(0, Math.min(8, NEWS_TOPIC_CHRONICLE_MAX_EVENTS))
  }
  const selectedEvents = [...majorEvents]
    .sort(compareEventsByImportance)
    .slice(0, NEWS_TOPIC_CHRONICLE_MAX_EVENTS)
  for (const event of selectedEvents) {
    const index = dayIndex.get(newsChronicleDayKey(event.publishedAt))
    const day = index === undefined ? undefined : daily[index]
    if (day) day.eventCount += 1
  }
  selectedEvents.sort((left, right) => {
    const timeDiff = toTime(right.publishedAt) - toTime(left.publishedAt)
    if (timeDiff !== 0) return timeDiff
    return right.importance - left.importance
  })

  const scores = normalized
    .map((item) => item.score)
    .filter((score): score is number => score !== null)
  const activeDays = daily.filter((entry) => entry.count > 0).length
  let peakDate: string | null = null
  let peakCount = 0
  for (const entry of daily) {
    if (entry.count >= peakCount && entry.count > 0) {
      peakCount = entry.count
      peakDate = entry.date
    }
  }

  return {
    type: 'topic-chronicle',
    topic: { slug: input.topic.slug, label: input.topic.label },
    days,
    generatedAt: new Date(referenceNow).toISOString(),
    stats: {
      totalArticles: normalized.length,
      totalEvents: allEvents.length,
      majorEvents: allEvents.filter((event) => event.important).length,
      activeDays,
      selectedCount: normalized.filter((item) => Boolean(item.article.isSelected)).length,
      averageScore:
        scores.length > 0
          ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
          : null,
      peakDate,
      peakCount,
    },
    daily,
    events: selectedEvents,
  }
}

export function emptyNewsTopicChronicle(
  topic: NewsTopicChronicleTopic,
  days?: unknown,
  now?: string | number | Date,
): NewsTopicChroniclePayload {
  return buildNewsTopicChronicle({ topic, articles: [], days, now })
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asNullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** 校验并归一后端返回的大事记载荷,避免异常结构穿透到页面。 */
export function normalizeNewsTopicChronicle(
  raw: unknown,
  fallbackTopic?: NewsTopicChronicleTopic,
  fallbackDays?: unknown,
): NewsTopicChroniclePayload {
  const root = asRecord(raw)
  if (!root) return emptyNewsTopicChronicle(fallbackTopic ?? { slug: '', label: '' }, fallbackDays)
  const topicRecord = asRecord(root.topic)
  const topic: NewsTopicChronicleTopic = {
    slug: asString(topicRecord?.slug, fallbackTopic?.slug ?? ''),
    label: asString(topicRecord?.label, fallbackTopic?.label ?? ''),
  }
  const days = normalizeNewsTopicChronicleDays(root.days ?? fallbackDays)
  const statsRecord = asRecord(root.stats)
  const stats: NewsTopicChronicleStats = {
    totalArticles: asNumber(statsRecord?.totalArticles),
    totalEvents: asNumber(statsRecord?.totalEvents),
    majorEvents: asNumber(statsRecord?.majorEvents),
    activeDays: asNumber(statsRecord?.activeDays),
    selectedCount: asNumber(statsRecord?.selectedCount),
    averageScore: asNullableNumber(statsRecord?.averageScore),
    peakDate: typeof statsRecord?.peakDate === 'string' ? statsRecord.peakDate : null,
    peakCount: asNumber(statsRecord?.peakCount),
  }
  const daily: NewsTopicChronicleDay[] = Array.isArray(root.daily)
    ? root.daily.flatMap((entry) => {
        const record = asRecord(entry)
        const date = asString(record?.date)
        if (!record || !date) return []
        return [
          {
            date,
            count: asNumber(record.count),
            eventCount: asNumber(record.eventCount),
          },
        ]
      })
    : []
  const events: NewsTopicChronicleEvent[] = Array.isArray(root.events)
    ? root.events.flatMap((entry) => {
        const record = asRecord(entry)
        const id = asString(record?.articleId)
        const title = asString(record?.title)
        const publishedAt = asString(record?.publishedAt)
        if (!record || !id || !title || !publishedAt) return []
        const sourceNames = Array.isArray(record.sourceNames)
          ? record.sourceNames.filter((name): name is string => typeof name === 'string')
          : []
        const matchedTopics = Array.isArray(record.matchedTopics)
          ? record.matchedTopics.filter((tag): tag is string => typeof tag === 'string')
          : []
        return [
          {
            key: asString(record.key, `article:${id}`),
            articleId: id,
            storyId: typeof record.storyId === 'string' && record.storyId ? record.storyId : null,
            title,
            summary: asString(record.summary),
            publishedAt,
            firstPublishedAt: asString(record.firstPublishedAt, publishedAt),
            sourceName: asString(record.sourceName, sourceNames[0] ?? '公开信源'),
            sourceNames,
            sourceCount: asNumber(record.sourceCount, Math.max(1, sourceNames.length)),
            articleCount: asNumber(record.articleCount, 1),
            aiScore: asNullableNumber(record.aiScore),
            isSelected: Boolean(record.isSelected),
            important: Boolean(record.important),
            importance: asNumber(record.importance),
            matchedTopics,
          },
        ]
      })
    : []
  return {
    type: 'topic-chronicle',
    topic,
    days,
    generatedAt: asString(root.generatedAt, new Date().toISOString()),
    stats,
    daily,
    events,
  }
}

/** 导出可复制/可归档的 Markdown 大事记。 */
export function formatNewsTopicChronicleMarkdown(
  payload: NewsTopicChroniclePayload,
  options: { siteOrigin?: string } = {},
): string {
  const origin = (options.siteOrigin ?? '').replace(/\/+$/, '')
  const { stats } = payload
  const lines: string[] = [
    `# ${payload.topic.label || payload.topic.slug} · 主题大事记（近 ${payload.days} 天）`,
    '',
    `- 收录文章：${stats.totalArticles} 篇`,
    `- 归并事件：${stats.totalEvents} 件（要事 ${stats.majorEvents} 件）`,
    `- 活跃天数：${stats.activeDays} 天`,
    `- 平均 AI 评分：${stats.averageScore ?? '暂无'}`,
    `- 资讯峰值：${stats.peakDate ? `${stats.peakDate}（${stats.peakCount} 篇）` : '暂无'}`,
    `- 生成时间：${payload.generatedAt}`,
    '',
    '## 大事记',
    '',
  ]
  if (payload.events.length === 0) {
    lines.push('该时间窗口内暂无达到门槛的大事记。')
    lines.push('')
    return lines.join('\n')
  }
  for (const event of payload.events) {
    const date = newsChronicleDayKey(event.publishedAt)
    lines.push(`### ${date} · ${event.title}`)
    lines.push(
      `- 来源：${event.sourceNames.join('、') || event.sourceName}（${event.sourceCount} 家来源，${event.articleCount} 篇报道）`,
    )
    lines.push(
      `- 评分：${event.aiScore ?? '暂无'}${event.isSelected ? ' · 精选' : ''} · 重要度 ${event.importance}`,
    )
    lines.push(`- 站内阅读：${origin}/news/${event.articleId}`)
    if (event.summary) lines.push('', event.summary)
    lines.push('')
  }
  return lines.join('\n')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
