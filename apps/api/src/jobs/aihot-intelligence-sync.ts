// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 把上游热点事件与 AI 日报/周报/月报落到站内表（news_hot_topics / news_reports）。
 *
 * 落库而不是每次请求实时转发：
 * 1) 游客访问不走外网，页面稳定；
 * 2) 可与站内文章按 storyPublicId 关联，形成「事件脉络」；
 * 3) 上游短暂抖动时仍展示最近一次成功快照。
 */
import { eq, inArray, notInArray } from 'drizzle-orm'
import { db } from '../db/index.js'
import { newsArticles, newsHotTopics, newsReports } from '@ihui/database'
import { newsStoryArchiveReportKey } from '../db/news-queries.js'
import type { AihotHotTopic } from './aihot-news.js'

export interface AihotStoryReport {
  id?: string | null
  title?: string | null
  summary?: string | null
  text?: string | null
  quote?: string | null
  source?: { name?: string | null; url?: string | null } | null
  attribution?: { name?: string | null; url?: string | null } | null
  links?: { original?: string | null; aihot?: string | null } | null
  publishedAt?: string | null
  createdAt?: string | null
}

export interface AihotStoryPayload {
  publicId: string
  title?: string | null
  status?: string | null
  sourceCount?: number | null
  reportCount?: number | null
  firstReportAt?: string | null
  latestAt?: string | null
  latest?: string | null
  digest?: string | null
  digestUpdatedAt?: string | null
  summary?: string | null
  excerpt?: string | null
  sourceNames?: string[] | null
  reports?: Array<AihotStoryReport> | null
  /** 以下为 AIHOT /api/site/stories/:id 提供的热点 2.0 富数据。 */
  timeline?: Array<AihotStoryReport> | null
  officialReports?: Array<AihotStoryReport> | null
  developments?: Array<{
    factId?: string | null
    title?: string | null
    firstReportAt?: string | null
    reportCount?: number | null
    representative?: AihotStoryReport | null
  }> | null
  whyHot?: {
    participants48h?: number | null
    newParticipants6h?: number | null
    recentReports24h?: number | null
    observationComplete?: boolean | null
    rank?: number | null
  } | null
  heat?: Array<{ hour?: string | null; heat?: number | null; participants?: number | null }> | null
  related?: Array<Record<string, unknown>> | null
  topics?: Array<{ slug?: string | null; name?: string | null }> | null
  mentions?: Array<{ href?: string | null; names?: string[] | null }> | null
}

export interface AihotHotRankingSnapshot {
  computedAt?: string | null
  windowHours?: number | null
  entries?: unknown
}

export type NewsReportKind = 'daily' | 'weekly' | 'monthly'

export interface AihotReportPayload {
  date?: string
  week?: string
  month?: string
  generatedAt?: string | null
  lead?: { title?: string | null; leadParagraph?: string | null } | null
  headline?: string | null
  overview?: string | null
  [key: string]: unknown
}

function clean(value: unknown, max: number): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string' || !value.trim()) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

export function reportPeriodOf(kind: NewsReportKind, report: AihotReportPayload): string {
  if (kind === 'daily') return clean(report.date, 32)
  if (kind === 'weekly') return clean(report.week, 32)
  return clean(report.month, 32)
}

export function reportSummaryOf(kind: NewsReportKind, report: AihotReportPayload): string {
  if (kind === 'daily') {
    const lead = report.lead ?? {}
    return [clean(lead.title, 200), clean(lead.leadParagraph, 500)].filter(Boolean).join('：')
  }
  return [clean(report.headline, 200), clean(report.overview, 500)].filter(Boolean).join('：')
}

export async function syncHotTopicsToDb(topics: AihotHotTopic[]): Promise<number> {
  if (topics.length === 0) return 0
  const now = new Date()
  const seen: string[] = []
  const rows = topics.map((topic) => {
    const storyId = (topic.storyPublicId || `item:${topic.id}`).slice(0, 64)
    seen.push(storyId)
    return {
      storyPublicId: storyId,
      externalItemId: topic.id ? String(topic.id).slice(0, 64) : null,
      rank: Number(topic.rank ?? 0) || 0,
      title: clean(topic.title, 300) || '未命名热点',
      summary: null as string | null,
      sourceName: clean(topic.source?.name, 120) || null,
      originalUrl:
        (topic.links?.original?.trim() || topic.links?.aihot?.trim() || null)?.slice(0, 1024) ??
        null,
      sourceCount: Math.max(0, Number(topic.sourceCount ?? 0) || 0),
      signalCount: Math.max(0, Number(topic.signalCount ?? 0) || 0),
      participantCount: Math.max(0, Number(topic.participantCount ?? 0) || 0),
      sourceNames: Array.isArray(topic.sourceNames)
        ? topic.sourceNames
            .filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
            .map((n) => n.slice(0, 120))
            .slice(0, 20)
        : [],
      latestAt: parseDate(topic.latestAt),
      fetchedAt: now,
      updatedAt: now,
    }
  })

  for (const row of rows) {
    await db
      .insert(newsHotTopics)
      .values(row)
      .onConflictDoUpdate({
        target: newsHotTopics.storyPublicId,
        set: {
          externalItemId: row.externalItemId,
          rank: row.rank,
          title: row.title,
          summary: row.summary,
          sourceName: row.sourceName,
          originalUrl: row.originalUrl,
          sourceCount: row.sourceCount,
          signalCount: row.signalCount,
          participantCount: row.participantCount,
          sourceNames: row.sourceNames,
          latestAt: row.latestAt,
          fetchedAt: now,
          updatedAt: now,
        },
      })
  }
  // 榜单只展示最新一轮，清理掉已经掉出榜单的旧事件，避免历史热点伪装成当前热点。
  await db.delete(newsHotTopics).where(notInArray(newsHotTopics.storyPublicId, seen))
  return rows.length
}

