// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { asString as text } from '../utils/trim-string'
import { finiteNumberOrZero } from '../utils/number-guard'
import { pickExternalNewsUrl } from './content'
import { isNewsFirstPartySource } from './channels'

/**
 * 资讯情报台共享模型（Web / RN 唯一消费口径）。
 *
 * 覆盖：今日统计、热点事件榜、AI 日报/周报/月报、事件脉络与 Agent 简报。
 * 后端 `/api/news/intelligence` 等接口实回什么形状、前端怎么容错归一，全部只在这里写一次。
 */

/** 资讯报告类型词表(日报 / 周报 / 月报):Web、RN、API 统一从这里取值 */
export const NEWS_REPORT_KINDS = ['daily', 'weekly', 'monthly'] as const
export type NewsReportKind = (typeof NEWS_REPORT_KINDS)[number]

/** 资讯情报台视图词表(资讯流 / 热点 / 日报 / 收藏):Web 与 RN 深链归一统一从这里取值 */
export const NEWS_DESK_VIEWS = ['feed', 'hot', 'daily', 'favorites'] as const
export type NewsDeskView = (typeof NEWS_DESK_VIEWS)[number]

export const NEWS_REPORT_KIND_LABELS: Record<NewsReportKind, string> = {
  daily: 'AI 日报',
  weekly: 'AI 周报',
  monthly: 'AI 月报',
}

type NewsHotTrend = 'up' | 'down' | 'flat' | 'new'

export interface NewsHotParticipant {
  sourceId: string
  name: string
  kind: string | null
  iconUrl: string | null
}

interface NewsHotWhyHot {
  participants48h: number | null
  newParticipants6h: number | null
  recentReports24h: number | null
  observationComplete: boolean
  rank: number | null
}

export interface NewsHotTopic {
  id: string
  storyPublicId: string
  externalItemId: string | null
  rank: number
  title: string
  summary: string | null
  sourceName: string | null
  originalUrl: string | null
  sourceCount: number
  signalCount: number
  participantCount: number
  sourceNames: string[]
  latestAt: string | null
  articleId: string | null
  articleSummary: string | null
  /** 以下为热点 2.0 增强字段（老快照/老数据缺省时全部容错为 null/空）。 */
  heat?: number | null
  trend?: NewsHotTrend | null
  trendPct?: number | null
  badges?: string[]
  participants?: NewsHotParticipant[]
  /** 近 24 小时逐小时热度（缺观测为空值），用于卡片迷你曲线。 */
  spark?: Array<number | null>
  latestTitle?: string | null
  coverUrl?: string | null
  whyHot?: NewsHotWhyHot | null
  /** 站内资讯库交叉统计：同一事件已入库的文章数 / 独立信源数 / 最高 AI 评分。 */
  coverageCount?: number
  coverageSources?: number
  maxAiScore?: number | null
  computedAt?: string | null
  windowHours?: number | null
}

export interface NewsHotMeta {
  computedAt: string | null
  windowHours: number
  algorithm: string
}

interface NewsStoryHeatPoint {
  hour: string
  heat: number
  participants: number
}

interface NewsStoryTimelineItem {
  id: string
  title: string
  summary: string
  sourceName: string
  firstParty: boolean
  publishedAt: string | null
  selected: boolean
}

interface NewsStoryDevelopment {
  factId: string
  title: string
  firstReportAt: string | null
  reportCount: number
  representative: NewsStoryTimelineItem | null
}

interface NewsStoryTopic {
  slug: string
  name: string
}

export type NewsStoryStatus = 'active' | 'watching' | 'settled' | 'unknown'

export const NEWS_STORY_STATUS_LABELS: Record<NewsStoryStatus, string> = {
  active: '发酵中',
  watching: '观察中',
  settled: '已平息',
  unknown: '持续追踪',
}

export interface NewsStoryArchiveEntry {
  publicId: string
  title: string
  summary: string
  status: NewsStoryStatus
  sourceCount: number
  reportCount: number
  firstReportAt: string | null
  latestAt: string | null
  topics: NewsStoryTopic[]
  /** 与站内资讯库交叉统计：同一事件已入库文章数 / 独立信源数 / 最高 AI 评分。 */
  coverageCount: number
  coverageSources: number
  maxAiScore: number | null
}

interface NewsStoryArchiveTopicStat {
  slug: string
  name: string
  count: number
}

interface NewsStoryArchiveStatusCounts {
  active: number
  watching: number
  settled: number
}

interface NewsStoryArchiveMeta {
  source: string
  syncedAt: string | null
  archivedTotal: number
}

export interface NewsStoryArchiveResponse {
  entries: NewsStoryArchiveEntry[]
  page: number
  pageCount: number
  pageSize: number
  total: number
  latestAt: string | null
  statusCounts: NewsStoryArchiveStatusCounts
  topTopics: NewsStoryArchiveTopicStat[]
  meta: NewsStoryArchiveMeta
}

export const EMPTY_NEWS_STORY_ARCHIVE: NewsStoryArchiveResponse = {
  entries: [],
  page: 1,
  pageCount: 1,
  pageSize: 30,
  total: 0,
  latestAt: null,
  statusCounts: { active: 0, watching: 0, settled: 0 },
  topTopics: [],
  meta: { source: 'empty', syncedAt: null, archivedTotal: 0 },
}

export function normalizeNewsStoryStatus(value: unknown): NewsStoryStatus {
  const raw = text(value).toLowerCase()
  if (raw === 'active' || raw === 'watching' || raw === 'settled') return raw
  return 'unknown'
}

export function newsStoryStatusLabel(status: unknown): string {
  return NEWS_STORY_STATUS_LABELS[normalizeNewsStoryStatus(status)]
}

