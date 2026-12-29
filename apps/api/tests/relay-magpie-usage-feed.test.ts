// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  USAGE_FEED_RETENTION_MS,
  compactUsageFeed,
  readUsageFeed,
  syncUsageFeedTombstones,
  usageFeedFilePath,
  usageFeedToken,
} from '../src/services/relay-magpie-usage-feed.js'
import {
  assertUsageCursorFeedWindow,
  encodeUsageCursor,
  resolveUsageCursor,
} from '../src/services/relay-magpie-usage.js'

const dirs: string[] = []
async function tempFeed(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'ihui-usage-feed-'))
  dirs.push(dir)
  return join(dir, 'usage-feed.jsonl')
}

afterEach(async () => {
  for (const d of dirs.splice(0)) await rm(d, { recursive: true, force: true })
})

describe('Magpie 用量 feed 删除指令', () => {
  it('路径支持环境变量覆盖，默认落在 library 配置目录', () => {
    expect(usageFeedFilePath({ RELAY_MAGPIE_USAGE_FEED_FILE: '/tmp/x.jsonl' })).toBe('/tmp/x.jsonl')
    expect(usageFeedFilePath({})).toMatch(/usage-feed\.jsonl$/)
  })

  it('同步幂等：同一删除指令不重复追加，seq 增大时更新保留最早删除时间', async () => {
    const feed = await tempFeed()
    const now = Date.UTC(2026, 11, 22, 10, 0, 0)
    const first = await syncUsageFeedTombstones(feed, [{ id: 'u_a', seq: 1 }], now)
    expect(first.tombstones).toEqual([{ id: 'u_a', seq: 1, deletedAt: now }])
    const second = await syncUsageFeedTombstones(feed, [{ id: 'u_a', seq: 1 }], now + 1000)
    expect(second.tombstones).toEqual([{ id: 'u_a', seq: 1, deletedAt: now }])
    const third = await syncUsageFeedTombstones(feed, [{ id: 'u_a', seq: 3 }], now + 2000)
    expect(third.tombstones).toEqual([{ id: 'u_a', seq: 3, deletedAt: now }])
    expect(third.feedId).toBe(first.feedId)
  })

  it('30 天外记录读取时过期，压缩后文件只留保留窗口内记录', async () => {
    const feed = await tempFeed()
    const now = Date.UTC(2026, 11, 22, 10, 0, 0)
    await syncUsageFeedTombstones(feed, [{ id: 'u_old', seq: 1 }], now - USAGE_FEED_RETENTION_MS - 1)
    await syncUsageFeedTombstones(feed, [{ id: 'u_new', seq: 2 }], now - 1000)
    const state = await readUsageFeed(feed, now)
    expect(state.tombstones.map((t) => t.id)).toEqual(['u_new'])
    expect(state.expiredCount).toBe(1)
    expect(await compactUsageFeed(feed, now)).toBe(1)
    const after = await readUsageFeed(feed, now)
    expect(after.tombstones.map((t) => t.id)).toEqual(['u_new'])
    expect(after.expiredCount).toBe(0)
  })

  it('同步新增删除指令时若存在过期记录会自动压缩 feed', async () => {
    const feed = await tempFeed()
    const now = Date.UTC(2026, 11, 22, 10, 0, 0)
    await syncUsageFeedTombstones(feed, [{ id: 'u_old', seq: 1 }], now - USAGE_FEED_RETENTION_MS - 1)
    const before = await readUsageFeed(feed, now)
    expect(before.expiredCount).toBe(1)
    await syncUsageFeedTombstones(feed, [{ id: 'u_new', seq: 2 }], now)
    const after = await readUsageFeed(feed, now)
    expect(after.expiredCount).toBe(0)
    expect(after.tombstones.map((t) => t.id)).toEqual(['u_new'])
  })

  it('损坏行跳过且 feed 缺失时自动重建 id', async () => {
    const feed = await tempFeed()
    const now = Date.UTC(2026, 11, 22, 10, 0, 0)
    const first = await readUsageFeed(feed, now)
    expect(first.feedId).toMatch(/^f_[0-9a-f]{24}$/)
    await writeFile(feed, 'not-json\n{"id":"u_x","seq":2,"at":"bad"}\n', 'utf8')
    const state = await readUsageFeed(feed, now)
    expect(state.tombstones).toEqual([])
    expect(state.feedId).toBe(first.feedId)
  })

  it('压缩记录 prunedBefore，早于该时间的游标返回 cursor_expired', async () => {
    const feed = await tempFeed()
    const now = Date.UTC(2026, 11, 22, 10, 0, 0)
    const expiredAt = now - USAGE_FEED_RETENTION_MS - 1000
    await syncUsageFeedTombstones(feed, [{ id: 'u_old', seq: 1 }], expiredAt)
    expect((await readUsageFeed(feed, now)).prunedBefore).toBeNull()
    await compactUsageFeed(feed, now)
    const state = await readUsageFeed(feed, now)
    expect(state.prunedBefore).toBe(expiredAt)
    const cursor = resolveUsageCursor('start', {}, now, state.feedId)
    const oldCursor = { ...cursor, mode: 'after' as const, at: expiredAt - 1 }
    expect(() => assertUsageCursorFeedWindow(oldCursor, state.prunedBefore)).toThrow(/已过期/)
    expect(() => assertUsageCursorFeedWindow({ ...oldCursor, at: now }, state.prunedBefore)).not.toThrow()
  })

  it('游标绑定 feed id：换 feed 返回 cursor_reset，新游标携带 feed 令牌', () => {
    const now = Date.UTC(2026, 11, 22, 10, 0, 0)
    const start = resolveUsageCursor('start', {}, now, 'f_aaa')
    expect(start.feedToken).toBe(usageFeedToken('f_aaa'))
    const encoded = encodeUsageCursor({
      v: 1,
      f: '',
      t: '2026-12-22T00:00:00.000Z',
      i: '',
      at: now,
      snap: new Date(now).toISOString(),
      k: usageFeedToken('f_aaa'),
    })
    expect(resolveUsageCursor(encoded, {}, now + 1000, 'f_aaa').mode).toBe('after')
    expect(() => resolveUsageCursor(encoded, {}, now + 1000, 'f_bbb')).toThrow(
      /feed 已重置/,
    )
  })
})