/** 事件详情回写：综述落到热点 summary，并把所有报道 id 对应站内文章挂到同一事件下。 */
export async function syncStoryToDb(story: AihotStoryPayload): Promise<void> {
  const storyId = clean(story.publicId, 64)
  if (!storyId) return
  const now = new Date()
  const digest = clean(story.digest, 6000) || null
  const storySourceNames = Array.isArray(story.sourceNames)
    ? story.sourceNames
        .filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
        .map((n) => n.slice(0, 120))
        .slice(0, 30)
    : []
  await db
    .update(newsHotTopics)
    .set({
      summary: digest,
      sourceCount: Math.max(0, Number(story.sourceCount ?? 0) || 0),
      latestAt: parseDate(story.latestAt),
      ...(storySourceNames.length > 0 ? { sourceNames: storySourceNames } : {}),
      updatedAt: now,
    })
    .where(eq(newsHotTopics.storyPublicId, storyId))
  const reportIdSet = new Set<string>()
  for (const r of story.reports ?? []) {
    const id = clean(r.id, 64)
    if (id) reportIdSet.add(id)
  }
  for (const r of story.timeline ?? []) {
    const id = clean(r.id, 64)
    if (id) reportIdSet.add(id)
  }
  for (const r of story.officialReports ?? []) {
    const id = clean(r.id, 64)
    if (id) reportIdSet.add(id)
  }
  for (const dev of story.developments ?? []) {
    const id = clean(dev.representative?.id, 64)
    if (id) reportIdSet.add(id)
  }
  const reportIds = Array.from(reportIdSet)
  if (reportIds.length > 0) {
    await db
      .update(newsArticles)
      .set({ storyPublicId: storyId, updatedAt: now })
      .where(inArray(newsArticles.externalId, reportIds))
  }
  // 事件完整报道时间线存入 news_reports(kind='story')，供独立事件详情页离线渲染；
  // 沿用现有表结构，避免新增数据库列与迁移成本。
  const reportKey = `story:${storyId}`.slice(0, 64)
  // 合并写：上游 v1 接口不带 site 富数据（developments/timeline/officialReports 等），
  // 若整包覆盖会把上一轮已存下的核心进展洗掉，导致事件页与资讯卡片「N 条进展」归零。
  const existingRows = await db
    .select({ payload: newsReports.payload })
    .from(newsReports)
    .where(eq(newsReports.reportKey, reportKey))
    .limit(1)
  const existingPayload =
    existingRows[0]?.payload && typeof existingRows[0].payload === 'object'
      ? (existingRows[0].payload as Record<string, unknown>)
      : {}
  const payload: Record<string, unknown> = {
    ...existingPayload,
    ...(story as unknown as Record<string, unknown>),
    publicId: storyId,
    reportCount: Math.max(0, Number(story.reportCount ?? 0) || 0, reportIds.length),
  }
  const row = {
    reportKey,
    kind: 'story',
    period: storyId.slice(0, 32),
    title: clean(story.title, 300) || '热点事件',
    summary: digest ? digest.slice(0, 4000) : null,
    payload,
    generatedAt: parseDate(story.latestAt),
    fetchedAt: now,
    updatedAt: now,
  }
  await db
    .insert(newsReports)
    .values(row)
    .onConflictDoUpdate({
      target: newsReports.reportKey,
      set: {
        title: row.title,
        summary: row.summary,
        payload: row.payload,
        generatedAt: row.generatedAt,
        fetchedAt: now,
        updatedAt: now,
      },
    })
}

