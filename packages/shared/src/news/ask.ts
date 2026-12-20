// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯「情报直答」共享模型(Web / RN / 后端唯一真相源,2026-12-20 立)。
 *
 * 对标 AIHOT 只有关键词检索,本站搜索进一步升级为:
 * 1. 从自然语言问句里抽取实体词(公司/模型/技术/事件),按主题目录做同义扩展;
 * 2. 在已发布资讯里做确定性相关度排序(标题 > 摘要 > 主题标签 > AI 评分 > 时效);
 * 3. 只用站内真实标题与摘要做抽取式综述,每条结论都带可点击原文来源,不编造内容、不产生模型费用。
 */
import { NEWS_TOPICS, NEWS_TOPIC_GROUPS, matchNewsTopics, newsTopicLabel } from './topics'

/**
 * 只有「公司/模型」与「技术方向」做问句主题扩展;「发布/更新/论文」等内容类型
 * 是问句意图词(如「Google 最近发布了什么」),不能反过来把所有带「推出/发布」的资讯都算命中。
 */
const ENTITY_TOPIC_SLUGS = new Set(
  NEWS_TOPIC_GROUPS.filter(
    (group) => group.id === 'companies' || group.id === 'directions',
  ).flatMap((group) => group.topics.map((topic) => topic.slug)),
)

export const NEWS_ASK_MAX_QUERY_LENGTH = 80
export const NEWS_ASK_DEFAULT_LIMIT = 5
export const NEWS_ASK_MAX_LIMIT = 8

export interface NewsAskSource {
  id: string
  kind: 'article' | 'story'
  title: string
  summary: string
  sourceName: string | null
  publishedAt: string | null
  url: string
  aiScore: number | null
  isSelected: boolean
  storyPublicId: string | null
  matchedTopics: string[]
}

export interface NewsAskTopicHit {
  slug: string
  label: string
}

/** 直答覆盖面的确定性统计(2026-12-20 直答 2.0):信源数、主题数、时间跨度与平均 AI 评分。 */
export interface NewsAskStats {
  sourceCount: number
  topicCount: number
  latestAt: string | null
  earliestAt: string | null
  avgScore: number | null
}

/** 直答延伸追问(点击后直接以该问句重新检索站内资讯)。 */
export interface NewsAskFollowUp {
  query: string
  label: string
}

export interface NewsAskResult {
  query: string
  headline: string
  answer: string
  bullets: NewsAskSource[]
  matchedTopics: NewsAskTopicHit[]
  stats: NewsAskStats
  followUps: NewsAskFollowUp[]
  searchedCount: number
  generatedAt: string
}

/** 排序用的最小文章读面(DB 行 / 归一化文章均可直接传入) */
export interface NewsAskCandidate {
  id?: string | number | null
  title?: string | null
  summary?: string | null
  authorName?: string | null
  sourceName?: string | null
  publishedAt?: string | Date | null
  originalPublishedAt?: string | Date | null
  aiScore?: number | null
  isSelected?: boolean | null
  storyPublicId?: string | null
  topicTags?: unknown
  categoryName?: string | null
  url?: string | null
}

export interface RankedNewsAskCandidate<T extends NewsAskCandidate = NewsAskCandidate> {
  item: T
  score: number
  matchedTopics: string[]
}

const CHINESE_FILLER_RE =
  /请问|帮我|我想知道|想知道|有没有|有什么|有哪些|是什么|怎么样|怎么回事|为什么|怎么|如何|哪些|什么|最近|最新|今天|今日|本周|这周|近期|消息|新闻|资讯|动态|进展|情况|总结|介绍|一下|看看|关于|发布了|发布|推出了|推出|上线了|上线|更新了|更新|吗|呢|啊|吧|了|的|得|地|和|与|及|在|有|是|我|想|请/g

const ENGLISH_STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'what',
  'how',
  'why',
  'when',
  'where',
  'which',
  'who',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'of',
  'to',
  'in',
  'on',
  'at',
  'by',
  'from',
  'about',
  'latest',
  'news',
  'recent',
  'today',
  'update',
  'updates',
  'new',
  'tell',
  'me',
  'show',
  'please',
  'any',
  'anyone',
  'has',
  'have',
  'had',
  'do',
  'does',
  'did',
  'this',
  'that',
  'these',
  'those',
  'it',
  'its',
  'or',
  'not',
  'can',
  'could',
])

