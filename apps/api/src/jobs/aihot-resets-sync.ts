// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 额度重置快照同步（2026-12-21 立，对标 AIHOT 五家重置日历并超越）。
 *
 * 五个服务（codex / antigravity / claude / grok-bot / minimax）各一行快照落 news_reset_snapshots：
 * - 每轮先读 /<provider>-resets/recent（7 天窗口，体量小）；
 * - 快照超过 6 小时（或无快照）则读全量 /<provider>-resets 做底；
 * - 遇到 429/503/566/567 立即停手整轮，不再打剩余服务，保留上次成功快照并记录 last_error；
 * - 合并口径：事件按 id 去重、recent 覆盖 full；动态按 id 去重，最多留 200 条。
 */
import { Agent, fetch as undiciFetch } from 'undici'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.js'
import { newsResetSnapshots } from '@ihui/database'
import {
  NEWS_RESET_PROVIDERS,
  compareResetEventsDesc,
  normalizeNewsResetSnapshot,
  newsResetDayKey,
  type NewsResetProviderId,
  type NewsResetSnapshot,
} from '@ihui/shared/news'
import {
  aihotCooldownState,
  assertAihotNotCoolingDown,
  isAihotCoolingDown,
  noteAihotRateLimitStatus,
} from './aihot-rate-gate.js'

const AIHOT_API_BASE = (process.env.AIHOT_API_BASE ?? 'https://aihot.news/api/v1').replace(/\/$/, '')
const AIHOT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'
const aihotDispatcher = new Agent({ connect: { timeout: 12_000 }, keepAliveTimeout: 60_000 })

/** 全量快照刷新间隔：6 小时。其余轮次只读 recent（体量小、友好于上游配额）。 */
const FULL_REFRESH_MS = 6 * 3600_000
/** 单轮最多请求数 = 5 个服务 × 1 次。超限/封禁状态码按上游约定识别。 */
const RATE_LIMIT_STATUSES = new Set([429, 503, 566, 567])

export class AihotResetFetchError extends Error {
  readonly status: number
  readonly rateLimited: boolean

  constructor(status: number, path: string) {
    super(`AIHOT ${path} HTTP ${status}`)
    this.name = 'AihotResetFetchError'
    this.status = status
    this.rateLimited = RATE_LIMIT_STATUSES.has(status)
  }
}