interface NewsStoryMention {
  href: string
  names: string[]
}

export interface NewsDeskStats {
  totalArticles: number
  totalSources: number
  hotTopics: number
  latestReportPeriod: string | null
  maxAiScore: number | null
  selectedCount: number
}

interface NewsReportBrief {
  kind: NewsReportKind
  period: string
  title: string | null
  summary: string | null
  generatedAt: string | null
}

export interface NewsIntelligencePayload {
  stats: NewsDeskStats
  hotTopics: NewsHotTopic[]
  hotMeta?: NewsHotMeta
  reports: Record<NewsReportKind, NewsReportBrief | null>
  updatedAt: string
  source: string
}

export interface NewsReportItem {
  id: string
  title: string
  summary: string
  sourceName: string
  aihotUrl: string
  originalUrl: string
  publishedAt: string | null
}

interface NewsReportSection {
  label: string
  items: NewsReportItem[]
}

interface NewsReportFlash {
  title: string
  summary: string
  sourceName: string
  originalUrl: string
  aihotUrl: string
}

interface NewsReportStats {
  /** 本期收录的独立报道条数(各栏目 + 亮点按 id/标题去重) */
  articleCount: number
  /** 覆盖的独立信源数 */
  sourceCount: number
  /** 按正文体量估算的阅读时长(分钟,至少 1) */
  readMinutes: number
  /** 一手来源（官方域名/官方口径）条目数 */
  firstPartyCount: number
}

export interface NormalizedNewsReport {
  kind: NewsReportKind
  period: string
  generatedAt: string | null
  /** 收录时间窗起止(AIHOT payload windowStart/windowEnd;旧数据缺省为空) */
  windowStart?: string | null
  windowEnd?: string | null
  /** 收录报道/来源/阅读时长统计(由正文与栏目实时计算,不依赖上游字段) */
  stats?: NewsReportStats
  leadTitle: string
  leadParagraph: string
  headline: string
  overview: string
  highlights: NewsReportItem[]
  sections: NewsReportSection[]
  flashes: NewsReportFlash[]
}

export interface NewsReportArchiveEntry {
  reportKey: string
  period: string
  title: string | null
  generatedAt: string | null
}

export interface NewsReportResponse {
  kind: NewsReportKind
  report:
    | (Omit<NormalizedNewsReport, 'period'> & {
        period: string
        reportKey: string
        summary: string | null
        fetchedAt: string | null
        raw: Record<string, unknown>
      })
    | null
  archive: NewsReportArchiveEntry[]
}

interface NewsReportArchiveGroup {
  /** 日报为 YYYY-MM（无法解析归入「其他」）；周报/月报为 all */
  key: string
  entries: NewsReportArchiveEntry[]
}

/** 报告归档分组：日报按自然月归并，周报/月报保持单组平铺（Web 与 RN 共用）。 */
export function groupNewsReportArchive(
  kind: NewsReportKind,
  archive: readonly NewsReportArchiveEntry[],
): NewsReportArchiveGroup[] {
  if (kind !== 'daily') {
    return archive.length > 0 ? [{ key: 'all', entries: [...archive] }] : []
  }
  const groups = new Map<string, NewsReportArchiveEntry[]>()
  for (const entry of archive) {
    const month = /^\d{4}-\d{2}/.test(entry.period) ? entry.period.slice(0, 7) : '其他'
    const list = groups.get(month)
    if (list) list.push(entry)
    else groups.set(month, [entry])
  }
  return Array.from(groups.entries()).map(([key, entries]) => ({ key, entries }))
}

interface NewsStoryCoverageItem {
  id: string
  title: string
  sourceName: string | null
  sourceUrl: string | null
  aiScore: number | null
  publishedAt: string | null
}

export interface NewsStoryContext {
  publicId: string
  hot: {
    rank: number
    sourceCount: number
    signalCount: number
    participantCount: number
    sourceNames: string[]
    latestAt: string | null
  } | null
  coverage: NewsStoryCoverageItem[]
}

interface NewsStoryReportItem {
  id: string
  title: string
  summary: string
  sourceName: string
  publishedAt: string | null
  originalUrl: string
  aihotUrl: string
  articleId: string | null
}

export interface NewsStoryDetail {
  publicId: string
  title: string
  status: string | null
  digest: string
  latest: string
  sourceCount: number
  reportCount: number
  firstReportAt: string | null
  latestAt: string | null
  sourceNames: string[]
  reports: NewsStoryReportItem[]
  topic: NewsHotTopic | null
  coverage: NewsStoryCoverageItem[]
  related: NewsHotTopic[]
  /** 事件 2.0：逐小时热度曲线、核心进展、一手信源与主题实体。 */
  heatSeries?: NewsStoryHeatPoint[]
  whyHot?: NewsHotWhyHot | null
  developments?: NewsStoryDevelopment[]
  officialReports?: NewsStoryTimelineItem[]
  timeline?: NewsStoryTimelineItem[]
  topics?: NewsStoryTopic[]
  mentions?: NewsStoryMention[]
  summary?: string
  excerpt?: string
  digestUpdatedAt?: string | null
}

/**
 * 统一热度算法（Web 热点榜、事件页、移动端共用）。
 * 多源覆盖权重最高、信号次之、参与人数再次，另给榜单头部少量加权，方便横向对比。
 */
export function newsHotTopicHeat(
  topic: Pick<NewsHotTopic, 'rank' | 'sourceCount' | 'signalCount' | 'participantCount'>,
): number {
  const base =
    Math.max(0, topic.sourceCount) * 520 +
    Math.max(0, topic.signalCount) * 260 +
    Math.max(0, topic.participantCount) * 180
  const rankBoost = Math.max(0, 12 - Math.max(1, topic.rank)) * 120
  return Math.round(base + rankBoost)
}

