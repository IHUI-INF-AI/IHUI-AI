// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterEach, describe, expect, it } from 'vitest'
import type { Redis } from 'ioredis'
import { AI_WORLD_LEADERBOARD_SOURCE_IDS } from '@ihui/types'
import {
  getAuthoritativeLeaderboard,
  resetAuthoritativeLeaderboardCacheForTest,
} from '../src/jobs/authoritative-leaderboard.js'
import { AUTHORITATIVE_LEADERBOARD_SCHEMA_VERSION } from '../src/services/authoritative-leaderboard.js'

const SNAPSHOT_KEY = 'ihui:ai-world:authoritative:v1'
const STATE_KEY = 'ihui:ai-world:authoritative:state:v1'

function makeSnapshot() {
  return {
    schemaVersion: AUTHORITATIVE_LEADERBOARD_SCHEMA_VERSION,
    generatedAt: '2027-01-02T00:00:00.000Z',
    cross: [],
    boards: [{ id: 'demo' }],
    sources: AI_WORLD_LEADERBOARD_SOURCE_IDS.map((id) => ({ id })),
    refresh: {},
  }
}

function makeState(lastSuccessAt: string, finishedAt: string) {
  return JSON.stringify({
    status: 'success',
    trigger: 'startup',
    startedAt: finishedAt,
    finishedAt,
    durationMs: 1,
    lastSuccessAt,
    lastError: null,
    sources: {},
  })
}

describe('authoritative leaderboard 进程内快照缓存', () => {
  afterEach(() => {
    resetAuthoritativeLeaderboardCacheForTest()
  })

  it('刷新状态未变化时复用解析结果，状态变化后重新读取并解析快照', async () => {
    const map = new Map<string, string>()
    map.set(SNAPSHOT_KEY, JSON.stringify(makeSnapshot()))
    map.set(STATE_KEY, makeState('2027-01-02T00:00:00.000Z', '2027-01-02T00:00:01.000Z'))
    let snapshotReads = 0
    const redis = {
      get: async (key: string) => {
        if (key === SNAPSHOT_KEY) snapshotReads += 1
        return map.get(key) ?? null
      },
    } as unknown as Redis

    const first = await getAuthoritativeLeaderboard(redis)
    const second = await getAuthoritativeLeaderboard(redis)
    expect(first).toBe(second)
    expect(snapshotReads).toBe(1)

    map.set(STATE_KEY, makeState('2027-01-02T00:30:00.000Z', '2027-01-02T00:30:01.000Z'))
    const third = await getAuthoritativeLeaderboard(redis)
    expect(third).not.toBe(second)
    expect(snapshotReads).toBe(2)
  })
})