function clampText(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  const clean = value.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  return `${clean.slice(0, Math.max(0, max - 1)).trimEnd()}…`
}

/** 问句归一:折叠空白并截断到上限,空串表示不发起直答。 */
export function normalizeNewsAskQuery(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, NEWS_ASK_MAX_QUERY_LENGTH)
}

export interface NewsAskQueryAnalysis {
  /** 去停用词后的检索词(英文按词,中文按去虚词后的短语/二元组) */
  terms: string[]
  /** 命中的主题目录 slug(用于主题加权与前端标签展示) */
  topicSlugs: string[]
  /** 从问句归一出的核心检索串(用于标题提示) */
  core: string
}

/** 从自然语言问句抽取检索词与主题命中(确定性、无外部依赖)。 */
export function analyzeNewsAskQuery(query: string): NewsAskQueryAnalysis {
  const normalized = normalizeNewsAskQuery(query)
  const lower = normalized.toLowerCase()
  if (!lower) return { terms: [], topicSlugs: [], core: '' }

  const topicSlugs: string[] = []
  for (const topic of NEWS_TOPICS) {
    if (!ENTITY_TOPIC_SLUGS.has(topic.slug)) continue
    const labelHit = lower.includes(topic.label.toLowerCase())
    const keywordHit = topic.keywords.some((kw) => {
      const k = kw.trim().toLowerCase()
      return k.length >= 2 && lower.includes(k)
    })
    if (labelHit || keywordHit) topicSlugs.push(topic.slug)
  }

  const terms: string[] = []
  const pushTerm = (term: string): void => {
    const clean = term.trim().toLowerCase()
    if (clean.length < 2 || terms.includes(clean)) return
    terms.push(clean)
  }

  const rawTokens = lower.match(/[a-z0-9][a-z0-9.+_-]*|[\u4e00-\u9fff]+/g) ?? []
  for (const token of rawTokens) {
    if (/^[a-z0-9]/.test(token)) {
      const clean = token.replace(/^[._+-]+|[._+-]+$/g, '')
      if (clean.length >= 2 && !ENGLISH_STOPWORDS.has(clean)) pushTerm(clean)
      continue
    }
    const stripped = token.replace(CHINESE_FILLER_RE, '')
    if (stripped.length >= 2) {
      pushTerm(stripped)
      if (stripped.length > 4) {
        // 长中文短语补二元组,避免整句只按整串匹配而漏掉相关报道
        for (let i = 0; i < stripped.length - 1; i += 1) pushTerm(stripped.slice(i, i + 2))
      }
    }
    // 整段里夹带的主题词也作为检索词(如「大模型最新消息」里的「大模型」不在目录里,保留整段)
  }

  // 主题命中补充其目录关键词,提升同义召回(如问 Google 时同时匹配 gemini / deepmind)
  for (const slug of topicSlugs) {
    const topic = NEWS_TOPICS.find((item) => item.slug === slug)
    if (!topic) continue
    for (const keyword of topic.keywords) {
      const k = keyword.trim().toLowerCase()
      if (k.length >= 2) pushTerm(k)
    }
  }

  return { terms: terms.slice(0, 24), topicSlugs, core: terms[0] ?? normalized }
}

/**
 * 从自然语言问句归一出真正用于检索/标题展示的核心词:
 * 「Google 最近发布了什么」→「Google」,「量子计算突破」原样保留。
 * 直答标题与下方资讯流检索共用同一入口,避免问句整串去搜列表导致「直答有结果、列表却 0 篇」。
 */
export function resolveNewsSearchKeyword(query: unknown): string {
  const normalized = normalizeNewsAskQuery(query)
  if (!normalized) return ''
  const asksQuestion = /[?？]|吗|呢|什么|怎么|如何|哪些|最近|最新|今天|今日|本周/.test(normalized)
  if (!asksQuestion) return normalized
  const core = analyzeNewsAskQuery(normalized).core
  if (!core) return normalized
  const index = normalized.toLowerCase().indexOf(core)
  if (index >= 0) {
    const subject = normalized.slice(index, index + core.length).trim()
    if (subject) return subject
  }
  return core
}

function candidateText(item: NewsAskCandidate): string {
  return [
    item.title,
    item.summary,
    item.categoryName,
    Array.isArray(item.topicTags) ? item.topicTags.join(' ') : '',
  ]
    .filter((part): part is string => typeof part === 'string' && part.length > 0)
    .join(' ')
    .toLowerCase()
}

