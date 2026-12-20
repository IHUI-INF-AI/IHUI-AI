// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯「N 日情报趋势」共享模型（后端 / Web / RN 唯一真相源，2026-12-20 立）。
 *
 * 对标 AIHOT 只有当前快照，本站进一步给出可持续观察的情报脉搏：
 * 1. 按北京时间自然日聚合每天入库量、精选量与平均 AI 评分；
 * 2. 统计主题热度并与前一个同长周期对比，标出升温主题；
 * 3. 统计活跃信源分布，全部确定性计算，不调用模型、不产生费用。
 */
import { matchNewsTopics, NEWS_TOPICS, NEWS_TOPIC_GROUPS, newsTopicLabel } from './topics'

const DAY_MS = 86_400_000
const BEIJING_OFFSET_MS = 8 * 3_600_000

export const NEWS_TREND_RANGES = [7, 14, 30] as const
export type NewsTrendRange = (typeof NEWS_TREND_RANGES)[number]
export const NEWS_TREND_DEFAULT_DAYS: NewsTrendRange = 7

const TOPIC_ORDER = new Map(NEWS_TOPICS.map((topic, index) => [topic.slug, index]))
const TOPIC_GROUP = new Map(
  NEWS_TOPIC_GROUPS.flatMap((group) =>
    group.topics.map((topic) => [topic.slug, { id: group.id, label: group.label }] as const),
  ),
)

export interface NewsTrendCandidate {
  title?: string | null
  summary?: string | null
  recommendReason?: string | null
  authorName?: string | null
  sourceName?: string | null
  publishedAt?: string | Date | null
  originalPublishedAt?: string | Date | null
  aiScore?: number | null
  isSelected?: boolean | null
  topicTags?: unknown
}

export interface NewsTrendDay {
  /** 北京时间自然日 YYYY-MM-DD */
  date: string
  /** 图表轴短标签 M/D */
  label: string
  total: number
  selected: number
  avgScore: number | null
}

export interface NewsTrendTopic {
  slug: string
  label: string
  count: number
  previousCount: number
  delta: number
}

export interface NewsTrendTopicLatest {
  title: string
  sourceName: string | null
  publishedAt: string
}

/** 主题短期动量：最近 3 日与前 3 日的资讯量对比，比等长周期基线更早发现升温/回落。 */
export interface NewsTrendTopicMomentum {
  recentDays: number
  recentCount: number
  priorCount: number
  delta: number
  /** 前一个同长窗口为 0 时为 null，避免把「从 0 到有」伪装成百分比 */
  changePercent: number | null
}

/** 主题总览卡片：全量主题（含 0 条）、本期最新一条资讯与近 N 日逐日热度，Web/RN 主题页共用。 */
export interface NewsTrendCatalogTopic extends NewsTrendTopic {
  groupId: string
  groupLabel: string
  latest: NewsTrendTopicLatest | null
  /** 按北京时间自然日排列的近 N 日该主题资讯量（旧版长度=days，用于卡片迷你趋势图） */
  dailyCounts: number[]
  /** 近 3 日 vs 前 3 日动量，由 dailyCounts 确定性推导，不额外查库 */
  momentum: NewsTrendTopicMomentum
}

/** 由逐日序列推导短期动量（最多比较最近 3 日；序列不足 6 天时自动缩小窗口）。 */
export function buildTopicMomentum(dailyCounts: readonly number[]): NewsTrendTopicMomentum {
  const safe = dailyCounts.map((value) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0,
  )
  const recentDays = Math.min(3, Math.floor(safe.length / 2))
  if (recentDays <= 0) {
    return { recentDays: 0, recentCount: 0, priorCount: 0, delta: 0, changePercent: null }
  }
  const recentCount = safe.slice(-recentDays).reduce((sum, value) => sum + value, 0)
  const priorCount = safe.slice(-recentDays * 2, -recentDays).reduce((sum, value) => sum + value, 0)
  const delta = recentCount - priorCount
  return {
    recentDays,
    recentCount,
    priorCount,
    delta,
    changePercent: priorCount > 0 ? Math.round((delta / priorCount) * 100) : null,
  }
}

