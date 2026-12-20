// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯全域搜索 2.0 共享模型。
 *
 * 一份模型同时服务于：
 * - API `/api/news/search` 的字段打散、相关度排序与响应规范化；
 * - Web 全局搜索面板（⌘/Ctrl+K）的结果渲染与最近搜索；
 * - 后续 RN 端复用同一响应结构与归一函数。
 */

export const NEWS_SEARCH_QUERY_MAX = 100
export const NEWS_SEARCH_RECENT_STORAGE_KEY = 'news_search_recent_v1'
export const NEWS_SEARCH_RECENT_MAX = 8

export type NewsSearchMatchField =
  | 'title'
  | 'originalTitle'
  | 'summary'
  | 'content'
  | 'topicTags'
  | 'recommendReason'

export interface NewsSearchScoreFields {
  title?: string | null
  originalTitle?: string | null
  summary?: string | null
  content?: string | null
  topicTags?: readonly string[] | null
  recommendReason?: string | null
  aiScore?: number | null
  publishedAt?: string | Date | null
}

export interface NewsSearchScoreResult {
  score: number
  matchedIn: NewsSearchMatchField[]
  query: string
  tokens: string[]
}

export interface NewsSearchArticleHit {
  id: string
  title: string
  summary: string
  sourceName: string
  categoryName: string
  originalUrl: string
  coverImage: string
  aiScore: number | null
  isSelected: boolean
  storyPublicId: string | null
  topicTags: string[]
  publishedAt: string | null
  matchedIn: NewsSearchMatchField[]
  score: number
}

export interface NewsSearchStoryHit {
  storyPublicId: string
  title: string
  summary: string
  rank: number
  sourceCount: number
  signalCount: number
  latestAt: string | null
  score: number
}

export interface NewsSearchTopicHit {
  slug: string
  label: string
  groupId: string
  groupLabel: string
  count: number
  score: number
}

export interface NewsSearchReportHit {
  kind: string
  period: string
  title: string
  summary: string
  generatedAt: string | null
  score: number
}

export interface NewsSearchSourceHit {
  id: string
  name: string
  url: string
  sourceType: string
  status: string
  lastFetchAt: string | null
  score: number
}

export interface NewsSearchCounts {
  articles: number
  stories: number
  topics: number
  reports: number
  sources: number
}

export interface NewsSearchDiscovery {
  hotQueries: string[]
  hotStories: NewsSearchStoryHit[]
  topics: NewsSearchTopicHit[]
}

export interface NewsSearchResponse {
  query: string
  tookMs: number
  total: number
  counts: NewsSearchCounts
  articles: NewsSearchArticleHit[]
  stories: NewsSearchStoryHit[]
  topics: NewsSearchTopicHit[]
  reports: NewsSearchReportHit[]
  sources: NewsSearchSourceHit[]
  discovery: NewsSearchDiscovery
  answerHref: string | null
}

export function normalizeNewsSearchQuery(raw: string | null | undefined): string {
  if (typeof raw !== 'string') return ''
  const collapsed = raw.replace(/\s+/g, ' ').trim()
  if (!collapsed) return ''
  return collapsed.slice(0, NEWS_SEARCH_QUERY_MAX)
}

