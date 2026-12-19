// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-intelligence-models-20261219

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
  report: (Omit<NormalizedNewsReport, 'period'> & {
    period: string
    reportKey: string
    summary: string | null
    fetchedAt: string | null
    raw: Record<string, unknown>
  }) | null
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

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function num(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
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
    const storyPublicId = text(row.storyPublicId) || `rank:${num(row.rank)}`
    out.push({
      id: row.id == null ? '' : String(row.id),
      storyPublicId,
      externalItemId: text(row.externalItemId) || null,
      rank: num(row.rank),
      title,
      summary: text(row.summary) || null,
      sourceName: text(row.sourceName) || null,
      originalUrl: text(row.originalUrl) || null,
      sourceCount: num(row.sourceCount),
      signalCount: num(row.signalCount),
      participantCount: num(row.participantCount),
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
    rawScore == null || !Number.isFinite(Number(rawScore)) ? null : Number(rawScore)
  return {
    stats: {
      totalArticles: num(statsRow.totalArticles),
      totalSources: num(statsRow.totalSources),
      hotTopics: num(statsRow.hotTopics),
      latestReportPeriod: text(statsRow.latestReportPeriod) || null,
      maxAiScore,
      selectedCount: num(statsRow.selectedCount),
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
    id: row.id == null ? '' : String(row.id),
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
  const kind: NewsReportKind =
    row.kind === 'weekly' || row.kind === 'monthly' ? row.kind : 'daily'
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
              rawScore == null || !Number.isFinite(Number(rawScore)) ? null : Number(rawScore),
            publishedAt: text(e.publishedAt) || null,
          } satisfies NewsStoryCoverageItem
        })
        .filter((x): x is NewsStoryCoverageItem => Boolean(x))
    : []
  return {
    publicId: text(row.publicId),
    hot: hotRow
      ? {
          rank: num(hotRow.rank),
          sourceCount: num(hotRow.sourceCount),
          signalCount: num(hotRow.signalCount),
          participantCount: num(hotRow.participantCount),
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