/** 把热点榜富快照（热力值、涨跌、参与者、24h spark）落到 news_reports(kind='hot_ranking')。 */
export async function syncHotRankingToDb(
  snapshot: AihotHotRankingSnapshot | null | undefined,
): Promise<boolean> {
  if (!snapshot || !Array.isArray(snapshot.entries) || snapshot.entries.length === 0) return false
  const now = new Date()
  const computedAt = parseDate(snapshot.computedAt)
  const payload: Record<string, unknown> = {
    ...snapshot,
    computedAt: snapshot.computedAt ?? null,
    windowHours: Math.max(1, Number(snapshot.windowHours ?? 48) || 48),
    fetchedAt: now.toISOString(),
  }
  const row = {
    reportKey: 'hot_ranking:latest',
    kind: 'hot_ranking',
    period: 'latest',
    title: 'AI 热点榜 · 48 小时',
    summary: null,
    payload,
    generatedAt: computedAt,
    fetchedAt: now,
    updatedAt: now,
  }
  await db
    .insert(newsReports)
    .values(row)
    .onConflictDoUpdate({
      target: newsReports.reportKey,
      set: {
        title: row.title,
        summary: row.summary,
        payload: row.payload,
        generatedAt: row.generatedAt,
        fetchedAt: now,
        updatedAt: now,
      },
    })
  return true
}

export interface AihotStoryArchiveSnapshot {
  entries?: unknown[] | null
  page?: number | null
  pageCount?: number | null
  pageSize?: number | null
  total?: number | null
  latestAt?: string | null
}

/** 把 AIHOT 全量事件档案落到 news_reports(kind='story_archive')，供事件库检索/筛选/分页离线使用。 */
export async function syncStoryArchiveToDb(
  snapshot: AihotStoryArchiveSnapshot | null | undefined,
): Promise<boolean> {
  if (!snapshot || !Array.isArray(snapshot.entries) || snapshot.entries.length === 0) return false
  const now = new Date()
  const entries = snapshot.entries
  const payload: Record<string, unknown> = {
    entries,
    page: 1,
    pageCount:
      Math.max(1, Number(snapshot.pageCount ?? 0) || 0) ||
      Math.max(1, Math.ceil(entries.length / Math.max(1, Number(snapshot.pageSize ?? 30) || 30))),
    pageSize: Math.max(1, Number(snapshot.pageSize ?? 30) || 30),
    total: Math.max(entries.length, Number(snapshot.total ?? 0) || 0),
    latestAt: snapshot.latestAt ?? null,
    syncedAt: now.toISOString(),
  }
  const row = {
    reportKey: newsStoryArchiveReportKey(),
    kind: 'story_archive',
    period: 'latest',
    title: 'AI 事件库 · 全量档案',
    summary: `归档 ${entries.length} 个事件`,
    payload,
    generatedAt: parseDate(snapshot.latestAt),
    fetchedAt: now,
    updatedAt: now,
  }
  await db
    .insert(newsReports)
    .values(row)
    .onConflictDoUpdate({
      target: newsReports.reportKey,
      set: {
        title: row.title,
        summary: row.summary,
        payload: row.payload,
        generatedAt: row.generatedAt,
        fetchedAt: now,
        updatedAt: now,
      },
    })
  return true
}

/** 读取某类报告已落库的期号，供往期归档断点续补（重复同步不重复抓取）。 */
export async function existingReportPeriods(kind: NewsReportKind): Promise<Set<string>> {
  const rows = await db
    .select({ period: newsReports.period })
    .from(newsReports)
    .where(eq(newsReports.kind, kind))
  return new Set(rows.map((row) => String(row.period ?? '').trim()).filter(Boolean))
}

export async function syncReportToDb(
  kind: NewsReportKind,
  report: AihotReportPayload | null | undefined,
): Promise<boolean> {
  if (!report || typeof report !== 'object') return false
  const period = reportPeriodOf(kind, report)
  if (!period) return false
  const now = new Date()
  const reportKey = `${kind}:${period}`
  const titleMap: Record<NewsReportKind, string> = {
    daily: `AI 日报 · ${period}`,
    weekly: `AI 周报 · ${period}`,
    monthly: `AI 月报 · ${period}`,
  }
  const generatedAt = parseDate(report.generatedAt)
  const row = {
    reportKey,
    kind,
    period,
    title: titleMap[kind].slice(0, 300),
    summary: reportSummaryOf(kind, report).slice(0, 4000) || null,
    payload: report as unknown as Record<string, unknown>,
    generatedAt,
    fetchedAt: now,
    updatedAt: now,
  }
  await db
    .insert(newsReports)
    .values(row)
    .onConflictDoUpdate({
      target: newsReports.reportKey,
      set: {
        title: row.title,
        summary: row.summary,
        payload: row.payload,
        generatedAt: row.generatedAt,
        fetchedAt: now,
        updatedAt: now,
      },
    })
  return true
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