export function newsHotTopicHeatTier(heat: number): '爆' | '热' | '升' | '新' {
  if (heat >= 20000) return '爆'
  if (heat >= 10000) return '热'
  if (heat >= 4000) return '升'
  return '新'
}

export function formatNewsHeat(heat: number, locale = 'zh-CN'): string {
  if (!Number.isFinite(heat) || heat <= 0) return '0'
  if (locale.startsWith('zh')) {
    if (heat >= 10000) return `${(heat / 10000).toFixed(1)} 万`
    return (Math.round(heat * 10) / 10).toLocaleString('zh-CN')
  }
  try {
    return new Intl.NumberFormat(locale, {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(Math.round(heat * 10) / 10)
  } catch {
    return String(Math.round(heat))
  }
}

/** 展示用热度：优先使用热点 2.0 热力值，缺失时回落到旧版站内估算公式。 */
export function newsHotTopicDisplayHeat(
  topic: Pick<NewsHotTopic, 'rank' | 'sourceCount' | 'signalCount' | 'participantCount' | 'heat'>,
): number {
  const heat = Number(topic.heat)
  if (Number.isFinite(heat) && heat > 0) return heat
  return newsHotTopicHeat(topic)
}

interface NewsHotTrendView {
  label: string
  tone: 'up' | 'down' | 'flat' | 'new'
  pctText: string | null
}

/** 把 trend / badges / trendPct 归成唯一展示口径（Web 热点榜、事件页、RN 共用）。 */
export function newsHotTopicTrendView(topic: NewsHotTopic): NewsHotTrendView | null {
  const badges = topic.badges ?? []
  const pct =
    typeof topic.trendPct === 'number' && Number.isFinite(topic.trendPct) ? topic.trendPct : null
  const pctText =
    pct === null ? null : `${pct > 0 ? '+' : ''}${pct.toFixed(1).replace(/\.0$/, '')}%`
  if (badges.includes('surge')) return { label: '快速升温', tone: 'up', pctText }
  if (badges.includes('new') || topic.trend === 'new')
    return { label: '新事件', tone: 'new', pctText }
  if (badges.includes('rising') || topic.trend === 'up') {
    return { label: '升温', tone: 'up', pctText }
  }
  if (topic.trend === 'down') return { label: '回落', tone: 'down', pctText }
  if (topic.trend === 'flat') return { label: '持平', tone: 'flat', pctText }
  return null
}

interface NewsStoryHeatStats {
  current: number | null
  peak: number | null
  low: number | null
  change6h: number | null
  change6hPct: number | null
  pointCount: number
}

/** 事件热度曲线摘要：当前/峰值/低谷/近 6 小时变化（逐小时点）。 */
export function newsStoryHeatStats(points: readonly NewsStoryHeatPoint[]): NewsStoryHeatStats {
  const rows = points.filter((p) => Number.isFinite(p.heat) && Number.isFinite(Date.parse(p.hour)))
  if (rows.length === 0) {
    return {
      current: null,
      peak: null,
      low: null,
      change6h: null,
      change6hPct: null,
      pointCount: 0,
    }
  }
  const heats = rows.map((p) => p.heat)
  const current = heats[heats.length - 1] ?? null
  const baseline = heats.length > 6 ? heats[heats.length - 7] : heats[0]
  const change6h =
    current !== null && baseline !== undefined ? Math.round((current - baseline) * 10) / 10 : null
  const change6hPct =
    baseline && change6h !== null ? Math.round((change6h / baseline) * 1000) / 10 : null
  return {
    current,
    peak: Math.max(...heats),
    low: Math.min(...heats),
    change6h,
    change6hPct,
    pointCount: rows.length,
  }
}

/** 热点卡片 spark 数组（近 24 小时逐小时）的近 6 小时涨跌百分比。 */
export function newsHeatSparkChangePct(
  spark: readonly (number | null)[] | undefined,
): number | null {
  if (!spark || spark.length < 2) return null
  const values = spark.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  if (values.length < 2) return null
  const current = values[values.length - 1] ?? null
  const baseline = values.length > 6 ? values[values.length - 7] : values[0]
  if (current === null || baseline === undefined || !baseline) return null
  return Math.round(((current - baseline) / baseline) * 1000) / 10
}

function storyReportOf(raw: unknown): NewsStoryReportItem | null {
  const row = asRecord(raw)
  if (!row) return null
  const id = text(row.id)
  const title = text(row.title)
  if (!id || !title) return null
  const source = asRecord(row.source)
  const attribution = asRecord(row.attribution)
  const links = asRecord(row.links)
  const summary = text(row.summary) || text(row.text) || text(row.description) || text(row.quote)
  return {
    id,
    title,
    summary,
    sourceName: publicSourceName(source?.name, attribution?.name),
    publishedAt: text(row.publishedAt) || text(row.createdAt) || null,
    originalUrl: pickExternalNewsUrl(text(links?.original), text(row.originalUrl), text(row.url)),
    aihotUrl: text(links?.aihot) || text(attribution?.url),
    articleId: text(row.articleId) || null,
  }
}

function nullableNum(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function timelineItemOf(raw: unknown): NewsStoryTimelineItem | null {
  const row = asRecord(raw)
  if (!row) return null
  const id = text(row.id)
  const title = text(row.title)
  if (!id || !title) return null
  const source = asRecord(row.source)
  return {
    id,
    title,
    summary: text(row.summary) || text(row.text) || '',
    sourceName: text(source?.name) || '公开信源',
    firstParty: Boolean(source?.firstParty),
    publishedAt: text(row.publishedAt) || null,
    selected: Boolean(row.selected),
  }
}

function whyHotOf(raw: unknown): NewsHotWhyHot | null {
  const row = asRecord(raw)
  if (!row) return null
  const participants48h = nullableNum(row.participants48h)
  const newParticipants6h = nullableNum(row.newParticipants6h)
  const recentReports24h = nullableNum(row.recentReports24h)
  const rank = nullableNum(row.rank)
  if (
    participants48h === null &&
    newParticipants6h === null &&
    recentReports24h === null &&
    rank === null
  ) {
    return null
  }
  return {
    participants48h,
    newParticipants6h,
    recentReports24h,
    observationComplete: Boolean(row.observationComplete),
    rank,
  }
}

export function normalizeNewsStoryDetail(raw: unknown): NewsStoryDetail | null {
  const row = asRecord(raw)
  if (!row || !text(row.publicId)) return null
  const reports = Array.isArray(row.reports)
    ? row.reports.map(storyReportOf).filter((x): x is NewsStoryReportItem => Boolean(x))
    : []
  const coverage = Array.isArray(row.coverage)
    ? row.coverage
        .map((entry) => {
          const e = asRecord(entry)
          if (!e || !text(e.id) || !text(e.title)) return null
          const s = e.aiScore
          return {
            id: text(e.id),
            title: text(e.title),
            sourceName: text(e.sourceName) || null,
            sourceUrl: pickExternalNewsUrl(text(e.sourceUrl)) || null,
            aiScore:
              s === null || s === undefined || !Number.isFinite(Number(s)) ? null : Number(s),
            publishedAt: text(e.publishedAt) || null,
          } satisfies NewsStoryCoverageItem
        })
        .filter((x): x is NewsStoryCoverageItem => Boolean(x))
    : []
  const timeline = Array.isArray(row.timeline)
    ? row.timeline.map(timelineItemOf).filter((x): x is NewsStoryTimelineItem => Boolean(x))
    : []
  const officialReports = Array.isArray(row.officialReports)
    ? row.officialReports.map(timelineItemOf).filter((x): x is NewsStoryTimelineItem => Boolean(x))
    : []
  const developments: NewsStoryDevelopment[] = []
  if (Array.isArray(row.developments)) {
    for (const rawDev of row.developments) {
      const d = asRecord(rawDev)
      if (!d) continue
      const title = text(d.title)
      if (!title) continue
      developments.push({
        factId: text(d.factId) || title,
        title,
        firstReportAt: text(d.firstReportAt) || null,
        reportCount: finiteNumberOrZero(d.reportCount),
        representative: timelineItemOf(d.representative),
      })
    }
  }
  const heatRows = Array.isArray(row.heatSeries)
    ? row.heatSeries
    : Array.isArray(row.heat)
      ? row.heat
      : []
  const heatSeries: NewsStoryHeatPoint[] = []
  for (const rawPoint of heatRows) {
    const p = asRecord(rawPoint)
    if (!p) continue
    const hour = text(p.hour)
    const heat = nullableNum(p.heat)
    if (!hour || heat === null) continue
    heatSeries.push({ hour, heat, participants: finiteNumberOrZero(p.participants) })
  }
  const topics: NewsStoryTopic[] = Array.isArray(row.topics)
    ? row.topics
        .map((rawTopic) => {
          const t = asRecord(rawTopic)
          if (!t) return null
          const slug = text(t.slug)
          const name = text(t.name)
          return slug && name ? { slug, name } : null
        })
        .filter((x): x is NewsStoryTopic => Boolean(x))
    : []
  const mentions: NewsStoryMention[] = Array.isArray(row.mentions)
    ? row.mentions
        .map((rawMention) => {
          const m = asRecord(rawMention)
          if (!m) return null
          const names = strList(m.names)
          if (names.length === 0) return null
          return { href: text(m.href), names } satisfies NewsStoryMention
        })
        .filter((x): x is NewsStoryMention => Boolean(x))
    : []
  const topicList = normalizeNewsHotTopics(row.related)
  const topicRow = asRecord(row.topic)
  const normalizedReports =
    reports.length > 0
      ? reports
      : timeline.map((item) => ({
          id: item.id,
          title: item.title,
          summary: item.summary,
          sourceName: item.sourceName,
          publishedAt: item.publishedAt,
          originalUrl: '',
          aihotUrl: '',
          articleId: null,
        }))
  return {
    publicId: text(row.publicId),
    title: text(row.title) || '热点事件',
    status: text(row.status) || null,
    digest: text(row.digest),
    latest: text(row.latest),
    sourceCount: finiteNumberOrZero(row.sourceCount),
    reportCount: Math.max(finiteNumberOrZero(row.reportCount), normalizedReports.length),
    firstReportAt: text(row.firstReportAt) || null,
    latestAt: text(row.latestAt) || null,
    sourceNames: strList(row.sourceNames),
    reports: normalizedReports,
    topic: topicRow ? (normalizeNewsHotTopics([topicRow])[0] ?? null) : null,
    coverage,
    related: topicList,
    heatSeries,
    whyHot: whyHotOf(row.whyHot),
    developments,
    officialReports,
    timeline,
    topics,
    mentions,
    summary: text(row.summary),
    excerpt: text(row.excerpt),
    digestUpdatedAt: text(row.digestUpdatedAt) || null,
  }
}

/** 事件双时间线排序方向：最新在前（默认）或最早在前。 */
export type NewsChronologyOrder = 'newest' | 'oldest'

export const NEWS_CHRONOLOGY_OPTIONS = [
  { value: 'newest', label: '最新在前' },
  { value: 'oldest', label: '最早在前' },
] as const satisfies ReadonlyArray<{ value: NewsChronologyOrder; label: string }>

function chronologyTimestamp(value: string | null | undefined): number | null {
  if (!value) return null
  const parsed = Date.parse(value)
  return Number.isFinite(parsed) ? parsed : null
}

function compareChronologyValue(
  a: string | null | undefined,
  b: string | null | undefined,
  order: NewsChronologyOrder,
): number {
  const ta = chronologyTimestamp(a)
  const tb = chronologyTimestamp(b)
  // 缺时间/非法时间的条目无论正序倒序都沉底，避免空值跑到时间线最前面。
  if (ta === null && tb === null) return 0
  if (ta === null) return 1
  if (tb === null) return -1
  return order === 'oldest' ? ta - tb : tb - ta
}

/** 按发布时间稳定排序报道/时间线条目，不修改入参；同时间保持原顺序。 */
export function orderNewsStoryTimeline<T extends { publishedAt: string | null }>(
  items: readonly T[],
  order: NewsChronologyOrder = 'newest',
): T[] {
  return [...items].sort((a, b) => compareChronologyValue(a.publishedAt, b.publishedAt, order))
}

/** 按首次报道时间稳定排序核心进展节点，与报道时间线共用同一排序口径。 */
export function orderNewsStoryDevelopments<T extends { firstReportAt: string | null }>(
  items: readonly T[],
  order: NewsChronologyOrder = 'newest',
): T[] {
  return [...items].sort((a, b) => compareChronologyValue(a.firstReportAt, b.firstReportAt, order))
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function strList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    : []
}

function normalizeNewsHotTopics(raw: unknown): NewsHotTopic[] {
  if (!Array.isArray(raw)) return []
  const out: NewsHotTopic[] = []
  for (const value of raw) {
    const row = asRecord(value)
    if (!row) continue
    const title = text(row.title)
    if (!title) continue
    const storyPublicId = text(row.storyPublicId) || `rank:${finiteNumberOrZero(row.rank)}`
    const rawTrend = text(row.trend)
    const trend: NewsHotTrend | null =
      rawTrend === 'up' || rawTrend === 'down' || rawTrend === 'flat' || rawTrend === 'new'
        ? rawTrend
        : null
    const participants: NewsHotParticipant[] = Array.isArray(row.participants)
      ? row.participants
          .map((rawParticipant) => {
            const p = asRecord(rawParticipant)
            if (!p) return null
            const name = text(p.name)
            if (!name) return null
            return {
              sourceId: text(p.sourceId),
              name,
              kind: text(p.kind) || null,
              iconUrl: text(p.iconUrl) || null,
            } satisfies NewsHotParticipant
          })
          .filter((p): p is NewsHotParticipant => Boolean(p))
      : []
    const spark = Array.isArray(row.spark) ? row.spark.map((v) => nullableNum(v)) : []
    const badgeList = strList(row.badges).filter(
      (b) => b === 'surge' || b === 'new' || b === 'rising',
    )
    out.push({
      id: row.id === null || row.id === undefined ? '' : String(row.id),
      storyPublicId,
      externalItemId: text(row.externalItemId) || null,
      rank: finiteNumberOrZero(row.rank),
      title,
      summary: text(row.summary) || null,
      sourceName: text(row.sourceName) || null,
      originalUrl: text(row.originalUrl) || null,
      sourceCount: finiteNumberOrZero(row.sourceCount),
      signalCount: finiteNumberOrZero(row.signalCount),
      participantCount: finiteNumberOrZero(row.participantCount),
      sourceNames: strList(row.sourceNames),
      latestAt: text(row.latestAt) || null,
      articleId: text(row.articleId) || null,
      articleSummary: text(row.articleSummary) || null,
      heat: nullableNum(row.heat),
      trend,
      trendPct: nullableNum(row.trendPct),
      badges: badgeList,
      participants,
      spark,
      latestTitle: text(row.latestTitle) || text(row.latest) || null,
      coverUrl: text(row.coverUrl) || null,
      whyHot: whyHotOf(row.whyHot),
      coverageCount: finiteNumberOrZero(row.coverageCount),
      coverageSources: finiteNumberOrZero(row.coverageSources),
      maxAiScore: nullableNum(row.maxAiScore),
      computedAt: text(row.computedAt) || null,
      windowHours: nullableNum(row.windowHours),
    })
  }
  return out.sort((a, b) => a.rank - b.rank)
}

export function normalizeNewsIntelligence(raw: unknown): NewsIntelligencePayload {
  const row = asRecord(raw) ?? {}
  const statsRow = asRecord(row.stats) ?? {}
  const reportsRow = asRecord(row.reports) ?? {}
  const briefOf = (kind: NewsReportKind): NewsReportBrief | null => {
    const v = asRecord(reportsRow[kind])
    if (!v || !text(v.period)) return null
    return {
      kind,
      period: text(v.period),
      title: text(v.title) || null,
      summary: text(v.summary) || null,
      generatedAt: text(v.generatedAt) || null,
    }
  }
  const rawScore = statsRow.maxAiScore
  const maxAiScore =
    rawScore === null || rawScore === undefined || !Number.isFinite(Number(rawScore))
      ? null
      : Number(rawScore)
  const hotMetaRow = asRecord(row.hotMeta)
  const hotMeta = hotMetaRow
    ? {
        computedAt: text(hotMetaRow.computedAt) || null,
        windowHours: finiteNumberOrZero(hotMetaRow.windowHours) || 48,
        algorithm: text(hotMetaRow.algorithm) || 'heat-v1-48h-halflife24h',
      }
    : undefined
  return {
    stats: {
      totalArticles: finiteNumberOrZero(statsRow.totalArticles),
      totalSources: finiteNumberOrZero(statsRow.totalSources),
      hotTopics: finiteNumberOrZero(statsRow.hotTopics),
      latestReportPeriod: text(statsRow.latestReportPeriod) || null,
      maxAiScore,
      selectedCount: finiteNumberOrZero(statsRow.selectedCount),
    },
    hotTopics: normalizeNewsHotTopics(row.hotTopics),
    ...(hotMeta ? { hotMeta } : {}),
    reports: {
      daily: briefOf('daily'),
      weekly: briefOf('weekly'),
      monthly: briefOf('monthly'),
    },
    updatedAt: text(row.updatedAt) || new Date().toISOString(),
    source: text(row.source) || 'empty',
  }
}

function publicSourceName(primary: unknown, fallback?: unknown): string {
  for (const raw of [primary, fallback]) {
    const value = text(raw)
    if (value && !/^aihot$/i.test(value)) return value
  }
  return '公开信源'
}

function reportItemOf(raw: unknown): NewsReportItem | null {
  const row = asRecord(raw)
  if (!row) return null
  const title = text(row.title) || text(row.text)
  if (!title) return null
  const source = asRecord(row.source)
  const links = asRecord(row.links)
  const attribution = asRecord(row.attribution)
  const sourceName = publicSourceName(source?.name, attribution?.name)
  return {
    id: row.id === null || row.id === undefined ? '' : String(row.id),
    title,
    summary: text(row.summary) || text(row.text) || '',
    sourceName,
    aihotUrl: text(links?.aihot) || text(attribution?.url),
    originalUrl: pickExternalNewsUrl(text(links?.original)),
    publishedAt: text(row.publishedAt) || null,
  }
}

/** 把 API 原始 report payload 归一为跨端统一可渲染形状（日/周/月共用）。 */
export function normalizeNewsReportPayload(
  kind: NewsReportKind,
  payload: unknown,
  period: string,
): NormalizedNewsReport {
  const row = asRecord(payload) ?? {}
  const lead = asRecord(row.lead) ?? {}
  const highlights = Array.isArray(row.highlights)
    ? row.highlights.map(reportItemOf).filter((x): x is NewsReportItem => Boolean(x))
    : []
  const sections: NewsReportSection[] = []
  if (Array.isArray(row.sections)) {
    for (const rawSection of row.sections) {
      const s = asRecord(rawSection)
      if (!s) continue
      const label = text(s.label) || '资讯'
      const items = Array.isArray(s.items)
        ? s.items.map(reportItemOf).filter((x): x is NewsReportItem => Boolean(x))
        : []
      if (items.length > 0) sections.push({ label, items })
    }
  }
  const flashes: NewsReportFlash[] = []
  if (Array.isArray(row.flashes)) {
    for (const rawFlash of row.flashes) {
      const f = asRecord(rawFlash)
      if (!f) continue
      const title = text(f.title) || text(f.text)
      if (!title) continue
      const source = asRecord(f.source)
      const links = asRecord(f.links)
      flashes.push({
        title,
        summary: text(f.summary) || text(f.text) || '',
        sourceName: publicSourceName(source?.name),
        originalUrl: pickExternalNewsUrl(text(links?.original)),
        aihotUrl: text(links?.aihot),
      })
    }
  }
  const leadParagraph = text(lead.leadParagraph)
  const headline = text(row.headline)
  const overview = text(row.overview)
  const seenItems = new Set<string>()
  const sourceNames = new Set<string>()
  let firstPartyCount = 0
  let chars = leadParagraph.length + headline.length + overview.length
  for (const item of [...highlights, ...sections.flatMap((section) => section.items)]) {
    const key = item.id || `${item.sourceName}|${item.title}`
    if (seenItems.has(key)) continue
    seenItems.add(key)
    sourceNames.add(item.sourceName)
    if (isNewsFirstPartySource({ sourceName: item.sourceName, sourceUrl: item.originalUrl })) {
      firstPartyCount += 1
    }
    chars += item.title.length + item.summary.length
  }
  for (const flash of flashes) chars += flash.title.length + flash.summary.length
  return {
    kind,
    period,
    generatedAt: text(row.generatedAt) || null,
    windowStart: text(row.windowStart) || null,
    windowEnd: text(row.windowEnd) || null,
    stats: {
      articleCount: seenItems.size,
      sourceCount: sourceNames.size,
      readMinutes: Math.max(1, Math.ceil(chars / 350)),
      firstPartyCount,
    },
    leadTitle: text(lead.title),
    leadParagraph,
    headline,
    overview,
    highlights,
    sections,
    flashes,
  }
}

export function normalizeNewsReportResponse(raw: unknown): NewsReportResponse {
  const row = asRecord(raw) ?? {}
  const kind: NewsReportKind = row.kind === 'weekly' || row.kind === 'monthly' ? row.kind : 'daily'
  const reportRow = asRecord(row.report)
  let report: NewsReportResponse['report'] = null
  if (reportRow && text(reportRow.period)) {
    const normalized = normalizeNewsReportPayload(kind, reportRow.payload, text(reportRow.period))
    report = {
      ...normalized,
      reportKey: text(reportRow.reportKey) || `${kind}:${normalized.period}`,
      summary: text(reportRow.summary) || null,
      fetchedAt: text(reportRow.fetchedAt) || null,
      raw: asRecord(reportRow.payload) ?? {},
    }
  }
  const archive: NewsReportArchiveEntry[] = Array.isArray(row.archive)
    ? row.archive
        .map((entry) => {
          const e = asRecord(entry)
          if (!e || !text(e.period)) return null
          return {
            reportKey: text(e.reportKey) || `${kind}:${text(e.period)}`,
            period: text(e.period),
            title: text(e.title) || null,
            generatedAt: text(e.generatedAt) || null,
          } satisfies NewsReportArchiveEntry
        })
        .filter((e): e is NewsReportArchiveEntry => Boolean(e))
    : []
  return { kind, report, archive }
}

/** 把 `/api/news/stories` 原始响应归一为事件库跨端统一模型（老快照缺字段全部容错）。 */
export function normalizeNewsStoryArchiveResponse(raw: unknown): NewsStoryArchiveResponse {
  const row = asRecord(raw) ?? {}
  const entries: NewsStoryArchiveEntry[] = []
  if (Array.isArray(row.entries)) {
    for (const rawEntry of row.entries) {
      const e = asRecord(rawEntry)
      if (!e) continue
      const publicId = text(e.publicId)
      const title = text(e.title)
      if (!publicId || !title) continue
      const topics: NewsStoryTopic[] = Array.isArray(e.topics)
        ? e.topics
            .map((rawTopic) => {
              const t = asRecord(rawTopic)
              if (!t) return null
              const slug = text(t.slug)
              const name = text(t.name)
              return slug && name ? { slug, name } : null
            })
            .filter((x): x is NewsStoryTopic => Boolean(x))
        : []
      const rawScore = e.maxAiScore
      entries.push({
        publicId,
        title,
        summary: text(e.summary),
        status: normalizeNewsStoryStatus(e.status),
        sourceCount: finiteNumberOrZero(e.sourceCount),
        reportCount: finiteNumberOrZero(e.reportCount),
        firstReportAt: text(e.firstReportAt) || null,
        latestAt: text(e.latestAt) || null,
        topics,
        coverageCount: finiteNumberOrZero(e.coverageCount),
        coverageSources: finiteNumberOrZero(e.coverageSources),
        maxAiScore:
          rawScore === null || rawScore === undefined || !Number.isFinite(Number(rawScore))
            ? null
            : Number(rawScore),
      })
    }
  }
  const statusCountsRaw = asRecord(row.statusCounts)
  const statusCounts: NewsStoryArchiveStatusCounts = statusCountsRaw
    ? {
        active: finiteNumberOrZero(statusCountsRaw.active),
        watching: finiteNumberOrZero(statusCountsRaw.watching),
        settled: finiteNumberOrZero(statusCountsRaw.settled),
      }
    : entries.reduce<NewsStoryArchiveStatusCounts>(
        (acc, entry) => {
          if (entry.status === 'active') acc.active += 1
          else if (entry.status === 'watching') acc.watching += 1
          else if (entry.status === 'settled') acc.settled += 1
          return acc
        },
        { active: 0, watching: 0, settled: 0 },
      )
  let topTopics: NewsStoryArchiveTopicStat[] = []
  if (Array.isArray(row.topTopics)) {
    topTopics = row.topTopics
      .map((rawTopic) => {
        const t = asRecord(rawTopic)
        if (!t) return null
        const slug = text(t.slug)
        const name = text(t.name)
        if (!slug || !name) return null
        return {
          slug,
          name,
          count: finiteNumberOrZero(t.count),
        } satisfies NewsStoryArchiveTopicStat
      })
      .filter((x): x is NewsStoryArchiveTopicStat => Boolean(x))
  } else {
    const counts = new Map<string, NewsStoryArchiveTopicStat>()
    for (const entry of entries) {
      for (const topic of entry.topics) {
        const current = counts.get(topic.slug)
        if (current) current.count += 1
        else
          counts.set(topic.slug, {
            slug: topic.slug,
            name: topic.name,
            count: 1,
          })
      }
    }
    topTopics = Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 12)
  }
  const pageSize = Math.max(1, looseNumber(row.pageSize) || 30)
  const page = Math.max(1, looseNumber(row.page) || 1)
  const metaRow = asRecord(row.meta)
  return {
    entries,
    page,
    pageCount: Math.max(1, looseNumber(row.pageCount) || 1),
    pageSize,
    total: Math.max(0, looseNumber(row.total)),
    latestAt: text(row.latestAt) || entries[0]?.latestAt || null,
    statusCounts,
    topTopics,
    meta: {
      source: text(metaRow?.source) || (entries.length > 0 ? 'snapshot' : 'empty'),
      syncedAt: text(metaRow?.syncedAt) || null,
      archivedTotal: looseNumber(metaRow?.archivedTotal) || entries.length,
    },
  }
}

/** 接口把分页参数序列化成字符串时也能读出有限数值（只用于事件库分页字段）。 */
function looseNumber(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value)
    return Number.isFinite(n) ? n : 0
  }
  return 0
}

