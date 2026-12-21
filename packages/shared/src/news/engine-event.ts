// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 事件情报室共享模型：把信源雷达的单个事件聚簇整理成多源覆盖、信源视角、
 * 确定性摘要与可复制 Markdown 简报。只依赖 engine.ts 的公开类型与纯函数，
 * 不引入 React 或平台 API，Web / RN / 服务端可共用同一口径。
 */

import {
  extractNewsEngineKeywords,
  type NewsEngineCluster,
  type NewsEngineItem,
  type NewsEngineSourceTier,
} from './engine'

export type NewsEngineEventOrder = 'latest' | 'earliest'

export interface NewsEngineEventTierCoverage {
  tier: NewsEngineSourceTier
  label: string
  sources: number
  items: number
}

export interface NewsEngineEventSourceRow {
  sourceId: string
  sourceName: string
  tier: NewsEngineSourceTier
  itemCount: number
  bestScore: number
  bestTitle: string
  bestUrl: string
  bestSummary: string
  latestAt: string | null
  focusKeywords: string[]
}

export interface NewsEngineEventBrief {
  title: string
  summary: string
  digest: string
  hotness: number
  heatLabel: NewsEngineCluster['heatLabel']
  sourceCount: number
  itemCount: number
  editorialCount: number
  signalCount: number
  multiSource: boolean
  firstSeenAt: string | null
  latestAt: string | null
  durationMs: number | null
  keywords: string[]
  coverage: NewsEngineEventTierCoverage[]
  sources: NewsEngineEventSourceRow[]
}

const TIER_ORDER: readonly NewsEngineSourceTier[] = ['T1', 'T1_5', 'T2']

const TIER_LABEL: Record<NewsEngineSourceTier, string> = {
  T1: 'T1 一手',
  T1_5: 'T1.5 准官方',
  T2: 'T2 行业',
}

const TIER_RANK: Record<NewsEngineSourceTier, number> = {
  T1: 0,
  T1_5: 1,
  T2: 2,
}

function cleanEventKeywords(list: readonly string[], limit = 4): string[] {
  return list.filter((keyword) => /^[a-z0-9][a-z0-9.-]*$/i.test(keyword)).slice(0, limit)
}

export function newsEngineEventTierLabel(tier: NewsEngineSourceTier): string {
  return TIER_LABEL[tier] ?? 'T2 行业'
}

export function newsEngineEventItemTime(
  item: Pick<NewsEngineItem, 'publishedAt' | 'fetchedAt'>,
): number {
  const raw = item.publishedAt || item.fetchedAt
  if (!raw) return 0
  const ms = Date.parse(raw)
  return Number.isFinite(ms) ? ms : 0
}

function activeTime(item: NewsEngineItem): string | null {
  const ms = newsEngineEventItemTime(item)
  return ms > 0 ? new Date(ms).toISOString() : null
}

export function sortNewsEngineEventItems(
  items: readonly NewsEngineItem[],
  order: NewsEngineEventOrder = 'latest',
): NewsEngineItem[] {
  const direction = order === 'earliest' ? 1 : -1
  return [...items].sort((a, b) => {
    const timeDiff = newsEngineEventItemTime(a) - newsEngineEventItemTime(b)
    if (timeDiff !== 0) return timeDiff * direction
    if (a.selected !== b.selected) return a.selected ? -1 : 1
    if (a.score !== b.score) return b.score - a.score
    return a.id.localeCompare(b.id)
  })
}

function bestItemFirst(a: NewsEngineItem, b: NewsEngineItem): number {
  if (a.selected !== b.selected) return a.selected ? -1 : 1
  if (a.score !== b.score) return b.score - a.score
  return newsEngineEventItemTime(b) - newsEngineEventItemTime(a)
}

export function buildNewsEngineEventCoverage(
  cluster: NewsEngineCluster,
): NewsEngineEventTierCoverage[] {
  return TIER_ORDER.map((tier) => {
    const tierItems = cluster.items.filter((item) => item.sourceTier === tier)
    return {
      tier,
      label: TIER_LABEL[tier],
      sources: new Set(tierItems.map((item) => item.sourceId)).size,
      items: tierItems.length,
    }
  })
}