function candidateTime(item: NewsAskCandidate): number {
  const raw = item.originalPublishedAt ?? item.publishedAt ?? null
  if (!raw) return 0
  const ms = raw instanceof Date ? raw.getTime() : Date.parse(String(raw))
  return Number.isFinite(ms) ? ms : 0
}

function candidateTopics(item: NewsAskCandidate, text: string): string[] {
  const tags = Array.isArray(item.topicTags)
    ? item.topicTags.filter((tag): tag is string => typeof tag === 'string')
    : []
  const hits = new Set(tags)
  for (const topic of NEWS_TOPICS) {
    if (hits.has(topic.slug)) continue
    if (topic.keywords.some((kw) => text.includes(kw.trim().toLowerCase()))) hits.add(topic.slug)
  }
  return Array.from(hits)
}

/** 相关度打分:纯函数,服务端排序与单测共用,保证结果可复现。 */
export function scoreNewsAskCandidate<T extends NewsAskCandidate>(
  item: T,
  analysis: NewsAskQueryAnalysis,
  nowMs: number = Date.now(),
): RankedNewsAskCandidate<T> {
  const title = typeof item.title === 'string' ? item.title.toLowerCase() : ''
  const summary = typeof item.summary === 'string' ? item.summary.toLowerCase() : ''
  const text = candidateText(item)
  const topics = candidateTopics(item, text)
  let score = 0

  for (const term of analysis.terms) {
    if (!term) continue
    if (title.includes(term)) score += 10
    else if (summary.includes(term)) score += 4
    else if (text.includes(term)) score += 2
  }
  for (const slug of analysis.topicSlugs) {
    if (topics.includes(slug)) score += 12
  }

  // 没有显式主题命中时,若检索词全空(纯泛问)仍允许按热度/时效给出榜单
  if (score > 0) {
    const aiScore =
      typeof item.aiScore === 'number' && Number.isFinite(item.aiScore) ? item.aiScore : 0
    score += Math.max(0, Math.min(100, aiScore)) / 50
    if (item.isSelected) score += 1
    const ts = candidateTime(item)
    if (ts > 0 && nowMs > 0) {
      const ageDays = Math.max(0, (nowMs - ts) / 86_400_000)
      score += Math.max(0, 2 - ageDays / 14)
    }
  }
  return { item, score, matchedTopics: topics.filter((slug) => analysis.topicSlugs.includes(slug)) }
}

export function rankNewsAskCandidates<T extends NewsAskCandidate>(
  candidates: readonly T[],
  query: string,
  limit: number = NEWS_ASK_DEFAULT_LIMIT,
  nowMs: number = Date.now(),
): {
  analysis: NewsAskQueryAnalysis
  ranked: Array<RankedNewsAskCandidate<T>>
  searchedCount: number
} {
  const analysis = analyzeNewsAskQuery(query)
  const cappedLimit = Math.max(
    1,
    Math.min(NEWS_ASK_MAX_LIMIT, Math.floor(limit) || NEWS_ASK_DEFAULT_LIMIT),
  )
  const scored = candidates.map((item) => scoreNewsAskCandidate(item, analysis, nowMs))
  const matched = scored
    .filter((row) => row.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      const diff = candidateTime(b.item) - candidateTime(a.item)
      if (diff !== 0) return diff
      return String(b.item.id ?? '').localeCompare(String(a.item.id ?? ''))
    })
  // 泛问/空检索词时给出最近精选榜,避免直答区永远空着;明确检索词无命中则老实返回空
  const fallback =
    matched.length === 0 && analysis.terms.length === 0
      ? scored
          .slice()
          .sort((a, b) => {
            const diff = candidateTime(b.item) - candidateTime(a.item)
            return diff !== 0
              ? diff
              : String(b.item.id ?? '').localeCompare(String(a.item.id ?? ''))
          })
          .map((row) => ({ ...row, score: 1 }))
      : matched
  return { analysis, ranked: fallback.slice(0, cappedLimit), searchedCount: candidates.length }
}