/**
 * 把已归一的日报/周报/月报转成可复制的 Markdown 全文。
 * Web 日报台与 RN 日报板共用这一份实现，避免两端各自拼装导致字段丢失或格式漂移。
 */
export function newsReportToMarkdown(report: NormalizedNewsReport): string {
  const lines: string[] = [`# ${NEWS_REPORT_KIND_LABELS[report.kind]} · ${report.period}`]
  if (report.leadTitle) lines.push('', `## ${report.leadTitle}`)
  if (report.leadParagraph) lines.push('', report.leadParagraph)
  if (report.headline && report.headline !== report.leadTitle) {
    lines.push('', `## ${report.headline}`)
  }
  if (report.overview && report.overview !== report.leadParagraph) {
    lines.push('', report.overview)
  }
  if (report.highlights.length > 0) {
    lines.push('', '## 本期看点')
    for (const item of report.highlights) {
      lines.push(`- ${item.title}${item.sourceName ? `（${item.sourceName}）` : ''}`)
    }
  }
  for (const section of report.sections) {
    lines.push('', `## ${section.label}`)
    for (const item of section.items) {
      lines.push(`- **${item.title}**${item.sourceName ? `（${item.sourceName}）` : ''}`)
      if (item.summary) lines.push(`  ${item.summary}`)
      const href = pickExternalNewsUrl(item.originalUrl, item.aihotUrl)
      if (href) lines.push(`  原文：${href}`)
    }
  }
  if (report.flashes.length > 0) {
    lines.push('', '## 快讯')
    for (const flash of report.flashes) {
      const suffix = [flash.summary, flash.sourceName ? `（${flash.sourceName}）` : '']
        .filter(Boolean)
        .join('')
      lines.push(`- **${flash.title}**${suffix ? `：${suffix}` : ''}`)
      const href = pickExternalNewsUrl(flash.originalUrl, flash.aihotUrl)
      if (href) lines.push(`  原文：${href}`)
    }
  }
  return lines.join('\n').trim()
}

