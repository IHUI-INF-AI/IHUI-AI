// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 抖音本人账号的每日快照采集。
 *
 * 官方 CLI 没有历史接口，只能"此刻拉全量 → 按天存一行"。
 * 采集是串行翻页（最多 10 页 × 30 条），宁可慢也不并发打官方接口。
 * 未登录不写空快照：否则趋势图上会出现一条"作品归零"的假线。
 */
import {
  getAuthStatus,
  listMyVideos,
  type DouyinAuthStatus,
  type DouyinVideo,
} from './douyin-cli.js'
import {
  hasDouyinSnapshot,
  listDouyinSnapshots,
  upsertDouyinSnapshot,
} from '../db/douyin-workspace-queries.js'

const PAGE_SIZE = 30
const MAX_PAGES = 10

export interface DouyinSnapshotTotals {
  videoCount: number
  diggCount: number
  commentCount: number
  shareCount: number
  collectCount: number
}

export interface DouyinSnapshotView extends DouyinSnapshotTotals {
  snapshotDate: string
  capturedAt: string
}

export interface DouyinAnalyticsView {
  openId: string | null
  latest: DouyinSnapshotView | null
  series: DouyinSnapshotView[]
}

export function sumVideoStats(videos: ReadonlyArray<DouyinVideo>): DouyinSnapshotTotals {
  const totals: DouyinSnapshotTotals = {
    videoCount: videos.length,
    diggCount: 0,
    commentCount: 0,
    shareCount: 0,
    collectCount: 0,
  }
  for (const video of videos) {
    totals.diggCount += video.digg
    totals.commentCount += video.comment
    totals.shareCount += video.share
    totals.collectCount += video.collect
  }
  return totals
}

/** 以用户所在时区（默认上海）算"今天"，避免 UTC 跨日把同一天拆成两行。 */
export function shanghaiDate(offsetDays = 0): string {
  const stamp = Date.now() + offsetDays * 86_400_000
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date(stamp))
}

async function collectAllVideos(
  userId: string,
): Promise<{ videos: DouyinVideo[]; truncated: boolean }> {
  const videos: DouyinVideo[] = []
  let cursor: number | null = null
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await listMyVideos(userId, PAGE_SIZE, cursor)
    videos.push(...result.items)
    if (!result.hasMore || result.nextCursor === null || result.items.length === 0) {
      return { videos, truncated: false }
    }
    cursor = result.nextCursor
  }
  return { videos, truncated: true }
}

/** CLI 正常情况下都返回 open_id；缺失时按 IHUI 用户隔离占位，不能再让所有用户共用 `local`。 */
function snapshotOpenId(status: DouyinAuthStatus, userId: string): string {
  return status.openId || `local:${userId}`
}

async function writeSnapshot(
  userId: string,
  status: DouyinAuthStatus,
): Promise<DouyinSnapshotView | null> {
  const openId = snapshotOpenId(status, userId)
  const { videos } = await collectAllVideos(userId)
  const totals = sumVideoStats(videos)
  const snapshotDate = shanghaiDate()
  const row = await upsertDouyinSnapshot({ openId, snapshotDate, ...totals })
  return {
    snapshotDate: row.snapshotDate,
    capturedAt: row.capturedAt.toISOString(),
    videoCount: row.videoCount,
    diggCount: Number(row.diggCount),
    commentCount: Number(row.commentCount),
    shareCount: Number(row.shareCount),
    collectCount: Number(row.collectCount),
  }
}

const inFlight = new Map<string, Promise<DouyinSnapshotView | null>>()

function dedupe(userId: string, task: () => Promise<DouyinSnapshotView | null>) {
  const active = inFlight.get(userId)
  if (active) return active
  const promise = task().finally(() => {
    inFlight.delete(userId)
  })
  inFlight.set(userId, promise)
  return promise
}

/** 立即采集一次（不管今天是否已有）。同一用户的并发调用复用同一个 Promise。 */
export async function takeDouyinSnapshot(userId: string): Promise<DouyinSnapshotView | null> {
  return dedupe(userId, async () => {
    const status = await getAuthStatus(userId)
    if (!status.loggedIn) return null
    return writeSnapshot(userId, status)
  })
}

/** 今天已有快照就跳过；没有才采集。供页面首次打开与定时任务共用。 */
export async function ensureTodaySnapshot(userId: string): Promise<DouyinSnapshotView | null> {
  const status = await getAuthStatus(userId)
  if (!status.loggedIn) return null
  const openId = snapshotOpenId(status, userId)
  if (await hasDouyinSnapshot(openId, shanghaiDate())) return null
  return dedupe(userId, () => writeSnapshot(userId, status))
}

export async function getDouyinAnalytics(
  userId: string,
  days: number,
): Promise<DouyinAnalyticsView> {
  const status = await getAuthStatus(userId)
  if (!status.loggedIn) return { openId: null, latest: null, series: [] }
  const openId = snapshotOpenId(status, userId)
  const rows = await listDouyinSnapshots(openId, shanghaiDate(-(days - 1)))
  const series = rows.map((row) => ({
    snapshotDate: row.snapshotDate,
    capturedAt: row.capturedAt.toISOString(),
    videoCount: row.videoCount,
    diggCount: Number(row.diggCount),
    commentCount: Number(row.commentCount),
    shareCount: Number(row.shareCount),
    collectCount: Number(row.collectCount),
  }))
  return { openId, latest: series[0] ?? null, series }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
