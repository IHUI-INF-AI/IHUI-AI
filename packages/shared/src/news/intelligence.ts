// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { finiteNumberOrZero } from '../utils/number-guard'

/**
 * 资讯情报台共享模型（Web / RN 唯一消费口径）。
 *
 * 覆盖：今日统计、热点事件榜、AI 日报/周报/月报、事件脉络与 Agent 简报。
 * 后端 `/api/news/intelligence` 等接口实回什么形状、前端怎么容错归一，全部只在这里写一次。
 */

export type NewsReportKind = 'daily' | 'weekly' | 'monthly'

export const NEWS_REPORT_KIND_LABELS: Record<NewsReportKind, string> = {
  daily: 'AI 日报',
  weekly: 'AI 周报',
  monthly: 'AI 月报',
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
}

export interface NewsDeskStats {
  totalArticles: number
  totalSources: number
  hotTopics: number
  latestReportPeriod: string | null
  maxAiScore: number | null
  selectedCount: number
}

export interface NewsReportBrief {
  kind: NewsReportKind
  period: string
  title: string | null
  summary: string | null
  generatedAt: string | null
}

export interface NewsIntelligencePayload {
  stats: NewsDeskStats
  hotTopics: NewsHotTopic[]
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

export interface NewsReportSection {
  label: string
  items: NewsReportItem[]
}

export interface NewsReportFlash {
  title: string
  summary: string
  sourceName: string
  originalUrl: string
  aihotUrl: string
}

export interface NormalizedNewsReport {
  kind: NewsReportKind
  period: string
  generatedAt: string | null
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

export interface NewsStoryCoverageItem {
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

export interface NewsStoryReportItem {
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

export function formatNewsHeat(heat: number): string {
  if (!Number.isFinite(heat) || heat <= 0) return '0'
  if (heat >= 10000) return `${(heat / 10000).toFixed(1)} 万`
  return Math.round(heat).toLocaleString('zh-CN')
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
    sourceName: text(source?.name) || text(attribution?.name) || '公开信源',
    publishedAt: text(row.publishedAt) || text(row.createdAt) || null,
    originalUrl: text(links?.original) || text(row.originalUrl) || text(row.url),
    aihotUrl: text(links?.aihot) || text(attribution?.url),
    articleId: text(row.articleId) || null,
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
            sourceUrl: text(e.sourceUrl) || null,
            aiScore:
              s === null || s === undefined || !Number.isFinite(Number(s)) ? null : Number(s),
            publishedAt: text(e.publishedAt) || null,
          } satisfies NewsStoryCoverageItem
        })
        .filter((x): x is NewsStoryCoverageItem => Boolean(x))
    : []
  const topicList = normalizeNewsHotTopics(row.related)
  const topicRow = asRecord(row.topic)
  return {
    publicId: text(row.publicId),
    title: text(row.title) || '热点事件',
    status: text(row.status) || null,
    digest: text(row.digest),
    latest: text(row.latest),
    sourceCount: finiteNumberOrZero(row.sourceCount),
    reportCount: Math.max(finiteNumberOrZero(row.reportCount), reports.length),
    firstReportAt: text(row.firstReportAt) || null,
    latestAt: text(row.latestAt) || null,
    sourceNames: strList(row.sourceNames),
    reports,
    topic: topicRow ? (normalizeNewsHotTopics([topicRow])[0] ?? null) : null,
    coverage,
    related: topicList,
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}


function strList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    : []
}

export function normalizeNewsHotTopics(raw: unknown): NewsHotTopic[] {
  if (!Array.isArray(raw)) return []
  const out: NewsHotTopic[] = []
  for (const value of raw) {
    const row = asRecord(value)
    if (!row) continue
    const title = text(row.title)
    if (!title) continue
    const storyPublicId = text(row.storyPublicId) || `rank:${finiteNumberOrZero(row.rank)}`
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
    reports: {
      daily: briefOf('daily'),
      weekly: briefOf('weekly'),
      monthly: briefOf('monthly'),
    },
    updatedAt: text(row.updatedAt) || new Date().toISOString(),
    source: text(row.source) || 'empty',
  }
}

function reportItemOf(raw: unknown): NewsReportItem | null {
  const row = asRecord(raw)
  if (!row) return null
  const title = text(row.title) || text(row.text)
  if (!title) return null
  const source = asRecord(row.source)
  const links = asRecord(row.links)
  const attribution = asRecord(row.attribution)
  return {
    id: row.id === null || row.id === undefined ? '' : String(row.id),
    title,
    summary: text(row.summary) || text(row.text) || '',
    sourceName: text(source?.name) || text(attribution?.name) || '公开信源',
    aihotUrl: text(links?.aihot) || text(attribution?.url),
    originalUrl: text(links?.original),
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
        sourceName: text(source?.name) || '公开信源',
        originalUrl: text(links?.original),
        aihotUrl: text(links?.aihot),
      })
    }
  }
  return {
    kind,
    period,
    generatedAt: text(row.generatedAt) || null,
    leadTitle: text(lead.title),
    leadParagraph: text(lead.leadParagraph),
    headline: text(row.headline),
    overview: text(row.overview),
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
      const href = item.originalUrl || item.aihotUrl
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
      const href = flash.originalUrl || flash.aihotUrl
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
            sourceUrl: text(e.sourceUrl) || null,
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
