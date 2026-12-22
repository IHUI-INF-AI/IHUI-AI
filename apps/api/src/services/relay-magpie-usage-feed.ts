// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Magpie 用量账本删除指令 feed（第 215 批）：
 * - 删除指令 `{id, seq}` 独立落 `usage-feed.jsonl`，保留 30 天，游标跨调用/重启可继续读取；
 * - feed 有稳定 id：游标绑定 feed id，feed 丢失或被替换时返回 `cursor_reset`；
 * - 游标时间早于保留窗口内最早删除记录时返回 `cursor_expired`。
 */
import { createHash, randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { libraryConfigPath } from './relay-library-paths.js'

export const USAGE_FEED_RETENTION_MS = 30 * 24 * 60 * 60 * 1000

export interface UsageFeedTombstone {
  id: string
  seq: number
  /** 首次被观察到删除的时间（epoch ms） */
  deletedAt: number
}

export interface UsageFeedState {
  feedId: string
  tombstones: UsageFeedTombstone[]
  /** 被 30 天保留窗口过滤掉的历史条数 */
  expiredCount: number
  oldestDeletedAt: number | null
  /** 已被压缩/滑出窗口的最大删除时间；游标早于该时间视为 cursor_expired */
  prunedBefore: number | null
  /** 本次读取时被判过期（尚未压缩）记录里的最大删除时间 */
  expiredBefore: number | null
}

export function usageFeedFilePath(env: NodeJS.ProcessEnv = process.env): string {
  const override = String(env.RELAY_MAGPIE_USAGE_FEED_FILE ?? '').trim()
  return override || join(dirname(libraryConfigPath()), 'usage-feed.jsonl')
}

export function usageFeedMetaFilePath(feedPath: string): string {
  return `${feedPath}.meta.json`
}

interface FeedMeta {
  id: string
  prunedBefore: number | null
}

async function readFeedMeta(metaPath: string): Promise<FeedMeta | null> {
  try {
    const raw = await readFile(metaPath, 'utf8')
    const parsed = JSON.parse(raw) as { id?: unknown; prunedBefore?: unknown }
    if (typeof parsed.id === 'string' && parsed.id.startsWith('f_')) {
      return {
        id: parsed.id,
        prunedBefore:
          typeof parsed.prunedBefore === 'number' && Number.isFinite(parsed.prunedBefore)
            ? parsed.prunedBefore
            : null,
      }
    }
  } catch {
    /* 首次创建或损坏：重建 */
  }
  return null
}

async function writeFeedMeta(metaPath: string, meta: FeedMeta): Promise<void> {
  await mkdir(dirname(metaPath), { recursive: true }).catch(() => {})
  await writeFile(
    metaPath,
    JSON.stringify({ id: meta.id, createdAt: Date.now(), prunedBefore: meta.prunedBefore }),
    'utf8',
  ).catch(() => {})
}

async function ensureFeedId(feedPath: string): Promise<FeedMeta> {
  const metaPath = usageFeedMetaFilePath(feedPath)
  const existing = await readFeedMeta(metaPath)
  if (existing) return existing
  const meta: FeedMeta = { id: `f_${randomBytes(12).toString('hex')}`, prunedBefore: null }
  await writeFeedMeta(metaPath, meta)
  return meta
}

function parseLines(raw: string): UsageFeedTombstone[] {
  const out: UsageFeedTombstone[] = []
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue
    try {
      const obj = JSON.parse(line) as Record<string, unknown>
      if (typeof obj.id !== 'string' || !obj.id) continue
      if (typeof obj.seq !== 'number' || !Number.isFinite(obj.seq)) continue
      if (typeof obj.at !== 'number' || !Number.isFinite(obj.at)) continue
      out.push({ id: obj.id, seq: Math.trunc(obj.seq), deletedAt: obj.at })
    } catch {
      /* 损坏行跳过，不把解析失败当成功 */
    }
  }
  return out
}