export function normalizeNewsStoryContext(raw: unknown): NewsStoryContext | null {
  const row = asRecord(raw)
  if (!row || !text(row.publicId)) return null
  const hotRow = asRecord(row.hot)
  const coverage: NewsStoryCoverageItem[] = Array.isArray(row.coverage)
    ? row.coverage
        .map((entry) => {
          const e = asRecord(entry)
          if (!e || !text(e.id) || !text(e.title)) return null
          const rawScore = e.aiScore
          return {
            id: text(e.id),
            title: text(e.title),
            sourceName: text(e.sourceName) || null,
            sourceUrl: pickExternalNewsUrl(text(e.sourceUrl)) || null,
            aiScore:
              rawScore === null || rawScore === undefined || !Number.isFinite(Number(rawScore))
                ? null
                : Number(rawScore),
            publishedAt: text(e.publishedAt) || null,
          } satisfies NewsStoryCoverageItem
        })
        .filter((x): x is NewsStoryCoverageItem => Boolean(x))
    : []
  return {
    publicId: text(row.publicId),
    hot: hotRow
      ? {
          rank: finiteNumberOrZero(hotRow.rank),
          sourceCount: finiteNumberOrZero(hotRow.sourceCount),
          signalCount: finiteNumberOrZero(hotRow.signalCount),
          participantCount: finiteNumberOrZero(hotRow.participantCount),
          sourceNames: strList(hotRow.sourceNames),
          latestAt: text(hotRow.latestAt) || null,
        }
      : null,
    coverage,
  }
}