export interface NewsTrendSource {
  name: string
  count: number
}

export interface NewsTrendsPayload {
  days: number
  generatedAt: string
  total: number
  previousTotal: number
  /** 与前一个同长周期相比的变化百分比；前期无数据时为 null */
  changePercent: number | null
  selectedCount: number
  activeSources: number
  avgScore: number | null
  daily: NewsTrendDay[]
  topTopics: NewsTrendTopic[]
  /** 全量 26 个主题的近 N 日统计与最新资讯（主题总览页数据源） */
  topicCatalog: NewsTrendCatalogTopic[]
  topSources: NewsTrendSource[]
  hottestDay: { date: string; total: number } | null
}

export function normalizeNewsTrendDays(value: unknown): NewsTrendRange {
  const n = typeof value === 'number' ? value : Number(value)
  return n === 14 || n === 30 ? n : NEWS_TREND_DEFAULT_DAYS
}

/** 北京时间自然日 key（固定 UTC+8，避免服务器时区不同导致图表分桶漂移）。 */
export function beijingDayKey(ms: number): string {
  return new Date(ms + BEIJING_OFFSET_MS).toISOString().slice(0, 10)
}

function dayLabel(dateKey: string): string {
  return `${Number(dateKey.slice(5, 7))}/${Number(dateKey.slice(8, 10))}`
}

/** 当前北京时间自然日 00:00 对应的毫秒时间戳。 */
function beijingDayStart(nowMs: number): number {
  const key = beijingDayKey(nowMs)
  return Date.parse(`${key}T00:00:00.000Z`) - BEIJING_OFFSET_MS
}

function parseCandidateTime(item: NewsTrendCandidate): number {
  const raw = item.originalPublishedAt ?? item.publishedAt ?? null
  if (!raw) return 0
  const ms = raw instanceof Date ? raw.getTime() : Date.parse(String(raw))
  return Number.isFinite(ms) ? ms : 0
}

function candidateTopics(item: NewsTrendCandidate): string[] {
  const topics = new Set<string>()
  if (Array.isArray(item.topicTags)) {
    for (const tag of item.topicTags) {
      if (typeof tag === 'string' && TOPIC_ORDER.has(tag)) topics.add(tag)
    }
  }
  const text = [item.title, item.summary, item.recommendReason]
    .filter((part): part is string => typeof part === 'string' && part.length > 0)
    .join(' ')
  for (const slug of matchNewsTopics(text)) topics.add(slug)
  return Array.from(topics)
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10
}

function emptyDaily(days: number, dayStartMs: number): NewsTrendDay[] {
  const daily: NewsTrendDay[] = []
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = beijingDayKey(dayStartMs - offset * DAY_MS)
    daily.push({ date, label: dayLabel(date), total: 0, selected: 0, avgScore: null })
  }
  return daily
}