/** 读取 feed（过滤 30 天外记录并按 id 去重保留最大 seq / 最早删除时间），可选就地压缩。 */
export async function readUsageFeed(feedPath: string, now = Date.now()): Promise<UsageFeedState> {
  const meta = await ensureFeedId(feedPath)
  let raw = ''
  try {
    raw = await readFile(feedPath, 'utf8')
  } catch {
    raw = ''
  }
  const parsed = parseLines(raw)
  const byId = new Map<string, UsageFeedTombstone>()
  const expired = new Map<string, number>()
  for (const item of parsed) {
    if (now - item.deletedAt > USAGE_FEED_RETENTION_MS) {
      expired.set(item.id, Math.max(expired.get(item.id) ?? 0, item.deletedAt))
      continue
    }
    expired.delete(item.id)
    const prev = byId.get(item.id)
    if (!prev) byId.set(item.id, item)
    else {
      byId.set(item.id, {
        id: item.id,
        seq: Math.max(prev.seq, item.seq),
        deletedAt: Math.min(prev.deletedAt, item.deletedAt),
      })
    }
  }
  const tombstones = [...byId.values()].sort(
    (a, b) => a.deletedAt - b.deletedAt || a.id.localeCompare(b.id),
  )
  const expiredTimes = [...expired.values()]
  return {
    feedId: meta.id,
    tombstones,
    expiredCount: expired.size,
    oldestDeletedAt: tombstones.length > 0 ? tombstones[0]!.deletedAt : null,
    prunedBefore: meta.prunedBefore,
    expiredBefore: expiredTimes.length > 0 ? Math.max(...expiredTimes) : null,
  }
}

/**
 * 把当前账本推导出的删除指令同步进 feed：新 id 追加；已有 id 且 seq 增大追加更新行。
 * 返回写入后的 feed 状态。追加失败不影响调用方主流程（返回内存态）。
 */
export async function syncUsageFeedTombstones(
  feedPath: string,
  deletions: Array<{ id: string; seq: number }>,
  now = Date.now(),
): Promise<UsageFeedState> {
  const state = await readUsageFeed(feedPath, now)
  const existing = new Map(state.tombstones.map((t) => [t.id, t]))
  const appended: UsageFeedTombstone[] = []
  for (const item of deletions) {
    const prev = existing.get(item.id)
    if (prev && prev.seq >= item.seq) continue
    appended.push({ id: item.id, seq: item.seq, deletedAt: prev?.deletedAt ?? now })
  }
  if (appended.length === 0) return state
  await mkdir(dirname(feedPath), { recursive: true }).catch(() => {})
  const lines = appended.map((t) => JSON.stringify({ id: t.id, seq: t.seq, at: t.deletedAt })).join('\n')
  try {
    await writeFile(feedPath, `${lines}\n`, { flag: 'a', encoding: 'utf8' })
  } catch {
    return state
  }
  // 有记录滑出 30 天窗口时顺手压缩，避免 feed 无限增长
  let prunedBefore = state.prunedBefore
  if (state.expiredCount > 0) {
    await compactUsageFeed(feedPath, now)
    const meta = await readFeedMeta(usageFeedMetaFilePath(feedPath))
    if (meta) prunedBefore = meta.prunedBefore
  }
  const merged = new Map(existing)
  for (const t of appended) merged.set(t.id, t)
  const tombstones = [...merged.values()].sort(
    (a, b) => a.deletedAt - b.deletedAt || a.id.localeCompare(b.id),
  )
  return { ...state, tombstones, prunedBefore }
}

/** 游标绑定校验：旧游标带 feed id 且与当前 feed 不一致 → cursor_reset。 */
export function usageFeedToken(feedId: string): string {
  return createHash('sha256').update(feedId).digest('hex').slice(0, 12)
}

/** 压缩 feed：只保留保留窗口内记录（去重后重写，原子替换）。返回保留条数。 */
export async function compactUsageFeed(feedPath: string, now = Date.now()): Promise<number> {
  const state = await readUsageFeed(feedPath, now)
  const tmp = `${feedPath}.tmp-${process.pid}`
  let compacted = false
  try {
    const lines = state.tombstones
      .map((t) => JSON.stringify({ id: t.id, seq: t.seq, at: t.deletedAt }))
      .join('\n')
    await writeFile(tmp, lines ? `${lines}\n` : '', 'utf8')
    await rename(tmp, feedPath)
    compacted = true
  } catch {
    /* 压缩失败不阻塞读取 */
  }
  if (compacted) {
    const metaPath = usageFeedMetaFilePath(feedPath)
    const meta = await ensureFeedId(feedPath)
    const candidates = [meta.prunedBefore, state.expiredBefore].filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v),
    )
    const prunedBefore = candidates.length > 0 ? Math.max(...candidates) : null
    await writeFeedMeta(metaPath, { id: meta.id, prunedBefore })
  }
  return state.tombstones.length
}

export const __test__ = { parseLines }