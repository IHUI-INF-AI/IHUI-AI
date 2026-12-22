// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 额度重置监控服务（2026-12-21 立）。
 * 只读 news_reset_snapshots：统计与推算全部走 @ihui/shared/news 的纯函数（单一真相源）。
 */
import { eq } from 'drizzle-orm'
import { db } from '../db/index.js'
import { newsResetSnapshots } from '@ihui/database'
import {
  NEWS_RESET_PROVIDERS,
  buildNewsResetOverview,
  buildNewsResetStats,
  getNewsResetProviderMeta,
  isNewsResetEventConfirmed,
  isNewsResetEventPending,
  newsResetDayKey,
  normalizeNewsResetSnapshot,
  predictNextNewsReset,
  type NewsResetEvent,
  type NewsResetEventKind,
  type NewsResetOverview,
  type NewsResetPrediction,
  type NewsResetProviderId,
  type NewsResetSnapshot,
  type NewsResetStats,
  type NewsResetStatusKey,
} from '@ihui/shared/news'
import { isNewsResetSnapshotStale } from '../jobs/aihot-resets-sync.js'

export interface NewsResetDetailPayload {
  provider: NewsResetProviderId
  snapshot: NewsResetSnapshot
  stats: NewsResetStats
  prediction: NewsResetPrediction | null
  fetchedAt: string | null
  lastError: string | null
  stale: boolean
}

export interface NewsResetRecentPayload {
  provider: NewsResetProviderId
  historyFrom: string | null
  checkedAt: string | null
  fetchedAt: string | null
  stale: boolean
  events: NewsResetEvent[]
  activities: NewsResetSnapshot['activities']
}

export interface NewsResetFeedEntry {
  eventId: string
  provider: NewsResetProviderId
  providerLabel: string
  kind: NewsResetEventKind
  statusKey: NewsResetStatusKey
  title: string
  day: string | null
  time: string | null
  summary: string | null
}

type SnapshotRow = typeof newsResetSnapshots.$inferSelect

async function readAllRows(): Promise<SnapshotRow[]> {
  return db.select().from(newsResetSnapshots)
}

async function readProviderRow(provider: NewsResetProviderId): Promise<SnapshotRow | null> {
  const rows = await db
    .select()
    .from(newsResetSnapshots)
    .where(eq(newsResetSnapshots.provider, provider))
    .limit(1)
  return rows[0] ?? null
}

/** 五家总览：每家的 90 天统计、待生效预告、推算窗口与跨服务时间线。 */
export async function getNewsResetOverview(): Promise<NewsResetOverview> {
  const rows = await readAllRows()
  const mapped = rows.map((row) => ({
    provider: row.provider as NewsResetProviderId,
    snapshot: row.payload,
    fetchedAt: row.fetchedAt ? row.fetchedAt.toISOString() : null,
    lastError: row.lastError ?? null,
  }))
  return buildNewsResetOverview(mapped)
}

/** 单服务详情；不认识的 slug 或没有快照返回 null。 */
export async function getNewsResetDetail(providerSlug: unknown): Promise<NewsResetDetailPayload | null> {
  const meta = getNewsResetProviderMeta(providerSlug)
  if (!meta) return null
  const row = await readProviderRow(meta.id)
  if (!row) return null
  const snapshot = normalizeNewsResetSnapshot(row.payload)
  if (snapshot.events.length === 0 && snapshot.activities.length === 0 && !row.fetchedAt) return null
  return {
    provider: meta.id,
    snapshot,
    stats: buildNewsResetStats(snapshot.events),
    prediction: predictNextNewsReset(snapshot.events),
    fetchedAt: row.fetchedAt ? row.fetchedAt.toISOString() : null,
    lastError: row.lastError ?? null,
    stale: isNewsResetSnapshotStale(row.fetchedAt),
  }
}

/** 轮询用的近 7 天窗口：待生效预告 + 近 7 天事件与动态（体量远小于全量快照）。 */
export async function getNewsResetRecent(providerSlug: unknown): Promise<NewsResetRecentPayload | null> {
  const detail = await getNewsResetDetail(providerSlug)
  if (!detail) return null
  const nowMs = Date.now()
  const cutoffDay = newsResetDayKey(new Date(nowMs - 7 * 86_400_000).toISOString()) ?? ''
  const cutoffMs = nowMs - 7 * 86_400_000
  const events = detail.snapshot.events.filter((event) => {
    if (isNewsResetEventPending(event, nowMs)) return true
    if (event.day && cutoffDay && event.day >= cutoffDay) return true
    const stamp = event.updatedAt ?? event.confirmedAt ?? event.createdAt
    return Boolean(stamp && Date.parse(stamp) >= cutoffMs)
  })
  const activities = detail.snapshot.activities.filter(
    (item) => Boolean(item.publishedAt && Date.parse(item.publishedAt) >= cutoffMs),
  )
  return {
    provider: detail.provider,
    historyFrom: cutoffDay ? `${cutoffDay}T00:00:00+08:00` : null,
    checkedAt: detail.snapshot.checkedAt,
    fetchedAt: detail.fetchedAt,
    stale: detail.stale,
    events,
    activities,
  }
}

/** 全站重置订阅源条目：已确认事件 + 待生效预告，按归属日/时间倒序。 */
export async function listNewsResetFeedEntries(limit = 60): Promise<NewsResetFeedEntry[]> {
  const rows = await readAllRows()
  const byId = new Map(rows.map((row) => [row.provider, row]))
  const entries: NewsResetFeedEntry[] = []
  for (const meta of NEWS_RESET_PROVIDERS) {
    const row = byId.get(meta.id)
    if (!row) continue
    const snapshot = normalizeNewsResetSnapshot(row.payload)
    for (const event of snapshot.events) {
      const confirmed = isNewsResetEventConfirmed(event)
      const pending = isNewsResetEventPending(event, Date.now())
      if (!confirmed && !pending) continue
      const firstPost = event.posts[0]
      entries.push({
        eventId: event.id,
        provider: meta.id,
        providerLabel: meta.label,
        kind: event.kind,
        statusKey: event.statusKey,
        title: event.displayLabel ?? event.title ?? (event.kind === 'credit' ? '重置卡' : '额度重置'),
        day: event.day,
        time: event.confirmedAt ?? event.createdAt ?? event.schedule?.from ?? null,
        summary: firstPost?.text ?? firstPost?.originalText ?? event.confirmationBasis ?? null,
      })
    }
  }
  entries.sort(
    (a, b) => (b.day ?? '').localeCompare(a.day ?? '') || (b.time ?? '').localeCompare(a.time ?? ''),
  )
  return entries.slice(0, Math.max(1, Math.min(limit, 200)))
}