/** 把事件页转成可复制、可转发的纯文本事件简报（Web / RN 共用）。 */
export function buildNewsStoryBrief(story: NewsStoryDetail, url?: string): string {
  const lines: string[] = [`# ${story.title}`]
  const meta: string[] = []
  if (story.topic) {
    const trend = newsHotTopicTrendView(story.topic)
    meta.push(
      `热度 ${formatNewsHeat(newsHotTopicDisplayHeat(story.topic))}`,
      trend ? `${trend.label}${trend.pctText ? ` ${trend.pctText}` : ''}` : '',
      `${story.sourceCount} 家信源`,
      `${story.reportCount} 篇报道`,
    )
  } else if (story.sourceCount > 0 || story.reportCount > 0) {
    meta.push(`${story.sourceCount} 家信源`, `${story.reportCount} 篇报道`)
  }
  const cleanMeta = meta.filter(Boolean)
  if (cleanMeta.length > 0) lines.push('', cleanMeta.join(' · '))
  if (story.digest) lines.push('', '## 事件综述', story.digest)
  if (story.whyHot) {
    const reasons: string[] = []
    if (story.whyHot.participants48h !== null)
      reasons.push(`48 小时参与 ${story.whyHot.participants48h}`)
    if (story.whyHot.newParticipants6h !== null)
      reasons.push(`6 小时新增 ${story.whyHot.newParticipants6h}`)
    if (story.whyHot.recentReports24h !== null)
      reasons.push(`24 小时报道 ${story.whyHot.recentReports24h}`)
    if (reasons.length > 0) lines.push('', `热度归因：${reasons.join(' · ')}`)
  }
  const devs = story.developments ?? []
  if (devs.length > 0) {
    lines.push('', '## 核心进展')
    devs.slice(0, 5).forEach((dev, idx) => {
      lines.push(
        `${idx + 1}. ${dev.title}（${dev.reportCount} 篇${dev.firstReportAt ? ` · ${dev.firstReportAt.slice(0, 16).replace('T', ' ')}` : ''}）`,
      )
    })
  }
  if (story.reports.length > 0) {
    lines.push('', '## 最新报道')
    story.reports.slice(0, 6).forEach((report, idx) => {
      lines.push(
        `${idx + 1}. ${report.title}（${report.sourceName}${report.publishedAt ? ` · ${report.publishedAt.slice(0, 16).replace('T', ' ')}` : ''}）`,
      )
      const href = pickExternalNewsUrl(report.originalUrl, report.aihotUrl)
      if (href) lines.push(`   ${href}`)
    })
  }
  if (url) lines.push('', `事件页：${url}`)
  return lines.join('\n').trim()
}

/** 生成给站内智能体/用户复制转发的纯文本简报（无需额外模型调用）。 */
export function buildNewsBriefingText(input: {
  title: string
  items: readonly NewsListArticleLike[]
}): string {
  const lines = [`# ${input.title}`, '']
  input.items.forEach((item, index) => {
    const score = typeof item.aiScore === 'number' ? ` · AI ${item.aiScore}` : ''
    lines.push(`${index + 1}. ${item.title}${score}`)
    if (item.summary) lines.push(`   ${item.summary}`)
    if (item.recommendReason) lines.push(`   推荐理由：${item.recommendReason}`)
    lines.push(`   来源：${item.authorName || '公开信源'}`)
    if (item.sourceUrl) lines.push(`   原文：${item.sourceUrl}`)
    lines.push('')
  })
  return lines.join('\n').trim()
}

interface NewsListArticleLike {
  title: string
  summary?: string | null
  authorName?: string | null
  aiScore?: number | null
  recommendReason?: string | null
  sourceUrl?: string | null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