async function fetchResetSnapshot(
  provider: NewsResetProviderId,
  kind: 'full' | 'recent',
): Promise<unknown> {
  // 与资讯同步共用限流闸门：资讯那边刚撞过 566/567 时，这里一次请求都不再发。
  assertAihotNotCoolingDown()
  const path = `/${provider}-resets${kind === 'recent' ? '/recent' : ''}`
  const res = await undiciFetch(`${AIHOT_API_BASE}${path}`, {
    headers: { 'User-Agent': AIHOT_UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(12_000),
    dispatcher: aihotDispatcher,
  })
  if (!res.ok) {
    noteAihotRateLimitStatus(res.status, res.headers.get('retry-after'), path)
    throw new AihotResetFetchError(res.status, path)
  }
  return res.json()
}

/**
 * 把 recent 窗口合并进已有全量快照：
 * - 事件按 id 去重（recent 覆盖旧值），按归属日倒序重排；
 * - 动态按 id 去重（新的在前，最多 200 条）；
 * - historyFrom 取更早的值，checkedAt/today 取最新值。
 */
export function mergeNewsResetSnapshots(
  previous: NewsResetSnapshot | null,
  incoming: NewsResetSnapshot,
  opts: { recent: boolean },
): NewsResetSnapshot {
  if (!previous || !opts.recent) return incoming
  const eventsById = new Map(previous.events.map((event) => [event.id, event]))
  for (const event of incoming.events) eventsById.set(event.id, event)
  const events = Array.from(eventsById.values()).sort(compareResetEventsDesc)

  const activitiesById = new Map(previous.activities.map((item) => [item.id, item]))
  for (const item of incoming.activities) activitiesById.set(item.id, item)
  const activities = Array.from(activitiesById.values())
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
    .slice(0, 200)

  const earliest = (a: string | null, b: string | null): string | null => {
    if (!a) return b
    if (!b) return a
    return a <= b ? a : b
  }

  return {
    schemaVersion: incoming.schemaVersion ?? previous.schemaVersion,
    timezone: incoming.timezone ?? previous.timezone,
    today: incoming.today ?? previous.today,
    checkedAt: incoming.checkedAt ?? previous.checkedAt,
    historyFrom: earliest(previous.historyFrom, incoming.historyFrom),
    events,
    activities,
    monitor: incoming.monitor ?? previous.monitor,
  }
}

export interface AihotResetsSyncResult {
  updated: number
  skipped: number
  failed: number
  blocked: boolean
  errors: string[]
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

export async function syncAihotResets(
  opts: { forceFull?: boolean } = {},
): Promise<AihotResetsSyncResult> {
  const now = new Date()
  const result: AihotResetsSyncResult = { updated: 0, skipped: 0, failed: 0, blocked: false, errors: [] }

  if (isAihotCoolingDown()) {
    result.blocked = true
    result.skipped = NEWS_RESET_PROVIDERS.length
    result.errors.push(`cooldown: ${aihotCooldownState().reason || 'AIHOT 限流冷却中'}`)
    return result
  }

  for (const meta of NEWS_RESET_PROVIDERS) {
    if (result.blocked) {
      result.skipped += 1
      continue
    }
    const existing = await db
      .select()
      .from(newsResetSnapshots)
      .where(eq(newsResetSnapshots.provider, meta.id))
      .limit(1)
    const row = existing[0]
    const staleFull =
      !row ||
      !row.fullFetchedAt ||
      now.getTime() - row.fullFetchedAt.getTime() > FULL_REFRESH_MS ||
      !row.payload
    const kind: 'full' | 'recent' = opts.forceFull || staleFull ? 'full' : 'recent'

    try {
      const raw = await fetchResetSnapshot(meta.id, kind)
      const incoming = normalizeNewsResetSnapshot(raw)
      const previous = row?.payload ? normalizeNewsResetSnapshot(row.payload) : null
      // 全量快照拉回空数据且本地已有历史时，不拿空快照覆盖历史（上游偶发空响应保护）。
      if (kind === 'full' && incoming.events.length === 0 && (previous?.events.length ?? 0) > 0) {
        throw new Error('上游返回空快照，已保留上次成功数据')
      }
      const merged = mergeNewsResetSnapshots(previous, incoming, { recent: kind === 'recent' })
      const checkedAtDate = merged.checkedAt ? new Date(merged.checkedAt) : null
      const fullFetchedAt = kind === 'full' ? now : (row?.fullFetchedAt ?? null)
      await db
        .insert(newsResetSnapshots)
        .values({
          provider: meta.id,
          payload: merged,
          fullFetchedAt,
          sourceCheckedAt: checkedAtDate,
          fetchedAt: now,
          lastAttemptAt: now,
          lastError: null,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: newsResetSnapshots.provider,
          set: {
            payload: merged,
            fullFetchedAt,
            sourceCheckedAt: checkedAtDate,
            fetchedAt: now,
            lastAttemptAt: now,
            lastError: null,
            updatedAt: now,
          },
        })
      result.updated += 1
    } catch (err) {
      result.failed += 1
      const message = errorText(err).slice(0, 300)
      result.errors.push(`${meta.id}: ${message}`)
      if (err instanceof AihotResetFetchError && err.rateLimited) result.blocked = true
      // 失败只动 last_attempt_at / last_error，不动上一次成功快照。
      try {
        await db
          .insert(newsResetSnapshots)
          .values({
            provider: meta.id,
            payload: row?.payload ?? {},
            fullFetchedAt: row?.fullFetchedAt ?? null,
            sourceCheckedAt: row?.sourceCheckedAt ?? null,
            fetchedAt: row?.fetchedAt ?? now,
            lastAttemptAt: now,
            lastError: message,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: newsResetSnapshots.provider,
            set: { lastAttemptAt: now, lastError: message, updatedAt: now },
          })
      } catch {
        /* 记录失败状态本身失败不影响主流程 */
      }
    }
  }
  return result
}

/** 供路由判断快照是否过期（> 3 小时视为陈旧，仍展示但提示数据时间）。 */
export function isNewsResetSnapshotStale(fetchedAt: Date | null, nowMs: number = Date.now()): boolean {
  return !fetchedAt || nowMs - fetchedAt.getTime() > 3 * 3600_000
}

/** 北京时间「今天」日键（测试/展示共用）。 */
export function newsResetTodayKey(nowMs: number = Date.now()): string {
  return newsResetDayKey(new Date(nowMs).toISOString()) ?? ''
}