/** 用候选资讯构造趋势快照（纯函数，后端与单测共用）。 */
export function buildNewsTrends(
  candidates: readonly NewsTrendCandidate[],
  options?: { days?: number; nowMs?: number; generatedAt?: string },
): NewsTrendsPayload {
  const days = normalizeNewsTrendDays(options?.days)
  const nowMs = options?.nowMs ?? Date.now()
  const generatedAt = options?.generatedAt ?? new Date(nowMs).toISOString()
  const dayStartMs = beijingDayStart(nowMs)
  const windowStartMs = dayStartMs - (days - 1) * DAY_MS
  const windowEndMs = dayStartMs + DAY_MS
  const previousStartMs = windowStartMs - days * DAY_MS

  const daily = emptyDaily(days, dayStartMs)
  const dayIndex = new Map(daily.map((entry, index) => [entry.date, index]))
  const dayScoreSum = new Array<number>(days).fill(0)
  const dayScoreCount = new Array<number>(days).fill(0)

  const topicCurrent = new Map<string, number>()
  const topicPrevious = new Map<string, number>()
  const topicDailyCounts = new Map<string, number[]>()
  const latestByTopic = new Map<string, NewsTrendTopicLatest & { ts: number }>()
  const sourceCounts = new Map<string, number>()

  let total = 0
  let previousTotal = 0
  let selectedCount = 0
  let scoreSum = 0
  let scoreCount = 0
  let activeSources = 0

  for (const item of candidates) {
    const ts = parseCandidateTime(item)
    if (!ts) continue
    if (ts < previousStartMs || ts >= windowEndMs) continue
    const topics = candidateTopics(item)

    if (ts >= windowStartMs) {
      total += 1
      const dateKey = beijingDayKey(ts)
      const index = dayIndex.get(dateKey)
      if (index !== undefined) {
        const day = daily[index]!
        day.total += 1
        if (item.isSelected) {
          day.selected += 1
          selectedCount += 1
        }
        if (typeof item.aiScore === 'number' && Number.isFinite(item.aiScore)) {
          dayScoreSum[index] = (dayScoreSum[index] ?? 0) + item.aiScore
          dayScoreCount[index] = (dayScoreCount[index] ?? 0) + 1
          scoreSum += item.aiScore
          scoreCount += 1
        }
      } else if (item.isSelected) {
        selectedCount += 1
      }
      const sourceName =
        (typeof item.authorName === 'string' && item.authorName.trim()) ||
        (typeof item.sourceName === 'string' && item.sourceName.trim()) ||
        ''
      for (const slug of topics) {
        topicCurrent.set(slug, (topicCurrent.get(slug) ?? 0) + 1)
        const dayKey = beijingDayKey(ts)
        const bucket = dayIndex.get(dayKey)
        if (bucket !== undefined) {
          const counts = topicDailyCounts.get(slug) ?? new Array<number>(days).fill(0)
          counts[bucket] = (counts[bucket] ?? 0) + 1
          topicDailyCounts.set(slug, counts)
        }
        const title = typeof item.title === 'string' ? item.title.trim() : ''
        const previous = latestByTopic.get(slug)
        if (title && (!previous || ts > previous.ts)) {
          latestByTopic.set(slug, {
            ts,
            title: title.slice(0, 200),
            sourceName: sourceName ? sourceName.slice(0, 120) : null,
            publishedAt: new Date(ts).toISOString(),
          })
        }
      }
      if (sourceName) sourceCounts.set(sourceName, (sourceCounts.get(sourceName) ?? 0) + 1)
    } else {
      previousTotal += 1
      for (const slug of topics) topicPrevious.set(slug, (topicPrevious.get(slug) ?? 0) + 1)
    }
  }

  daily.forEach((day, index) => {
    const count = dayScoreCount[index] ?? 0
    day.avgScore = count > 0 ? roundOne((dayScoreSum[index] ?? 0) / count) : null
  })

  const topTopics: NewsTrendTopic[] = Array.from(topicCurrent.entries())
    .map(([slug, count]) => {
      const previousCount = topicPrevious.get(slug) ?? 0
      return {
        slug,
        label: newsTopicLabel(slug),
        count,
        previousCount,
        delta: count - previousCount,
      }
    })
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count
      if (b.delta !== a.delta) return b.delta - a.delta
      return (TOPIC_ORDER.get(a.slug) ?? 999) - (TOPIC_ORDER.get(b.slug) ?? 999)
    })
    .slice(0, 6)

  const topicCatalog: NewsTrendCatalogTopic[] = NEWS_TOPICS.map((topic) => {
    const count = topicCurrent.get(topic.slug) ?? 0
    const previousCount = topicPrevious.get(topic.slug) ?? 0
    const latest = latestByTopic.get(topic.slug)
    const group = TOPIC_GROUP.get(topic.slug)
    const dailyCounts = topicDailyCounts.get(topic.slug) ?? new Array<number>(days).fill(0)
    return {
      slug: topic.slug,
      label: topic.label,
      count,
      previousCount,
      delta: count - previousCount,
      groupId: group?.id ?? 'topics',
      groupLabel: group?.label ?? '主题',
      latest: latest
        ? {
            title: latest.title,
            sourceName: latest.sourceName,
            publishedAt: latest.publishedAt,
          }
        : null,
      dailyCounts,
      momentum: buildTopicMomentum(dailyCounts),
    }
  })

  const topSources: NewsTrendSource[] = Array.from(sourceCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count
      return a.name.localeCompare(b.name, 'zh-CN')
    })
    .slice(0, 5)

  activeSources = sourceCounts.size
  const hottestDay = daily.reduce<{ date: string; total: number } | null>((best, day) => {
    if (!best || day.total > best.total) {
      return day.total > 0 ? { date: day.date, total: day.total } : best
    }
    return best
  }, null)

  return {
    days,
    generatedAt,
    total,
    previousTotal,
    changePercent:
      previousTotal > 0 ? Math.round(((total - previousTotal) / previousTotal) * 100) : null,
    selectedCount,
    activeSources,
    avgScore: scoreCount > 0 ? roundOne(scoreSum / scoreCount) : null,
    daily,
    topTopics,
    topicCatalog,
    topSources,
    hottestDay,
  }
}