/** 把候选项归一成前端可直接渲染的引用来源。 */
export function toNewsAskSource(
  item: NewsAskCandidate,
  matchedTopics: readonly string[] = [],
): NewsAskSource | null {
  const id = item.id === undefined || item.id === null ? '' : String(item.id).trim()
  const title = clampText(item.title, 160)
  if (!id || !title) return null
  const url =
    typeof item.url === 'string' && item.url.trim()
      ? item.url.trim()
      : `/news/${encodeURIComponent(id)}`
  const sourceNameRaw = item.sourceName ?? item.authorName ?? item.categoryName
  const sourceName = clampText(sourceNameRaw, 40) || null
  const publishedRaw = item.originalPublishedAt ?? item.publishedAt ?? null
  const publishedAt =
    publishedRaw instanceof Date
      ? Number.isFinite(publishedRaw.getTime())
        ? publishedRaw.toISOString()
        : null
      : typeof publishedRaw === 'string' && publishedRaw.trim()
        ? publishedRaw
        : null
  return {
    id,
    kind: 'article',
    title,
    summary: clampText(item.summary, 220),
    sourceName,
    publishedAt,
    url,
    aiScore:
      typeof item.aiScore === 'number' && Number.isFinite(item.aiScore) ? item.aiScore : null,
    isSelected: Boolean(item.isSelected),
    storyPublicId:
      typeof item.storyPublicId === 'string' && item.storyPublicId.trim()
        ? item.storyPublicId
        : null,
    matchedTopics: [...matchedTopics],
  }
}

function formatRelativeDate(publishedAt: string | null, nowMs: number): string {
  if (!publishedAt) return ''
  const ts = Date.parse(publishedAt)
  if (!Number.isFinite(ts)) return ''
  const diffHours = Math.max(0, (nowMs - ts) / 3_600_000)
  if (diffHours < 1) return '刚刚'
  if (diffHours < 24) return `${Math.floor(diffHours)} 小时前`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays < 30) return `${diffDays} 天前`
  const date = new Date(ts)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10
}

const EMPTY_ASK_STATS: NewsAskStats = {
  sourceCount: 0,
  topicCount: 0,
  latestAt: null,
  earliestAt: null,
  avgScore: null,
}

/** 从直答引用列表确定性汇总覆盖统计(不额外请求、不编造)。 */
export function computeNewsAskStats(
  bullets: readonly NewsAskSource[],
  matchedTopics: readonly NewsAskTopicHit[] = [],
): NewsAskStats {
  if (bullets.length === 0 && matchedTopics.length === 0) return { ...EMPTY_ASK_STATS }
  const sources = new Set<string>()
  const topics = new Set<string>(matchedTopics.map((item) => item.slug))
  let latestMs = 0
  let earliestMs = Number.POSITIVE_INFINITY
  let scoreSum = 0
  let scoreCount = 0
  for (const bullet of bullets) {
    if (bullet.sourceName) sources.add(bullet.sourceName)
    for (const slug of bullet.matchedTopics) topics.add(slug)
    if (bullet.publishedAt) {
      const ms = Date.parse(bullet.publishedAt)
      if (Number.isFinite(ms)) {
        if (ms > latestMs) latestMs = ms
        if (ms < earliestMs) earliestMs = ms
      }
    }
    if (typeof bullet.aiScore === 'number' && Number.isFinite(bullet.aiScore)) {
      scoreSum += bullet.aiScore
      scoreCount += 1
    }
  }
  return {
    sourceCount: sources.size,
    topicCount: topics.size,
    latestAt: latestMs > 0 ? new Date(latestMs).toISOString() : null,
    earliestAt: Number.isFinite(earliestMs) ? new Date(earliestMs).toISOString() : null,
    avgScore: scoreCount > 0 ? roundOne(scoreSum / scoreCount) : null,
  }
}