export function buildNewsEngineEventSources(
  cluster: NewsEngineCluster,
): NewsEngineEventSourceRow[] {
  const representativeKeywords = new Set(
    extractNewsEngineKeywords(`${cluster.title} ${cluster.summary}`, 6),
  )
  const bySource = new Map<string, NewsEngineItem[]>()
  for (const item of cluster.items) {
    const list = bySource.get(item.sourceId)
    if (list) list.push(item)
    else bySource.set(item.sourceId, [item])
  }
  const rows: NewsEngineEventSourceRow[] = []
  for (const [sourceId, items] of bySource) {
    const sorted = [...items].sort(bestItemFirst)
    const best = sorted[0]
    if (!best) continue
    const latest = items.reduce((current, item) =>
      newsEngineEventItemTime(item) > newsEngineEventItemTime(current) ? item : current,
    )
    const focusKeywords = cleanEventKeywords(
      extractNewsEngineKeywords(best.title, 5).filter(
        (keyword) => !representativeKeywords.has(keyword),
      ),
      3,
    )
    rows.push({
      sourceId,
      sourceName: best.sourceName,
      tier: best.sourceTier,
      itemCount: items.length,
      bestScore: best.score,
      bestTitle: best.title,
      bestUrl: best.url,
      bestSummary: best.summary,
      latestAt: activeTime(latest),
      focusKeywords,
    })
  }
  return rows.sort((a, b) => {
    const tierDiff = TIER_RANK[a.tier] - TIER_RANK[b.tier]
    if (tierDiff !== 0) return tierDiff
    if (b.itemCount !== a.itemCount) return b.itemCount - a.itemCount
    if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore
    return a.sourceName.localeCompare(b.sourceName, 'zh-CN')
  })
}

export function formatNewsEngineEventSpan(durationMs: number | null): string {
  if (durationMs === null || !Number.isFinite(durationMs) || durationMs < 60_000)
    return '不足 1 小时'
  const totalMinutes = Math.floor(durationMs / 60_000)
  const hours = Math.floor(totalMinutes / 60)
  if (hours < 1) return `${totalMinutes} 分钟`
  if (hours < 24) {
    const minutes = totalMinutes % 60
    return minutes >= 30 ? `${hours} 小时 ${minutes} 分` : `${hours} 小时`
  }
  const days = Math.floor(hours / 24)
  const remainingHours = hours % 24
  return remainingHours > 0 ? `${days} 天 ${remainingHours} 小时` : `${days} 天`
}