export function emptyNewsTrends(
  days: NewsTrendRange = NEWS_TREND_DEFAULT_DAYS,
  generatedAt = '',
): NewsTrendsPayload {
  const nowMs = Date.now()
  return {
    days,
    generatedAt,
    total: 0,
    previousTotal: 0,
    changePercent: null,
    selectedCount: 0,
    activeSources: 0,
    avgScore: null,
    daily: emptyDaily(days, beijingDayStart(nowMs)),
    topTopics: [],
    topicCatalog: NEWS_TOPICS.map((topic) => {
      const group = TOPIC_GROUP.get(topic.slug)
      const dailyCounts = new Array<number>(days).fill(0)
      return {
        slug: topic.slug,
        label: topic.label,
        count: 0,
        previousCount: 0,
        delta: 0,
        groupId: group?.id ?? 'topics',
        groupLabel: group?.label ?? '主题',
        latest: null,
        dailyCounts,
        momentum: buildTopicMomentum(dailyCounts),
      }
    }),
    topSources: [],
    hottestDay: null,
  }
}

/** 后端响应归一：脏数据/缺字段回落到安全默认值，前端不因坏响应崩页。 */
export function normalizeNewsTrends(raw: unknown): NewsTrendsPayload {
  const row = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const days = normalizeNewsTrendDays(row.days)
  const base = emptyNewsTrends(days)
  const num = (value: unknown): number =>
    typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
  const optionalNum = (value: unknown): number | null =>
    typeof value === 'number' && Number.isFinite(value) ? value : null

  const daily: NewsTrendDay[] = Array.isArray(row.daily)
    ? row.daily
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null
          const item = entry as Record<string, unknown>
          const date = typeof item.date === 'string' ? item.date.trim().slice(0, 10) : ''
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
          return {
            date,
            label:
              typeof item.label === 'string' && item.label.trim()
                ? item.label.trim()
                : dayLabel(date),
            total: num(item.total),
            selected: num(item.selected),
            avgScore: optionalNum(item.avgScore),
          } satisfies NewsTrendDay
        })
        .filter((entry): entry is NewsTrendDay => Boolean(entry))
    : []
  const topTopics: NewsTrendTopic[] = Array.isArray(row.topTopics)
    ? row.topTopics
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null
          const item = entry as Record<string, unknown>
          const slug = typeof item.slug === 'string' ? item.slug.trim() : ''
          if (!slug) return null
          const count = num(item.count)
          if (count <= 0) return null
          const previousCount = num(item.previousCount)
          return {
            slug,
            label:
              typeof item.label === 'string' && item.label.trim()
                ? item.label.trim()
                : newsTopicLabel(slug),
            count,
            previousCount,
            delta:
              typeof item.delta === 'number' && Number.isFinite(item.delta)
                ? Math.trunc(item.delta)
                : count - previousCount,
          } satisfies NewsTrendTopic
        })
        .filter((entry): entry is NewsTrendTopic => Boolean(entry))
        .slice(0, 6)
    : []
  const topSources: NewsTrendSource[] = Array.isArray(row.topSources)
    ? row.topSources
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null
          const item = entry as Record<string, unknown>
          const name = typeof item.name === 'string' ? item.name.trim().slice(0, 60) : ''
          const count = num(item.count)
          if (!name || count <= 0) return null
          return { name, count } satisfies NewsTrendSource
        })
        .filter((entry): entry is NewsTrendSource => Boolean(entry))
        .slice(0, 5)
    : []
  const hottestRaw =
    row.hottestDay && typeof row.hottestDay === 'object'
      ? (row.hottestDay as Record<string, unknown>)
      : null
  const hottestDate =
    hottestRaw && typeof hottestRaw.date === 'string' ? hottestRaw.date.trim().slice(0, 10) : ''
  const hottestDay = hottestDate
    ? { date: hottestDate, total: num(hottestRaw?.total) }
    : base.hottestDay

  const catalogRaw = new Map<
    string,
    {
      count: number
      previousCount: number
      delta: number
      latest: NewsTrendTopicLatest | null
      dailyCounts: number[] | null
    }
  >()
  if (Array.isArray(row.topicCatalog)) {
    for (const entry of row.topicCatalog) {
      if (!entry || typeof entry !== 'object') continue
      const item = entry as Record<string, unknown>
      const slug = typeof item.slug === 'string' ? item.slug.trim() : ''
      if (!slug || !TOPIC_ORDER.has(slug)) continue
      const count = num(item.count)
      const previousCount = num(item.previousCount)
      const rawLatest =
        item.latest && typeof item.latest === 'object'
          ? (item.latest as Record<string, unknown>)
          : null
      const latestTitle =
        rawLatest && typeof rawLatest.title === 'string' ? rawLatest.title.trim().slice(0, 200) : ''
      const latestAt =
        rawLatest && typeof rawLatest.publishedAt === 'string' ? rawLatest.publishedAt.trim() : ''
      const latestTs = Date.parse(latestAt)
      const latest =
        latestTitle && Number.isFinite(latestTs)
          ? {
              title: latestTitle,
              sourceName:
                typeof rawLatest?.sourceName === 'string' && rawLatest.sourceName.trim()
                  ? rawLatest.sourceName.trim().slice(0, 120)
                  : null,
              publishedAt: new Date(latestTs).toISOString(),
            }
          : null
      const rawDailyCounts = item.dailyCounts
      const parsedDailyCounts = Array.isArray(rawDailyCounts)
        ? Array.from({ length: days }, (_, index) => num(rawDailyCounts[index]))
        : null
      catalogRaw.set(slug, {
        count,
        previousCount,
        delta:
          typeof item.delta === 'number' && Number.isFinite(item.delta)
            ? Math.trunc(item.delta)
            : count - previousCount,
        latest,
        dailyCounts: parsedDailyCounts,
      })
    }
  }
  const topTopicBySlug = new Map(topTopics.map((topic) => [topic.slug, topic]))
  const topicCatalog: NewsTrendCatalogTopic[] = NEWS_TOPICS.map((topic) => {
    const group = TOPIC_GROUP.get(topic.slug)
    const raw = catalogRaw.get(topic.slug)
    const fallback = topTopicBySlug.get(topic.slug)
    const count = raw ? raw.count : (fallback?.count ?? 0)
    const previousCount = raw ? raw.previousCount : (fallback?.previousCount ?? 0)
    const dailyCounts = raw?.dailyCounts ?? new Array<number>(days).fill(0)
    return {
      slug: topic.slug,
      label: topic.label,
      count,
      previousCount,
      delta: raw ? raw.delta : count - previousCount,
      groupId: group?.id ?? 'topics',
      groupLabel: group?.label ?? '主题',
      latest: raw?.latest ?? null,
      dailyCounts,
      momentum: buildTopicMomentum(dailyCounts),
    }
  })

  return {
    days,
    generatedAt: typeof row.generatedAt === 'string' ? row.generatedAt : '',
    total: num(row.total),
    previousTotal: num(row.previousTotal),
    changePercent:
      typeof row.changePercent === 'number' && Number.isFinite(row.changePercent)
        ? Math.round(row.changePercent)
        : null,
    selectedCount: num(row.selectedCount),
    activeSources: num(row.activeSources),
    avgScore: optionalNum(row.avgScore),
    daily: daily.length > 0 ? daily : base.daily,
    topTopics,
    topicCatalog,
    topSources,
    hottestDay,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