/** 根据命中主题与引用里共现的邻近主题生成 2-3 个可点击延伸追问。 */
export function buildNewsAskFollowUps(input: {
  query: string
  analysis: NewsAskQueryAnalysis
  bullets: readonly NewsAskSource[]
  matchedTopics: readonly NewsAskTopicHit[]
}): NewsAskFollowUp[] {
  const query = normalizeNewsAskQuery(input.query)
  const out: NewsAskFollowUp[] = []
  const seen = new Set<string>([query.toLowerCase()])
  const push = (candidateQuery: string, label?: string): void => {
    if (out.length >= 3) return
    const cleanQuery = normalizeNewsAskQuery(candidateQuery)
    const key = cleanQuery.toLowerCase()
    if (!cleanQuery || seen.has(key)) return
    seen.add(key)
    out.push({ query: cleanQuery, label: clampText(label || cleanQuery, 40) })
  }

  const relatedCounts = new Map<string, number>()
  for (const bullet of input.bullets) {
    const topics = new Set<string>([
      ...bullet.matchedTopics,
      ...matchNewsTopics(`${bullet.title} ${bullet.summary}`),
    ])
    for (const slug of topics) {
      if (input.analysis.topicSlugs.includes(slug)) continue
      relatedCounts.set(slug, (relatedCounts.get(slug) ?? 0) + 1)
    }
  }
  const relatedSlugs = Array.from(relatedCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([slug]) => slug)
  for (const slug of relatedSlugs) {
    push(`${newsTopicLabel(slug)} 最新动态`)
  }
  for (const topic of input.matchedTopics) {
    push(`${topic.label} 最新动态`)
  }
  const subject = resolveNewsSearchKeyword(query)
  if (subject && subject.toLowerCase() !== query.toLowerCase()) {
    push(subject, `查看「${subject}」全部资讯`)
  }
  return out
}

/** 用真实标题与摘要拼出抽取式综述(不调用模型、不编造事实,每句都能在 bullets 找到来源)。 */
export function buildNewsAskResult(input: {
  query: string
  ranked: readonly RankedNewsAskCandidate[]
  analysis: NewsAskQueryAnalysis
  searchedCount: number
  generatedAt?: string
  nowMs?: number
}): NewsAskResult {
  const query = normalizeNewsAskQuery(input.query)
  const nowMs = input.nowMs ?? Date.now()
  const generatedAt = input.generatedAt ?? new Date(nowMs).toISOString()
  const bullets: NewsAskSource[] = []
  for (const row of input.ranked) {
    const source = toNewsAskSource(row.item, row.matchedTopics)
    if (!source) continue
    // 同一事件多篇报道只保留首条作直答引用,避免重复;其余在下方列表仍可见
    if (bullets.some((b) => b.id === source.id)) continue
    bullets.push(source)
  }

  const matchedTopics = input.analysis.topicSlugs.map((slug) => ({
    slug,
    label: newsTopicLabel(slug),
  }))

  if (bullets.length === 0) {
    return {
      query,
      headline: query ? `暂未找到与「${query}」直接相关的资讯` : '输入关键词，直答站内 AI 资讯',
      answer: query
        ? `站内暂未检索到与「${query}」直接相关的已发布资讯。可以换个更短的公司名、模型名或事件关键词再试。`
        : '在搜索框输入公司、模型或事件关键词，这里会用站内真实资讯自动汇总要点并附上原文来源。',
      bullets: [],
      matchedTopics,
      stats: computeNewsAskStats([], matchedTopics),
      followUps: [],
      searchedCount: input.searchedCount,
      generatedAt,
    }
  }

  const sentences: string[] = []
  bullets.slice(0, 3).forEach((bullet, index) => {
    const dateText = formatRelativeDate(bullet.publishedAt, nowMs)
    const meta = [bullet.sourceName, dateText].filter(Boolean).join(' · ')
    const snippet = bullet.summary ? `：${bullet.summary}` : ''
    const tail = meta ? `（${meta}）` : ''
    if (index === 0) sentences.push(`最相关的是《${bullet.title}》${snippet}${tail}。`)
    else sentences.push(`另有《${bullet.title}》${snippet}${tail}。`)
  })
  if (bullets.length > 3) {
    sentences.push(`此外还找到 ${bullets.length - 3} 条相关资讯，见下方来源列表。`)
  }

  // 问句标题用核心实体(如「Google 最近发布了什么」→「Google」),短检索词保持原样
  const subject = resolveNewsSearchKeyword(query)

  const stats = computeNewsAskStats(bullets, matchedTopics)
  const followUps = buildNewsAskFollowUps({
    query,
    analysis: input.analysis,
    bullets,
    matchedTopics,
  })

  return {
    query,
    headline: query
      ? `关于「${subject}」找到 ${bullets.length} 条高相关情报`
      : `站内最新 ${bullets.length} 条精选情报`,
    answer: sentences.join(''),
    bullets,
    matchedTopics,
    stats,
    followUps,
    searchedCount: input.searchedCount,
    generatedAt,
  }
}

