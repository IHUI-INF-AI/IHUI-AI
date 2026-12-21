// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 自有信源雷达（News Engine）共享模型与确定性算法。
 *
 * 目标：不依赖第三方资讯 API，也能完成「多源采集 → 透明评分 → 事件聚簇 → 独立来源热度」。
 * 本文件只放纯函数与类型，Web / RN / API 共用同一套口径。
 */

export type NewsEngineSourceKind =
  'rss' | 'web_list' | 'json_list' | 'x_search' | 'mp_account' | 'external'

export type NewsEngineSourceTier = 'T1' | 'T1_5' | 'T2'
export type NewsEngineParticipationMode = 'editorial' | 'hot_signal' | 'isolated'

export interface NewsEngineSourceTypeMeta {
  id: NewsEngineSourceKind
  label: string
  description: string
  fetchMode: 'active' | 'push'
  costNote: string
}

export const NEWS_ENGINE_SOURCE_TYPES: readonly NewsEngineSourceTypeMeta[] = [
  {
    id: 'rss',
    label: 'RSS / Atom',
    description: '博客、媒体、Substack 与 RSSHub 转出的公众号订阅源',
    fetchMode: 'active',
    costNote: '免费直连，按发布时间入库',
  },
  {
    id: 'web_list',
    label: '网页列表',
    description: '没有 RSS 的新闻列表、博客列表、更新日志，按 CSS 选择器提取',
    fetchMode: 'active',
    costNote: '免费直连，不依赖付费渲染服务',
  },
  {
    id: 'json_list',
    label: 'JSON 接口',
    description: '返回 JSON 的公开接口，按字段路径映射标题、链接与时间',
    fetchMode: 'active',
    costNote: '免费直连，只读取公开接口',
  },
  {
    id: 'x_search',
    label: 'X 讨论信号',
    description: '外部脚本采集后推送进来，只作热度讨论信号，不单独展示',
    fetchMode: 'push',
    costNote: '零付费，不调用按次计费接口',
  },
  {
    id: 'mp_account',
    label: '公众号文章',
    description: '自有采集工具或手工整理后经推送接口接入',
    fetchMode: 'push',
    costNote: '零付费，不调用按次计费接口',
  },
  {
    id: 'external',
    label: '外部推送',
    description: '任意脚本、爬虫或内部系统通过受保护接口推送条目',
    fetchMode: 'push',
    costNote: '零付费，Token 保护',
  },
] as const

const SOURCE_KIND_LABELS = new Map<NewsEngineSourceKind, string>(
  NEWS_ENGINE_SOURCE_TYPES.map((item) => [item.id, item.label]),
)

export function newsEngineSourceTypeLabel(kind: NewsEngineSourceKind): string {
  return SOURCE_KIND_LABELS.get(kind) ?? '外部推送'
}

export interface NewsEngineSource {
  id: string
  name: string
  url: string
  kind: NewsEngineSourceKind
  tier: NewsEngineSourceTier
  participationMode: NewsEngineParticipationMode
  enabled: boolean
  status: string
  lastFetchAt: string | null
  lastFetchStatus: string | null
  lastFetchCount: number
  lastError: string | null
  itemCount: number
}

export interface NewsEngineItem {
  id: string
  sourceId: string
  sourceName: string
  sourceKind: NewsEngineSourceKind
  sourceTier: NewsEngineSourceTier
  participationMode: NewsEngineParticipationMode
  title: string
  summary: string
  url: string
  author: string | null
  publishedAt: string | null
  fetchedAt: string
  score: number
  selected: boolean
  scoreReason: string
  keywords: string[]
  clusterId: string
}

export interface NewsEngineCluster {
  id: string
  title: string
  summary: string
  representativeUrl: string
  representativeSource: string
  representativeTier: NewsEngineSourceTier
  sourceCount: number
  itemCount: number
  hotness: number
  heatLabel: '爆发' | '升温' | '新晋' | '平稳'
  /** 最近 6 小时相对前 6 小时的加权热度涨速（百分比，-100 到 300）。 */
  growthRate?: number
  /** 事件首次出现距现在不足 6 小时。 */
  isNew?: boolean
  /** 聚簇综合置信度（0-100）：标题相似度、共同实体与人工锁定的合成分。 */
  confidence?: number
  /** 是否包含人工归属锁定（强制合并或隔离）。 */
  locked?: boolean
  keywords: string[]
  firstSeenAt: string | null
  latestAt: string | null
  sources: string[]
  items: NewsEngineItem[]
}

export interface NewsEngineStats {
  sources: number
  enabledSources: number
  items: number
  editorialItems: number
  selectedItems: number
  clusters: number
  lastFetchedAt: string | null
}

export interface NewsEngineOverview {
  generatedAt: string
  stats: NewsEngineStats
  clusters: NewsEngineCluster[]
  latest: NewsEngineItem[]
  sources: NewsEngineSource[]
  sourceTypes: readonly NewsEngineSourceTypeMeta[]
}