/** 格式化事件时钟值；无法解析时返回 null（由各端按自己的本地化文案兜底）。 */
export function formatNewsEngineEventClockValue(value: string | number): string | null {
  const ms = typeof value === 'number' ? value : Date.parse(value)
  if (!Number.isFinite(ms)) return null
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(ms))
  const part = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}`
}

export function formatNewsEngineEventClock(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '时间未知'
  return formatNewsEngineEventClockValue(value) ?? '时间未知'
}

function buildDigest(
  cluster: NewsEngineCluster,
  coverage: NewsEngineEventTierCoverage[],
  sourceCount: number,
  itemCount: number,
  firstMs: number,
  latestMs: number,
  keywords: string[],
): string {
  const timeline = sortNewsEngineEventItems(cluster.items, 'earliest')
  const earliest = timeline[0]
  const latest = timeline[timeline.length - 1]
  const keywordText =
    keywords.length > 0 ? `核心关键词：${keywords.map((keyword) => `#${keyword}`).join(' ')}。` : ''
  const heatSentence = `当前热度 ${cluster.hotness}（${cluster.heatLabel}）${keywordText ? `，${keywordText}` : '。'}`
  if (!earliest || !latest) {
    return `该事件暂无可用报道条目。${heatSentence}`.trim()
  }
  if (sourceCount <= 1) {
    return `${earliest.sourceName} 单独报道 ${itemCount} 篇，${heatSentence}`.trim()
  }
  const span =
    firstMs > 0 && latestMs > firstMs ? formatNewsEngineEventSpan(latestMs - firstMs) : ''
  const lead = span && span !== '不足 1 小时' ? `在约 ${span}内，` : ''
  const tierText = coverage
    .filter((item) => item.sources > 0)
    .map((item) => `${item.label} ${item.sources} 家`)
    .join('、')
  const progressText =
    earliest.sourceName === latest.sourceName
      ? `${earliest.sourceName} 最早报道并持续补充进展`
      : `${earliest.sourceName} 最早报道，${latest.sourceName} 带来最新进展`
  const coverageText = tierText ? `（${tierText}）` : ''
  return `${lead}共有 ${sourceCount} 家独立信源发布 ${itemCount} 篇报道${coverageText}。${progressText}。${heatSentence}`.trim()
}

export function buildNewsEngineEventBrief(cluster: NewsEngineCluster): NewsEngineEventBrief {
  const items = cluster.items
  const timestamps = items.map(newsEngineEventItemTime).filter((ms) => ms > 0)
  const firstMs = timestamps.length > 0 ? Math.min(...timestamps) : 0
  const latestMs = timestamps.length > 0 ? Math.max(...timestamps) : 0
  const sourceCount = new Set(items.map((item) => item.sourceId)).size || cluster.sourceCount
  const itemCount = items.length || cluster.itemCount
  const coverage = buildNewsEngineEventCoverage(cluster)
  const sources = buildNewsEngineEventSources(cluster)
  const keywords = cleanEventKeywords(
    cluster.keywords.length > 0
      ? cluster.keywords
      : extractNewsEngineKeywords(`${cluster.title} ${cluster.summary}`, 6),
  )
  const summary = cluster.summary.trim()
  const digest = buildDigest(cluster, coverage, sourceCount, itemCount, firstMs, latestMs, keywords)
  return {
    title: cluster.title,
    summary,
    digest,
    hotness: cluster.hotness,
    heatLabel: cluster.heatLabel,
    sourceCount,
    itemCount,
    editorialCount: items.filter((item) => item.participationMode === 'editorial').length,
    signalCount: items.filter((item) => item.participationMode === 'hot_signal').length,
    multiSource: sourceCount > 1,
    firstSeenAt: firstMs > 0 ? new Date(firstMs).toISOString() : cluster.firstSeenAt,
    latestAt: latestMs > 0 ? new Date(latestMs).toISOString() : cluster.latestAt,
    durationMs: firstMs > 0 && latestMs > 0 ? Math.max(0, latestMs - firstMs) : null,
    keywords,
    coverage,
    sources,
  }
}

export function buildNewsEngineEventMarkdown(cluster: NewsEngineCluster): string {
  const brief = buildNewsEngineEventBrief(cluster)
  const lines: string[] = [
    `# 事件情报简报：${brief.title}`,
    '',
    `> 热度 ${brief.hotness} · ${brief.heatLabel} · ${brief.sourceCount} 家独立信源 · ${brief.itemCount} 篇报道`,
    '',
  ]
  if (brief.summary) {
    lines.push('## 事件综述', brief.summary, '')
  }
  lines.push('## 情报摘要', brief.digest, '', '## 多源覆盖')
  for (const item of brief.coverage) {
    lines.push(`- ${item.label}：${item.sources} 家 / ${item.items} 篇`)
  }
  lines.push('', '## 信源视角')
  for (const source of brief.sources) {
    const url = source.bestUrl ? ` ${source.bestUrl}` : ''
    lines.push(
      `- [${newsEngineEventTierLabel(source.tier)}] ${source.sourceName}（${source.itemCount} 篇，最高 ${source.bestScore} 分）：${source.bestTitle}${url}`,
    )
  }
  lines.push('', '## 报道时间线（最新在前）')
  for (const item of sortNewsEngineEventItems(cluster.items, 'latest')) {
    const signal = item.participationMode === 'hot_signal' ? ' · 讨论信号' : ''
    const url = item.url ? ` ${item.url}` : ''
    lines.push(
      `- ${formatNewsEngineEventClock(item.publishedAt || item.fetchedAt)} · ${item.sourceName} · ${item.title}${url}${signal}`,
    )
  }
  return lines.join('\n').trim()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