export function tokenizeNewsSearchQuery(query: string): string[] {
  const pieces = query
    .toLowerCase()
    .split(/[\s,，。.!！?？、;；:：/\\|()（）[\]【】"“”'‘’<>《》]+/)
    .map((piece) => piece.trim())
    .filter((piece) => piece.length > 0)
  const tokens: string[] = []
  for (const piece of pieces) {
    if (!tokens.includes(piece)) tokens.push(piece)
  }
  return tokens
}

function normalizeComparable(value: string | null | undefined): string {
  return typeof value === 'string' ? value.toLowerCase() : ''
}

interface FieldMatchResult {
  full: boolean
  tokenHits: number
  allTokens: boolean
}

function matchField(text: string, query: string, tokens: string[]): FieldMatchResult {
  if (!text) return { full: false, tokenHits: 0, allTokens: false }
  const full = query.length > 0 && text.includes(query)
  let tokenHits = 0
  for (const token of tokens) {
    if (text.includes(token)) tokenHits += 1
  }
  const allTokens = tokens.length > 0 && tokenHits === tokens.length
  return { full, tokenHits, allTokens }
}

function recencyBonus(publishedAt: string | Date | null | undefined, nowMs: number): number {
  if (!publishedAt) return 0
  const stamp = publishedAt instanceof Date ? publishedAt.getTime() : Date.parse(publishedAt)
  if (!Number.isFinite(stamp) || !Number.isFinite(nowMs)) return 0
  const ageHours = Math.max(0, (nowMs - stamp) / 3_600_000)
  if (ageHours <= 24) return 12
  if (ageHours <= 72) return 8
  if (ageHours <= 168) return 4
  if (ageHours <= 720) return 2
  return 0
}

/**
 * 透明相关度评分：标题命中权重最高，其次原始标题、摘要、主题标签、推荐理由与正文；
 * 命中后叠加 AI 精选分与 30 天内的时效加权。未命中任何字段返回 0 分。
 */
export function scoreNewsSearchText(
  rawQuery: string,
  fields: NewsSearchScoreFields,
  nowMs: number = Date.now(),
): NewsSearchScoreResult {
  const query = normalizeNewsSearchQuery(rawQuery).toLowerCase()
  if (!query) return { score: 0, matchedIn: [], query: '', tokens: [] }
  const tokens = tokenizeNewsSearchQuery(query)
  let score = 0
  const matchedIn: NewsSearchMatchField[] = []

  const addField = (
    field: NewsSearchMatchField,
    text: string,
    fullWeight: number,
    tokenWeight: number,
  ) => {
    const matched = matchField(text, query, tokens)
    if (!matched.full && matched.tokenHits === 0) return
    matchedIn.push(field)
    if (matched.full) {
      score += fullWeight
      if (tokens.length > 1 && matched.allTokens) score += Math.round(fullWeight * 0.15)
      return
    }
    score += matched.tokenHits * tokenWeight
    if (matched.allTokens) score += Math.round(fullWeight * 0.25)
  }

  addField('title', normalizeComparable(fields.title), 120, 42)
  addField('originalTitle', normalizeComparable(fields.originalTitle), 88, 26)
  addField('summary', normalizeComparable(fields.summary), 62, 18)
  const tagText = (fields.topicTags ?? [])
    .map((tag) => normalizeComparable(tag))
    .filter(Boolean)
    .join(' ')
  addField('topicTags', tagText, 70, 24)
  addField('recommendReason', normalizeComparable(fields.recommendReason), 40, 12)
  addField('content', normalizeComparable(fields.content), 30, 8)

  if (matchedIn.length === 0) return { score: 0, matchedIn: [], query, tokens }

  const aiScore =
    typeof fields.aiScore === 'number' && Number.isFinite(fields.aiScore)
      ? Math.max(0, Math.min(100, fields.aiScore))
      : 0
  score += Math.round(aiScore * 0.12)
  score += recencyBonus(fields.publishedAt, nowMs)
  return { score: Math.round(score), matchedIn, query, tokens }
}

export function parseNewsSearchRecent(raw: string | null | undefined): string[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const out: string[] = []
    for (const entry of parsed) {
      if (typeof entry !== 'string') continue
      const query = normalizeNewsSearchQuery(entry)
      if (!query) continue
      if (out.some((item) => item.toLowerCase() === query.toLowerCase())) continue
      out.push(query)
      if (out.length >= NEWS_SEARCH_RECENT_MAX) break
    }
    return out
  } catch {
    return []
  }
}

export function withNewsSearchRecent(prev: readonly string[], rawQuery: string): string[] {
  const query = normalizeNewsSearchQuery(rawQuery)
  if (!query) return [...prev]
  const lower = query.toLowerCase()
  return [query, ...prev.filter((item) => item.toLowerCase() !== lower)].slice(
    0,
    NEWS_SEARCH_RECENT_MAX,
  )
}

export function buildNewsSearchAnswerHref(rawQuery: string): string | null {
  const query = normalizeNewsSearchQuery(rawQuery)
  if (!query) return null
  return `/news?search=${encodeURIComponent(query)}`
}

export function buildNewsTopicHref(slug: string): string {
  return `/news?topic=${encodeURIComponent(slug)}`
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asStringArray(value: unknown, max = 24): string[] {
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

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asNullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null
}

function asBoolean(value: unknown): boolean {
  return value === true
}

const MATCH_FIELDS: readonly NewsSearchMatchField[] = [
  'title',
  'originalTitle',
  'summary',
  'content',
  'topicTags',
  'recommendReason',
]

function normalizeMatchFields(value: unknown): NewsSearchMatchField[] {
  if (!Array.isArray(value)) return []
  const out: NewsSearchMatchField[] = []
  for (const item of value) {
    if (typeof item === 'string' && (MATCH_FIELDS as readonly string[]).includes(item)) {
      out.push(item as NewsSearchMatchField)
    }
  }
  return out
}

function normalizeStoryHit(raw: unknown): NewsSearchStoryHit {
  const row = asRecord(raw)
  return {
    storyPublicId: asString(row.storyPublicId),
    title: asString(row.title),
    summary: asString(row.summary),
    rank: asNumber(row.rank),
    sourceCount: asNumber(row.sourceCount),
    signalCount: asNumber(row.signalCount),
    latestAt: asNullableString(row.latestAt),
    score: asNumber(row.score),
  }
}

function normalizeTopicHit(raw: unknown): NewsSearchTopicHit {
  const row = asRecord(raw)
  return {
    slug: asString(row.slug),
    label: asString(row.label),
    groupId: asString(row.groupId),
    groupLabel: asString(row.groupLabel),
    count: asNumber(row.count),
    score: asNumber(row.score),
  }
}

function normalizeReportHit(raw: unknown): NewsSearchReportHit {
  const row = asRecord(raw)
  return {
    kind: asString(row.kind, 'daily'),
    period: asString(row.period),
    title: asString(row.title),
    summary: asString(row.summary),
    generatedAt: asNullableString(row.generatedAt),
    score: asNumber(row.score),
  }
}

function normalizeSourceHit(raw: unknown): NewsSearchSourceHit {
  const row = asRecord(raw)
  return {
    id: asString(row.id),
    name: asString(row.name),
    url: asString(row.url),
    sourceType: asString(row.sourceType),
    status: asString(row.status, 'active'),
    lastFetchAt: asNullableString(row.lastFetchAt),
    score: asNumber(row.score),
  }
}

function normalizeArticleHit(raw: unknown): NewsSearchArticleHit {
  const row = asRecord(raw)
  return {
    id: asString(row.id),
    title: asString(row.title),
    summary: asString(row.summary),
    sourceName: asString(row.sourceName),
    categoryName: asString(row.categoryName),
    originalUrl: asString(row.originalUrl),
    coverImage: asString(row.coverImage),
    aiScore: asNullableNumber(row.aiScore),
    isSelected: asBoolean(row.isSelected),
    storyPublicId: asNullableString(row.storyPublicId),
    topicTags: asStringArray(row.topicTags, 8),
    publishedAt: asNullableString(row.publishedAt),
    matchedIn: normalizeMatchFields(row.matchedIn),
    score: asNumber(row.score),
  }
}

function normalizeDiscovery(raw: unknown): NewsSearchDiscovery {
  const row = asRecord(raw)
  return {
    hotQueries: asStringArray(row.hotQueries, NEWS_SEARCH_RECENT_MAX + 4),
    hotStories: Array.isArray(row.hotStories)
      ? row.hotStories.map((item) => normalizeStoryHit(item)).filter((item) => item.storyPublicId)
      : [],
    topics: Array.isArray(row.topics)
      ? row.topics.map((item) => normalizeTopicHit(item)).filter((item) => item.slug)
      : [],
  }
}

export function normalizeNewsSearchResponse(raw: unknown): NewsSearchResponse {
  const row = asRecord(raw)
  const articles = Array.isArray(row.articles)
    ? row.articles.map((item) => normalizeArticleHit(item)).filter((item) => item.id)
    : []
  const stories = Array.isArray(row.stories)
    ? row.stories.map((item) => normalizeStoryHit(item)).filter((item) => item.storyPublicId)
    : []
  const topics = Array.isArray(row.topics)
    ? row.topics.map((item) => normalizeTopicHit(item)).filter((item) => item.slug)
    : []
  const reports = Array.isArray(row.reports)
    ? row.reports.map((item) => normalizeReportHit(item)).filter((item) => item.title || item.period)
    : []
  const sources = Array.isArray(row.sources)
    ? row.sources.map((item) => normalizeSourceHit(item)).filter((item) => item.id)
    : []
  const countsRow = asRecord(row.counts)
  const query = normalizeNewsSearchQuery(asString(row.query))
  const total =
    asNumber(countsRow.articles, articles.length) +
    asNumber(countsRow.stories, stories.length) +
    asNumber(countsRow.topics, topics.length) +
    asNumber(countsRow.reports, reports.length) +
    asNumber(countsRow.sources, sources.length)
  return {
    query,
    tookMs: Math.max(0, asNumber(row.tookMs)),
    total,
    counts: {
      articles: asNumber(countsRow.articles, articles.length),
      stories: asNumber(countsRow.stories, stories.length),
      topics: asNumber(countsRow.topics, topics.length),
      reports: asNumber(countsRow.reports, reports.length),
      sources: asNumber(countsRow.sources, sources.length),
    },
    articles,
    stories,
    topics,
    reports,
    sources,
    discovery: normalizeDiscovery(row.discovery),
    answerHref: query ? (asNullableString(row.answerHref) ?? buildNewsSearchAnswerHref(query)) : null,
  }
}

export function emptyNewsSearchResponse(rawQuery = ''): NewsSearchResponse {
  const query = normalizeNewsSearchQuery(rawQuery)
  return {
    query,
    tookMs: 0,
    total: 0,
    counts: { articles: 0, stories: 0, topics: 0, reports: 0, sources: 0 },
    articles: [],
    stories: [],
    topics: [],
    reports: [],
    sources: [],
    discovery: { hotQueries: [], hotStories: [], topics: [] },
    answerHref: buildNewsSearchAnswerHref(query),
  }
}

export function newsSearchMatchLabel(field: NewsSearchMatchField): string {
  switch (field) {
    case 'title':
      return '标题'
    case 'originalTitle':
      return '原标题'
    case 'summary':
      return '摘要'
    case 'content':
      return '正文'
    case 'topicTags':
      return '主题标签'
    case 'recommendReason':
      return '推荐理由'
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