const TIER_BASE_SCORE: Record<NewsEngineSourceTier, number> = {
  T1: 72,
  T1_5: 66,
  T2: 60,
}

const TIER_SELECT_LINE: Record<NewsEngineSourceTier, number> = {
  T1: 86,
  T1_5: 84,
  T2: 82,
}

const TIER_HOT_WEIGHT: Record<NewsEngineSourceTier, number> = {
  T1: 1.6,
  T1_5: 1.25,
  T2: 1,
}

const ACTION_PATTERN =
  /(发布|推出|上线|开源|更新|升级|融资|收购|合并|合作|突破|亮相|问世|宣布|launch|release|unveil|open[- ]?sourc|raise|acquir|introduc|update|ship|announce)/i

const NOISE_PATTERN = /(招聘|活动预告|课程推荐|优惠|折扣|抽奖|广告|带货|直播预告|内推|实习)/i
const NUMBER_PATTERN = /\d+(?:\.\d+)?/

const STOPWORDS = new Set([
  'the',
  'a',
  'an',
  'of',
  'to',
  'in',
  'and',
  'for',
  'with',
  'on',
  'is',
  'are',
  'new',
  'how',
  'why',
  'what',
  'from',
  'by',
  'at',
  'as',
  'or',
  'its',
  'this',
  'that',
  'will',
  'has',
  'have',
  'been',
  'into',
  'about',
  'after',
  'over',
  'ai',
  'show',
  'hn',
  'open-source',
  'open',
  'source',
  'we',
  'our',
  'built',
  'building',
  'guide',
  'tutorial',
  '发布',
  '推出',
  '上线',
  '更新',
  '升级',
  '宣布',
  '消息',
  '重磅',
  '最新',
  '我们',
  '这个',
  '一个',
  '如何',
  '什么',
  '可以',
  '已经',
  '正在',
  '以及',
  '进行',
  '表示',
  '显示',
  '今日',
  '今天',
])

export function stripNewsEngineHtml(input: string): string {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

const NEWS_ENGINE_BOILERPLATE_SUMMARY =
  /^(点击查看原文|查看原文|阅读原文|阅读全文|查看全文|read more|continue reading|learn more)[>》!！.。\s]*$/i

export function cleanNewsEngineSummary(input: string): string {
  const stripped = stripNewsEngineHtml(input)
  if (!stripped) return ''
  if (NEWS_ENGINE_BOILERPLATE_SUMMARY.test(stripped)) return ''
  if (stripped.length <= 12 && /(点击|查看|阅读).{0,2}(原文|全文)/.test(stripped)) return ''
  return stripped
}

/** 32 位 FNV-1a 双哈希拼成 16 位 hex，稳定且无外部依赖。 */
export function stableNewsEngineHash(input: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b9
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i)
    h1 ^= c
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= c + i
    h2 = Math.imul(h2, 0x85ebca6b)
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')
}

export function canonicalNewsEngineUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  try {
    const url = new URL(trimmed)
    url.hash = ''
    const drop = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref']
    for (const key of drop) url.searchParams.delete(key)
    const search = url.searchParams.toString()
    const host = url.hostname.replace(/^www\./i, '').toLowerCase()
    return `${url.protocol}//${host}${url.pathname.replace(/\/+$/, '') || '/'}${search ? `?${search}` : ''}`
  } catch {
    return trimmed
  }
}