/** 后端响应归一:任何字段缺失/脏数据都回落到安全默认值,前端不因坏响应崩页。 */
export function normalizeNewsAskResult(raw: unknown): NewsAskResult {
  const record = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const query = normalizeNewsAskQuery(record.query)
  const rawBullets = Array.isArray(record.bullets) ? record.bullets : []
  const bullets: NewsAskSource[] = []
  for (const row of rawBullets) {
    if (!row || typeof row !== 'object') continue
    const item = row as Record<string, unknown>
    const id = typeof item.id === 'string' ? item.id.trim() : ''
    const title = clampText(item.title, 160)
    if (!id || !title) continue
    const publishedRaw = item.publishedAt
    bullets.push({
      id,
      kind: item.kind === 'story' ? 'story' : 'article',
      title,
      summary: clampText(item.summary, 220),
      sourceName: clampText(item.sourceName, 40) || null,
      publishedAt: typeof publishedRaw === 'string' && publishedRaw.trim() ? publishedRaw : null,
      url:
        typeof item.url === 'string' && item.url.trim()
          ? item.url
          : item.kind === 'story'
            ? `/news/story/${encodeURIComponent(id)}`
            : `/news/${encodeURIComponent(id)}`,
      aiScore:
        typeof item.aiScore === 'number' && Number.isFinite(item.aiScore) ? item.aiScore : null,
      isSelected: Boolean(item.isSelected),
      storyPublicId: typeof item.storyPublicId === 'string' ? item.storyPublicId : null,
      matchedTopics: Array.isArray(item.matchedTopics)
        ? item.matchedTopics.filter((t): t is string => typeof t === 'string')
        : [],
    })
  }
  const rawTopics = Array.isArray(record.matchedTopics) ? record.matchedTopics : []
  const matchedTopics: NewsAskTopicHit[] = []
  for (const row of rawTopics) {
    if (!row || typeof row !== 'object') continue
    const item = row as Record<string, unknown>
    const slug = typeof item.slug === 'string' ? item.slug.trim() : ''
    if (!slug) continue
    matchedTopics.push({
      slug,
      label:
        typeof item.label === 'string' && item.label.trim()
          ? item.label.trim()
          : newsTopicLabel(slug),
    })
  }
  const fallbackStats = computeNewsAskStats(bullets, matchedTopics)
  const rawStats =
    record.stats && typeof record.stats === 'object'
      ? (record.stats as Record<string, unknown>)
      : null
  const statsNum = (value: unknown, fallback: number): number =>
    typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback
  const stats: NewsAskStats = rawStats
    ? {
        sourceCount: statsNum(rawStats.sourceCount, fallbackStats.sourceCount),
        topicCount: statsNum(rawStats.topicCount, fallbackStats.topicCount),
        latestAt:
          typeof rawStats.latestAt === 'string' && rawStats.latestAt.trim()
            ? rawStats.latestAt
            : fallbackStats.latestAt,
        earliestAt:
          typeof rawStats.earliestAt === 'string' && rawStats.earliestAt.trim()
            ? rawStats.earliestAt
            : fallbackStats.earliestAt,
        avgScore:
          typeof rawStats.avgScore === 'number' && Number.isFinite(rawStats.avgScore)
            ? rawStats.avgScore
            : fallbackStats.avgScore,
      }
    : fallbackStats

  const rawFollowUps = Array.isArray(record.followUps) ? record.followUps : []
  const followUps: NewsAskFollowUp[] = []
  for (const row of rawFollowUps) {
    if (followUps.length >= 3) break
    let query = ''
    let label = ''
    if (typeof row === 'string') {
      query = normalizeNewsAskQuery(row)
    } else if (row && typeof row === 'object') {
      const item = row as Record<string, unknown>
      query = normalizeNewsAskQuery(item.query)
      label = typeof item.label === 'string' ? clampText(item.label, 40) : ''
    }
    if (!query) continue
    if (followUps.some((entry) => entry.query.toLowerCase() === query.toLowerCase())) continue
    followUps.push({ query, label: label || query })
  }

  return {
    query,
    headline:
      typeof record.headline === 'string' && record.headline.trim()
        ? record.headline
        : query
          ? `关于「${query}」的情报直答`
          : '情报直答',
    answer: typeof record.answer === 'string' ? record.answer : '',
    bullets,
    matchedTopics,
    stats,
    followUps,
    searchedCount:
      typeof record.searchedCount === 'number' && Number.isFinite(record.searchedCount)
        ? Math.max(0, Math.floor(record.searchedCount))
        : 0,
    generatedAt: typeof record.generatedAt === 'string' ? record.generatedAt : '',
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
