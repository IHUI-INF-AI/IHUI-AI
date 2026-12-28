// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi, beforeEach } from 'vitest'

const state = vi.hoisted(() => {
  const selectQueue: unknown[][] = []
  const updateCalls: unknown[] = []
  const chain: {
    from: ReturnType<typeof vi.fn>
    where: ReturnType<typeof vi.fn>
  } = {
    from: vi.fn(),
    where: vi.fn(),
  }
  chain.from.mockImplementation(() => chain)
  chain.where.mockImplementation(() => selectQueue.shift() ?? [])

  const select = vi.fn(() => chain)
  const updateWhere = vi.fn(() => ({ returning: vi.fn(() => []) }))
  const set = vi.fn((payload: unknown) => {
    updateCalls.push(payload)
    return { where: updateWhere }
  })
  const update = vi.fn(() => ({ set }))

  return { selectQueue, updateCalls, select, update, set, updateWhere }
})

vi.mock('../../db/index.js', () => ({
  db: {
    select: state.select,
    update: state.update,
  },
}))

vi.mock('@ihui/database', () => {
  const tables = new Proxy({} as Record<string, unknown>, {
    get: (cache, prop) =>
      (cache[prop as string] ??= new Proxy(
        {},
        {
          get: (columns, column) => {
            const record = columns as Record<string, unknown>
            record[column as string] ??= String(column)
            return record[column as string]
          },
        },
      )),
  })
  return tables
})

import { AI_APPS } from '../ai-world-catalog.js'
import { pruneAiWorldStaleData } from '../ai-world-sync.js'

function reset() {
  state.selectQueue.length = 0
  state.updateCalls.length = 0
  vi.clearAllMocks()
  const selectMock = state.select as unknown as {
    mockImplementation: (impl: () => unknown) => void
  }
  selectMock.mockImplementation(() => ({
    from: () => ({
      where: () => state.selectQueue.shift() ?? [],
    }),
  }))
}

describe('AI World prune 数据回退护栏', () => {
  beforeEach(reset)

  it('目录里没有的 source 不自动退役', async () => {
    state.selectQueue.push(
      [{ id: 'legacy-app', source: 'legacy-app', sourceUrl: 'https://legacy.example.com' }],
      [],
      [],
    )

    const result = await pruneAiWorldStaleData()

    expect(result).toEqual({ retiredApps: 0, retiredTools: 0, hiddenNews: 0 })
    expect(state.updateCalls).toHaveLength(0)
  })

  it('目录内 source 但 URL 换代时仍会退役旧行', async () => {
    const entry = AI_APPS[0]!
    state.selectQueue.push(
      [{ id: 'old-app', source: entry.source, sourceUrl: 'https://old.example.com' }],
      [],
      [],
    )

    const result = await pruneAiWorldStaleData()

    expect(result.retiredApps).toBe(1)
    expect(state.updateCalls).toHaveLength(1)
    expect(state.updateCalls[0]).toMatchObject({ status: 0 })
  })

  it('单次自动退役超过 20 条时整体跳过', async () => {
    const entry = AI_APPS[0]!
    const rows = Array.from({ length: 21 }, (_, index) => ({
      id: `stale-${index}`,
      source: entry.source,
      sourceUrl: `https://old-${index}.example.com`,
    }))
    state.selectQueue.push(rows, [], [])

    const result = await pruneAiWorldStaleData()

    expect(result.retiredApps).toBe(0)
    expect(state.updateCalls).toHaveLength(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