export function normalizeNewsEngineTitle(title: string): string {
  return title
    .normalize('NFKC')
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function tokenizeNewsText(input: string): string[] {
  const normalized = input.normalize('NFKC').toLowerCase()
  const tokens: string[] = []
  const seen = new Set<string>()
  const push = (token: string) => {
    if (!token || STOPWORDS.has(token) || seen.has(token)) return
    seen.add(token)
    tokens.push(token)
  }

  for (const match of normalized.matchAll(/[a-z0-9]+(?:[.-][a-z0-9]+)*/g)) {
    const token = match[0]
    if (token.length >= 2 && !/^\d+$/.test(token)) push(token)
  }

  for (const match of normalized.matchAll(/[\u3400-\u9fff]+/g)) {
    const chunk = match[0]
    for (let i = 0; i < chunk.length - 1; i += 1) {
      push(chunk.slice(i, i + 2))
    }
  }
  return tokens
}

function tokenWeight(token: string): number {
  return /^[a-z0-9]/.test(token) ? 2.2 : 1
}

function weightedJaccard(a: string[], b: string[]): number {
  const setA = new Set(a)
  const setB = new Set(b)
  if (setA.size === 0 || setB.size === 0) return 0
  let intersection = 0
  let union = 0
  for (const token of setA) {
    const w = tokenWeight(token)
    union += w
    if (setB.has(token)) intersection += w
  }
  for (const token of setB) {
    if (!setA.has(token)) union += tokenWeight(token)
  }
  return union > 0 ? intersection / union : 0
}

export function newsEngineTextSimilarity(a: string, b: string): number {
  return weightedJaccard(tokenizeNewsText(a), tokenizeNewsText(b))
}

const GENERIC_ENTITY_TOKENS = new Set([
  'introducing',
  'introduce',
  'building',
  'build',
  'built',
  'launch',
  'launching',
  'release',
  'releasing',
  'announce',
  'announcing',
  'update',
  'updates',
  'agent',
  'agents',
  'model',
  'models',
  'with',
  'from',
  'that',
  'this',
  'your',
  'into',
  'about',
  'after',
  'over',
  'through',
  'using',
  'based',
  'more',
  'most',
  'every',
  'what',
  'when',
  'where',
  'which',
  'while',
  'their',
  'there',
  'these',
  'those',
  'open',
  'source',
  'first',
  'best',
  'next',
  'world',
  'news',
  'blog',
  'company',
  'future',
  'work',
  'works',
  'make',
  'making',
  'help',
  'helps',
  'helping',
  'tool',
  'tools',
  'data',
  'system',
  'systems',
])

export function extractNewsEngineEntities(title: string): Set<string> {
  const tokens = tokenizeNewsText(title).filter(
    (token) => /^[a-z]/.test(token) && token.length >= 3 && !GENERIC_ENTITY_TOKENS.has(token),
  )
  return new Set(tokens)
}

export function extractNewsEngineKeywords(text: string, limit = 4): string[] {
  const counts = new Map<string, number>()
  for (const token of tokenizeNewsText(text)) {
    if (token.length < 2) continue
    counts.set(token, (counts.get(token) ?? 0) + (tokenWeight(token) > 1 ? 1.6 : 1))
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, limit)
    .map(([token]) => token)
}

export interface NewsEngineScoreInput {
  title: string
  summary: string
  sourceTier: NewsEngineSourceTier
  participationMode?: NewsEngineParticipationMode
}

export interface NewsEngineScoreResult {
  score: number
  selected: boolean
  reason: string
}

export function scoreNewsEngineItem(input: NewsEngineScoreInput): NewsEngineScoreResult {
  if (input.participationMode === 'hot_signal') {
    return { score: 0, selected: false, reason: '仅作热度讨论信号，不进入精选' }
  }
  if (input.participationMode === 'isolated') {
    return { score: 0, selected: false, reason: '隔离信源，不参与公开评选' }
  }

  const title = input.title.trim()
  const summary = input.summary.trim()
  const tierLabel =
    input.sourceTier === 'T1'
      ? '官方一手信源'
      : input.sourceTier === 'T1_5'
        ? '官方账号 / 准官方'
        : '行业媒体 / 个人'
  const parts: string[] = [tierLabel]
  let score = TIER_BASE_SCORE[input.sourceTier]

  if (title.length >= 8) {
    score += 4
    parts.push('标题完整')
  }
  if (summary.length >= 20) {
    score += 3
    parts.push('有摘要')
  }
  if (summary.length >= 60) {
    score += 3
  }
  if (ACTION_PATTERN.test(title) || ACTION_PATTERN.test(summary.slice(0, 80))) {
    score += 12
    parts.push('含明确动作')
  }
  if (NUMBER_PATTERN.test(title)) {
    score += 4
    parts.push('含版本或数字')
  }
  if (NOISE_PATTERN.test(`${title} ${summary}`)) {
    score -= 30
    parts.push('疑似推广或招聘')
  }

  score = Math.max(0, Math.min(100, Math.round(score)))
  const selected = score >= TIER_SELECT_LINE[input.sourceTier]
  return {
    score,
    selected,
    reason: `${parts.join(' · ')} · ${selected ? '达到精选线' : '留在动态池'}`,
  }
}

export interface NewsEngineRawItem {
  id: string
  sourceId: string
  sourceName: string
  sourceKind: NewsEngineSourceKind
  sourceTier: NewsEngineSourceTier
  participationMode: NewsEngineParticipationMode
  title: string
  summary: string
  url: string
  author: string | null
  publishedAt: string | null
  fetchedAt: string
  /** 生产流水线写入的最终评分/入选/理由与关键词；存在时优先于规则重算。 */
  scoreOverride?: number
  selectedOverride?: boolean
  scoreReasonOverride?: string
  keywordsOverride?: string[]
}

function safeTimestamp(value: string | null): number {
  if (!value) return 0
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : 0
}

function ageHoursOf(
  item: Pick<NewsEngineItem, 'publishedAt' | 'fetchedAt'>,
  nowMs: number,
): number {
  const ts = safeTimestamp(item.publishedAt) || safeTimestamp(item.fetchedAt) || nowMs
  return Math.max(0, (nowMs - ts) / 3_600_000)
}

function compareRepresentative(a: NewsEngineItem, b: NewsEngineItem): number {
  if (a.selected !== b.selected) return a.selected ? -1 : 1
  const tierDiff = TIER_HOT_WEIGHT[b.sourceTier] - TIER_HOT_WEIGHT[a.sourceTier]
  if (tierDiff !== 0) return tierDiff
  if (b.score !== a.score) return b.score - a.score
  return safeTimestamp(a.publishedAt) - safeTimestamp(b.publishedAt)
}

function finalizeCluster(
  items: NewsEngineItem[],
  nowMs: number,
  meta: { locked?: boolean } = {},
): NewsEngineCluster | null {
  if (items.length === 0) return null
  const sorted = [...items].sort(compareRepresentative)
  const rep = sorted[0]
  if (!rep) return null
  const repUrl = canonicalNewsEngineUrl(rep.url) || normalizeNewsEngineTitle(rep.title)
  const id = `evt_${stableNewsEngineHash(repUrl)}`

  const bestBySource = new Map<string, NewsEngineItem>()
  for (const item of sorted) {
    const prev = bestBySource.get(item.sourceId)
    if (!prev || compareRepresentative(item, prev) < 0) bestBySource.set(item.sourceId, item)
  }

  let recentWeight = 0
  let recent6hWeight = 0
  let prev6hWeight = 0
  for (const item of bestBySource.values()) {
    const age = ageHoursOf(item, nowMs)
    if (age <= 6) recent6hWeight += TIER_HOT_WEIGHT[item.sourceTier] * 0.5 ** (age / 24)
    else if (age <= 12) prev6hWeight += TIER_HOT_WEIGHT[item.sourceTier] * 0.5 ** (age / 24)
    if (age > 48) continue
    recentWeight += TIER_HOT_WEIGHT[item.sourceTier] * 0.5 ** (age / 24)
  }
  const sourceCount = bestBySource.size
  const diversity = 1 + 0.18 * Math.max(0, sourceCount - 1)
  const rawHotness = recentWeight * diversity * 20 + Math.log2(items.length + 1) * 3
  const growthRaw =
    prev6hWeight > 0
      ? ((recent6hWeight - prev6hWeight) / prev6hWeight) * 100
      : recent6hWeight > 0
        ? 100
        : 0
  const growthRate = Math.round(Math.max(-100, Math.min(300, growthRaw)))
  const hotness = Math.max(
    0,
    Math.min(100, Math.round(rawHotness + Math.min(8, Math.max(0, growthRate) / 25))),
  )

  const timestamps = sorted
    .map((item) => safeTimestamp(item.publishedAt) || safeTimestamp(item.fetchedAt))
    .filter((ts) => ts > 0)
  const firstMs = timestamps.length > 0 ? Math.min(...timestamps) : 0
  const latestMs = timestamps.length > 0 ? Math.max(...timestamps) : 0
  const latestAge = latestMs > 0 ? (nowMs - latestMs) / 3_600_000 : 999
  const firstAge = firstMs > 0 ? (nowMs - firstMs) / 3_600_000 : 999
  const isNew = firstAge <= 6
  const heatLabel: NewsEngineCluster['heatLabel'] =
    hotness >= 60 ? '爆发' : hotness >= 30 ? '升温' : latestAge <= 24 ? '新晋' : '平稳'
  let avgSimilarity = 0
  if (sorted.length > 1) {
    for (const item of sorted.slice(1)) {
      avgSimilarity += newsEngineTextSimilarity(rep.title, item.title)
    }
    avgSimilarity /= sorted.length - 1
  }
  const confidence = meta.locked && sorted.length > 1
    ? 100
    : sorted.length === 1
      ? 85
      : Math.round(Math.max(50, Math.min(99, 55 + avgSimilarity * 110)))

  const keywordSource = sorted
    .slice(0, 5)
    .map((item) => `${item.title} ${item.summary}`)
    .join(' ')
  const keywords = extractNewsEngineKeywords(keywordSource, 4)
  const summary =
    rep.summary.trim() || sorted.find((item) => item.summary.trim())?.summary.trim() || ''

  return {
    id,
    title: rep.title,
    summary: summary.slice(0, 200),
    representativeUrl: rep.url,
    representativeSource: rep.sourceName,
    representativeTier: rep.sourceTier,
    sourceCount,
    itemCount: sorted.length,
    hotness,
    heatLabel,
    growthRate,
    isNew,
    confidence,
    locked: Boolean(meta.locked),
    keywords,
    firstSeenAt: firstMs > 0 ? new Date(firstMs).toISOString() : null,
    latestAt: latestMs > 0 ? new Date(latestMs).toISOString() : null,
    sources: sorted
      .map((item) => item.sourceName)
      .filter((name, index, arr) => arr.indexOf(name) === index),
    items: sorted,
  }
}

export function buildNewsEngineItems(rawItems: NewsEngineRawItem[]): NewsEngineItem[] {
  return rawItems
    .filter((item) => item.title.trim().length > 0)
    .map((item) => {
      const summary = cleanNewsEngineSummary(item.summary)
      const score = scoreNewsEngineItem({
        title: item.title,
        summary,
        sourceTier: item.sourceTier,
        participationMode: item.participationMode,
      })
      const finalScore =
        typeof item.scoreOverride === 'number' ? item.scoreOverride : score.score
      const finalSelected =
        typeof item.selectedOverride === 'boolean' ? item.selectedOverride : score.selected
      return {
        ...item,
        summary,
        score: finalScore,
        selected: finalSelected,
        scoreReason: item.scoreReasonOverride || score.reason,
        keywords:
          item.keywordsOverride && item.keywordsOverride.length > 0
            ? item.keywordsOverride.slice(0, 4)
            : extractNewsEngineKeywords(`${item.title} ${summary}`, 3),
        clusterId: '',
      }
    })
}

export type NewsEngineClusterRelation = 'same_event' | 'follow_up' | 'unrelated' | 'roundup'

export interface NewsEngineClusterPairAssessment {
  relation: NewsEngineClusterRelation
  /** 标题加权相似度 0-1。 */
  similarity: number
  /** 标题共享的实义词数量（中英文都计入）。 */
  sharedEntities: number
  /** 两篇报道发布时间差（小时）。 */
  timeGapHours: number
  /** 判定置信度 0-1。 */
  confidence: number
  reason: string
}

export type NewsEngineClusterOverrideAction = 'force_join' | 'force_isolate'

export interface NewsEngineClusterOverride {
  action: NewsEngineClusterOverrideAction
  anchorArticleId?: string
}

export interface BuildNewsEngineClustersOptions {
  now?: number
  threshold?: number
  /** articleId → 人工归属锁定；force_join 强制并入锚点文章，force_isolate 强制单独成簇。 */
  overrides?: Record<string, NewsEngineClusterOverride>
  /** 模型四分类结果：pairKey(aId,bId) → same_event / follow_up / unrelated / roundup。 */
  pairDecisions?: Record<string, NewsEngineClusterRelation>
}

export function newsEngineClusterPairKey(aId: string, bId: string): string {
  return aId < bId ? `${aId}|${bId}` : `${bId}|${aId}`
}

/** 两个报道标题的实义词集合（停用词之外的 token，中文按二元组计）。 */
function significantTitleTokens(title: string): Set<string> {
  return new Set(tokenizeNewsText(title).filter((token) => token.length >= 2))
}

/** 返回两篇报道的共享实义词数量。 */
export function countSharedTitleTokens(aTitle: string, bTitle: string): number {
  const a = significantTitleTokens(aTitle)
  const b = significantTitleTokens(bTitle)
  let shared = 0
  for (const token of a) {
    if (b.has(token)) shared += 1
  }
  return shared
}

/**
 * 标题是否为多话题汇总/期刊式栏目（早报、晚报、周报、盘点、汇总、综述等）。
 * 用边界与分隔符约束，避免把「人民日报」这类机构名误判成日报栏目。
 */
export function isNewsEngineRoundupTitle(title: string): boolean {
  return (
    /(?:^|[\s【\[（(·:：\-—|｜])(?:早报|晚报|午报|日报|周报|月报|简讯|盘点|汇总|综述)(?:[\s】\]）)：:｜|\-—]|$)/.test(title) ||
    /(?:盘点|汇总|综述|早报|晚报|周报|月报)(?:[丨｜|]|$)/.test(title) ||
    /(?:AI|科技|财经|新闻|行业)(?:早报|晚报|午报|日报|周报|月报)$/.test(title.trim()) ||
    /\b(?:daily|weekly|roundup|digest|newsletter)\b/i.test(title)
  )
}

/**
 * 规则四分类：同事件 / 后续进展 / 无关系 / 多话题汇总。
 * 标题相似度与共享实义词双门槛；后续进展不并入同簇，汇总稿不并入单一事件簇。
 */
export function assessNewsEngineClusterPair(
  a: Pick<NewsEngineItem, 'id' | 'title' | 'url' | 'publishedAt' | 'fetchedAt'>,
  b: Pick<NewsEngineItem, 'id' | 'title' | 'url' | 'publishedAt' | 'fetchedAt'>,
): NewsEngineClusterPairAssessment {
  const urlA = canonicalNewsEngineUrl(a.url)
  const urlB = canonicalNewsEngineUrl(b.url)
  const tsA = safeTimestamp(a.publishedAt) || safeTimestamp(a.fetchedAt)
  const tsB = safeTimestamp(b.publishedAt) || safeTimestamp(b.fetchedAt)
  const timeGapHours = tsA > 0 && tsB > 0 ? Math.abs(tsA - tsB) / 3_600_000 : 0
  const similarity = weightedJaccard(
    tokenizeNewsText(a.title),
    tokenizeNewsText(b.title),
  )
  const sharedEntities = countSharedTitleTokens(a.title, b.title)
  if (urlA && urlA === urlB) {
    return {
      relation: 'same_event',
      similarity,
      sharedEntities,
      timeGapHours,
      confidence: 1,
      reason: '同一原文链接',
    }
  }

  const aRoundup = isNewsEngineRoundupTitle(a.title)
  const bRoundup = isNewsEngineRoundupTitle(b.title)
  const numbersOf = (title: string): string => {
    const matches = title.match(/\d+(?:\.\d+)?/g) ?? []
    return [...new Set(matches)].sort().join(',')
  }
  if (aRoundup && bRoundup) {
    if (numbersOf(a.title) !== numbersOf(b.title)) {
      return {
        relation: 'unrelated',
        similarity,
        sharedEntities,
        timeGapHours,
        confidence: 0.9,
        reason: '周期性栏目但期号或日期不同',
      }
    }
    return {
      relation: 'roundup',
      similarity,
      sharedEntities,
      timeGapHours,
      confidence: 0.88,
      reason: '双方均为多话题汇总栏目，不并入单一事件簇',
    }
  }
  if (aRoundup || bRoundup) {
    return {
      relation: 'roundup',
      similarity,
      sharedEntities,
      timeGapHours,
      confidence: 0.86,
      reason: '其中一方为多话题汇总稿，不并入单一事件簇',
    }
  }
  const OPPOSITE_PAIRS: ReadonlyArray<readonly [RegExp, RegExp, string]> = [
    [/涨停/, /跌停/, '涨停与跌停相反'],
    [/上涨|走高|大涨/, /下跌|走低|大跌/, '涨跌方向相反'],
    [/增持|买入/, /减持|卖出/, '增减持方向相反'],
    [/盈利|扭亏/, /亏损|预亏/, '盈亏方向相反'],
    [/通过|批准/, /否决|驳回/, '表决结果相反'],
    [/开源/, /闭源/, '开源与闭源相反'],
  ]
  for (const [left, right, reasonText] of OPPOSITE_PAIRS) {
    if ((left.test(a.title) && right.test(b.title)) || (right.test(a.title) && left.test(b.title))) {
      return {
        relation: 'unrelated',
        similarity,
        sharedEntities,
        timeGapHours,
        confidence: 0.88,
        reason: reasonText,
      }
    }
  }

  let relation: NewsEngineClusterRelation = 'unrelated'
  let confidence = Math.max(0.55, 0.92 - similarity)
  let reason = '标题与关键词差异较大'

  if (timeGapHours > 168) {
    relation = 'unrelated'
    confidence = 0.8
    reason = '发布时间相隔超过 7 天'
  } else if (
    similarity >= 0.46 ||
    (similarity >= 0.24 && sharedEntities >= 2) ||
    (similarity >= 0.2 && sharedEntities >= 3)
  ) {
    relation = 'same_event'
    confidence = Math.min(0.99, 0.74 + similarity * 0.45 + Math.min(0.12, sharedEntities * 0.03))
    reason = `标题相似度 ${Math.round(similarity * 100)}%，共享 ${sharedEntities} 个实义词`
  } else if (similarity >= 0.12 && sharedEntities >= 1) {
    relation = 'follow_up'
    confidence = Math.min(0.9, 0.58 + similarity * 0.6)
    reason = `共享 ${sharedEntities} 个实义词但动作或时间不同，判为后续进展`
  } else if (similarity >= 0.2) {
    relation = 'follow_up'
    confidence = Math.min(0.86, 0.5 + similarity * 0.5)
    reason = '标题相近但缺少同一事件证据，按后续报道处理'
  }
  return { relation, similarity, sharedEntities, timeGapHours, confidence, reason }
}

export function buildNewsEngineClusters(
  items: NewsEngineItem[],
  options: BuildNewsEngineClustersOptions = {},
): NewsEngineCluster[] {
  const nowMs = options.now ?? Date.now()
  const threshold = options.threshold ?? 0.28
  const editorialItems = items.filter((item) => item.participationMode === 'editorial')
  const editorialUrls = new Set(
    editorialItems.map((item) => canonicalNewsEngineUrl(item.url)).filter(Boolean),
  )
  // hot_signal 只作热度讨论信号：只有与正式报道同 URL 时才并入对应事件，不单独成簇。
  const valid = items.filter(
    (item) =>
      item.participationMode === 'editorial' ||
      (item.participationMode === 'hot_signal' &&
        editorialUrls.has(canonicalNewsEngineUrl(item.url))),
  )
  if (valid.length === 0) return []

  const indexById = new Map<string, number>()
  valid.forEach((item, index) => indexById.set(item.id, index))
  const parent = valid.map((_, index) => index)
  const find = (x: number): number => {
    let root = x
    while (parent[root] !== root) root = parent[root] as number
    let cursor = x
    while (parent[cursor] !== cursor) {
      const next = parent[cursor] as number
      parent[cursor] = root
      cursor = next
    }
    return root
  }
  const union = (a: number, b: number): void => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent[rb] = ra
  }

  const overrides = options.overrides ?? {}
  const isolated = new Set<number>()
  for (const item of valid) {
    const override = overrides[item.id]
    if (!override) continue
    if (override.action === 'force_isolate') {
      isolated.add(indexById.get(item.id) as number)
    } else if (override.anchorArticleId) {
      const anchorIndex = indexById.get(override.anchorArticleId)
      const ownIndex = indexById.get(item.id)
      if (anchorIndex !== undefined && ownIndex !== undefined && anchorIndex !== ownIndex) {
        union(anchorIndex, ownIndex)
      }
    }
  }

  const tokenCache = new Map<string, Set<string>>()
  const tokensOf = (title: string): Set<string> => {
    const cached = tokenCache.get(title)
    if (cached) return cached
    const tokens = new Set(tokenizeNewsText(title))
    tokenCache.set(title, tokens)
    return tokens
  }

  for (let i = 0; i < valid.length; i += 1) {
    if (isolated.has(i)) continue
    const a = valid[i]
    if (!a) continue
    const tokensA = tokensOf(a.title)
    for (let j = i + 1; j < valid.length; j += 1) {
      if (isolated.has(j)) continue
      const b = valid[j]
      if (!b) continue
      if (find(i) === find(j)) continue
      const tokensB = tokensOf(b.title)
      const key = newsEngineClusterPairKey(a.id, b.id)
      const modelDecision = options.pairDecisions?.[key]
      if (modelDecision) {
        if (modelDecision === 'same_event') union(i, j)
        continue
      }
      let shared = 0
      for (const token of tokensA) {
        if (tokensB.has(token)) shared += 1
      }
      if (shared === 0) continue
      const similarity = weightedJaccard([...tokensA], [...tokensB])
      // 低于规则候选线的组合直接跳过，避免为每一对都做完整判定。
      if (similarity < 0.1 && shared < 2) continue
      const assessment = assessNewsEngineClusterPair(a, b)
      if (assessment.relation === 'same_event') union(i, j)
      else if (
        assessment.relation !== 'roundup' &&
        threshold > 0 &&
        similarity >= threshold &&
        shared >= 2 &&
        threshold <= 0.28
      ) {
        union(i, j)
      }
    }
  }

  const groups = new Map<number, NewsEngineItem[]>()
  valid.forEach((item, index) => {
    const root = find(index)
    const bucket = groups.get(root)
    if (bucket) bucket.push(item)
    else groups.set(root, [item])
  })

  const finalized: NewsEngineCluster[] = []
  for (const group of groups.values()) {
    const result = finalizeCluster(group, nowMs, {
      locked: group.some((item) => Boolean(overrides[item.id])),
    })
    if (!result) continue
    for (const item of result.items) item.clusterId = result.id
    finalized.push(result)
  }

  return finalized.sort((a, b) => {
    if (b.hotness !== a.hotness) return b.hotness - a.hotness
    if (b.sourceCount !== a.sourceCount) return b.sourceCount - a.sourceCount
    return safeTimestamp(b.latestAt) - safeTimestamp(a.latestAt)
  })
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function normalizeSource(raw: unknown): NewsEngineSource | null {
  const r = asRecord(raw)
  const id = asString(r.id)
  const name = asString(r.name)
  if (!id || !name) return null
  const kindRaw = asString(r.kind, 'external')
  const kind: NewsEngineSourceKind = NEWS_ENGINE_SOURCE_TYPES.some((t) => t.id === kindRaw)
    ? (kindRaw as NewsEngineSourceKind)
    : 'external'
  const tierRaw = asString(r.tier, 'T2')
  const tier: NewsEngineSourceTier = tierRaw === 'T1' || tierRaw === 'T1_5' ? tierRaw : 'T2'
  const modeRaw = asString(r.participationMode, 'editorial')
  const participationMode: NewsEngineParticipationMode =
    modeRaw === 'hot_signal' || modeRaw === 'isolated' ? modeRaw : 'editorial'
  return {
    id,
    name,
    url: asString(r.url),
    kind,
    tier,
    participationMode,
    enabled: asBoolean(r.enabled, true),
    status: asString(r.status, 'active'),
    lastFetchAt: asString(r.lastFetchAt) || null,
    lastFetchStatus: asString(r.lastFetchStatus) || null,
    lastFetchCount: asNumber(r.lastFetchCount),
    lastError: asString(r.lastError) || null,
    itemCount: asNumber(r.itemCount),
  }
}

function normalizeItem(raw: unknown): NewsEngineItem | null {
  const r = asRecord(raw)
  const id = asString(r.id)
  const title = asString(r.title)
  const url = asString(r.url)
  if (!id || !title) return null
  const kindRaw = asString(r.sourceKind, 'external')
  const sourceKind: NewsEngineSourceKind = NEWS_ENGINE_SOURCE_TYPES.some((t) => t.id === kindRaw)
    ? (kindRaw as NewsEngineSourceKind)
    : 'external'
  const tierRaw = asString(r.sourceTier, 'T2')
  const sourceTier: NewsEngineSourceTier = tierRaw === 'T1' || tierRaw === 'T1_5' ? tierRaw : 'T2'
  const modeRaw = asString(r.participationMode, 'editorial')
  const participationMode: NewsEngineParticipationMode =
    modeRaw === 'hot_signal' || modeRaw === 'isolated' ? modeRaw : 'editorial'
  return {
    id,
    sourceId: asString(r.sourceId),
    sourceName: asString(r.sourceName, '未知信源'),
    sourceKind,
    sourceTier,
    participationMode,
    title,
    summary: asString(r.summary),
    url,
    author: asString(r.author) || null,
    publishedAt: asString(r.publishedAt) || null,
    fetchedAt: asString(r.fetchedAt),
    score: asNumber(r.score),
    selected: asBoolean(r.selected),
    scoreReason: asString(r.scoreReason),
    keywords: Array.isArray(r.keywords)
      ? r.keywords.filter((k): k is string => typeof k === 'string').slice(0, 6)
      : [],
    clusterId: asString(r.clusterId),
  }
}

function normalizeCluster(raw: unknown): NewsEngineCluster | null {
  const r = asRecord(raw)
  const id = asString(r.id)
  const title = asString(r.title)
  if (!id || !title) return null
  const tierRaw = asString(r.representativeTier, 'T2')
  const representativeTier: NewsEngineSourceTier =
    tierRaw === 'T1' || tierRaw === 'T1_5' ? tierRaw : 'T2'
  const heatRaw = asString(r.heatLabel, '平稳')
  const heatLabel: NewsEngineCluster['heatLabel'] =
    heatRaw === '爆发' || heatRaw === '升温' || heatRaw === '新晋' ? heatRaw : '平稳'
  return {
    id,
    title,
    summary: asString(r.summary),
    representativeUrl: asString(r.representativeUrl),
    representativeSource: asString(r.representativeSource),
    representativeTier,
    sourceCount: asNumber(r.sourceCount),
    itemCount: asNumber(r.itemCount),
    hotness: asNumber(r.hotness),
    heatLabel,
    growthRate: Math.max(-100, Math.min(300, Math.round(asNumber(r.growthRate)))),
    isNew: asBoolean(r.isNew),
    confidence: Math.max(0, Math.min(100, Math.round(asNumber(r.confidence, 85)))),
    locked: asBoolean(r.locked),
    keywords: Array.isArray(r.keywords)
      ? r.keywords.filter((k): k is string => typeof k === 'string').slice(0, 6)
      : [],
    firstSeenAt: asString(r.firstSeenAt) || null,
    latestAt: asString(r.latestAt) || null,
    sources: Array.isArray(r.sources)
      ? r.sources.filter((s): s is string => typeof s === 'string')
      : [],
    items: Array.isArray(r.items)
      ? r.items.map(normalizeItem).filter((item): item is NewsEngineItem => Boolean(item))
      : [],
  }
}

export function normalizeNewsEngineOverview(raw: unknown): NewsEngineOverview | null {
  const r = asRecord(raw)
  const statsRaw = asRecord(r.stats)
  const sources = Array.isArray(r.sources)
    ? r.sources.map(normalizeSource).filter((item): item is NewsEngineSource => Boolean(item))
    : []
  const clusters = Array.isArray(r.clusters)
    ? r.clusters.map(normalizeCluster).filter((item): item is NewsEngineCluster => Boolean(item))
    : []
  const latest = Array.isArray(r.latest)
    ? r.latest.map(normalizeItem).filter((item): item is NewsEngineItem => Boolean(item))
    : []
  if (sources.length === 0 && clusters.length === 0 && latest.length === 0 && !r.stats) return null
  const lastFetchedAt =
    asString(statsRaw.lastFetchedAt) ||
    sources
      .map((s) => s.lastFetchAt)
      .filter((v): v is string => Boolean(v))
      .sort()
      .at(-1) ||
    null
  return {
    generatedAt: asString(r.generatedAt, new Date().toISOString()),
    stats: {
      sources: asNumber(statsRaw.sources, sources.length),
      enabledSources: asNumber(statsRaw.enabledSources, sources.filter((s) => s.enabled).length),
      items: asNumber(statsRaw.items, latest.length),
      editorialItems: asNumber(statsRaw.editorialItems),
      selectedItems: asNumber(
        statsRaw.selectedItems,
        latest.filter((item) => item.selected).length,
      ),
      clusters: asNumber(statsRaw.clusters, clusters.length),
      lastFetchedAt,
    },
    clusters,
    latest,
    sources,
    sourceTypes: NEWS_ENGINE_SOURCE_TYPES,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
