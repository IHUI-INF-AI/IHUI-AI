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

function entityTokensOf(title: string): Set<string> {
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

function finalizeCluster(items: NewsEngineItem[], nowMs: number): NewsEngineCluster | null {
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
  for (const item of bestBySource.values()) {
    const age = ageHoursOf(item, nowMs)
    if (age > 48) continue
    recentWeight += TIER_HOT_WEIGHT[item.sourceTier] * 0.5 ** (age / 24)
  }
  const sourceCount = bestBySource.size
  const diversity = 1 + 0.18 * Math.max(0, sourceCount - 1)
  const rawHotness = recentWeight * diversity * 20 + Math.log2(items.length + 1) * 3
  const hotness = Math.max(0, Math.min(100, Math.round(rawHotness)))

  const timestamps = sorted
    .map((item) => safeTimestamp(item.publishedAt) || safeTimestamp(item.fetchedAt))
    .filter((ts) => ts > 0)
  const firstMs = timestamps.length > 0 ? Math.min(...timestamps) : 0
  const latestMs = timestamps.length > 0 ? Math.max(...timestamps) : 0
  const latestAge = latestMs > 0 ? (nowMs - latestMs) / 3_600_000 : 999
  const heatLabel: NewsEngineCluster['heatLabel'] =
    hotness >= 60 ? '爆发' : hotness >= 30 ? '升温' : latestAge <= 24 ? '新晋' : '平稳'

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

export interface BuildNewsEngineClustersOptions {
  now?: number
  threshold?: number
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

  interface WorkingCluster {
    items: NewsEngineItem[]
    tokens: Set<string>
  }

  const byUrl = new Map<string, WorkingCluster>()
  const clusters: WorkingCluster[] = []

  const ordered = [...valid].sort((a, b) => {
    const at = safeTimestamp(a.publishedAt) || safeTimestamp(a.fetchedAt)
    const bt = safeTimestamp(b.publishedAt) || safeTimestamp(b.fetchedAt)
    return bt - at
  })

  for (const item of ordered) {
    const urlKey = canonicalNewsEngineUrl(item.url)
    if (urlKey) {
      const existing = byUrl.get(urlKey)
      if (existing) {
        existing.items.push(item)
        continue
      }
    }

    const titleTokens = tokenizeNewsText(item.title)
    const entities = entityTokensOf(item.title)
    let matched: WorkingCluster | null = null
    let bestScore = 0
    for (const cluster of clusters) {
      const rep = cluster.items[0]
      if (!rep) continue
      const repTokens = tokenizeNewsText(rep.title)
      const similarity = weightedJaccard(titleTokens, repTokens)
      const repEntities = entityTokensOf(rep.title)
      let sharedEntities = 0
      for (const entity of entities) {
        if (repEntities.has(entity)) sharedEntities += 1
      }
      const qualifies = similarity >= threshold || (sharedEntities >= 2 && similarity >= 0.14)
      if (!qualifies) continue
      const score = similarity + (sharedEntities >= 2 ? 0.05 : 0)
      if (score > bestScore) {
        bestScore = score
        matched = cluster
      }
    }
    if (matched) {
      matched.items.push(item)
      for (const token of titleTokens) matched.tokens.add(token)
      continue
    }
    const created: WorkingCluster = { items: [item], tokens: new Set(titleTokens) }
    clusters.push(created)
    if (urlKey) byUrl.set(urlKey, created)
  }

  const finalized: NewsEngineCluster[] = []
  for (const cluster of clusters) {
    const result = finalizeCluster(cluster.items, nowMs)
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
