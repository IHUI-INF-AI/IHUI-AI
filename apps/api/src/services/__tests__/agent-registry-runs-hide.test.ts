// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 服务端永久收起任务组:只给终态 run 写 metadata 隐藏位。
 *
 * 不接真库,只验证:
 *  - 成功/失败都算终态,会写 `masterHiddenFromMyTasks=true`;
 *  - 运行中的 run 跳过,不能把正在跑的任务从前端藏掉;
 *  - 已经隐藏过的 run 仍计数,不重复更新;
 *  - 重复 id 只处理一次。
 */
import { describe, expect, it, vi } from 'vitest'

const { updateSets, mockSelectRows } = vi.hoisted(() => ({
  updateSets: [] as Array<Record<string, unknown>>,
  mockSelectRows: [] as Array<Record<string, unknown>>,
}))

vi.mock('../../db/index.js', () => ({
  db: {
    select: vi.fn(() => ({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve(mockSelectRows),
        }),
      }),
    })),
    update: vi.fn(() => ({
      set: (values: Record<string, unknown>) => {
        updateSets.push(values)
        return { where: () => Promise.resolve([]) }
      },
    })),
  },
}))

vi.mock('../agent-registry-service.js', () => ({
  canReadDefinition: vi.fn(),
}))

import { hideOwnerRuns } from '../agent-registry-runs-service.js'

const actor = {
  userId: 'user-1',
  roleId: 1,
}

describe('hideOwnerRuns', () => {
  it('只隐藏终态 run,运行中的跳过,已隐藏的不重复写', async () => {
    updateSets.length = 0
    mockSelectRows.length = 0
    mockSelectRows.push(
      {
        id: 'run-succeeded',
        status: 'succeeded',
        metadata: { masterSessionId: 'sess-1' },
        updatedAt: new Date('2026-11-29T00:00:00.000Z'),
      },
      {
        id: 'run-failed',
        status: 'failed',
        metadata: {},
        updatedAt: new Date('2026-11-29T00:00:00.000Z'),
      },
      {
        id: 'run-running',
        status: 'running',
        metadata: {},
        updatedAt: new Date('2026-11-29T00:00:00.000Z'),
      },
      {
        id: 'run-already-hidden',
        status: 'succeeded',
        metadata: { masterHiddenFromMyTasks: true },
        updatedAt: new Date('2026-11-29T00:00:00.000Z'),
      },
    )

    const result = await hideOwnerRuns(actor, [
      'run-succeeded',
      'run-failed',
      'run-running',
      'run-already-hidden',
      'run-succeeded',
    ])

    expect(result).toEqual({ hidden: 3, skipped: 1 })
    expect(updateSets).toHaveLength(2)
    expect(updateSets[0]?.metadata).toMatchObject({
      masterSessionId: 'sess-1',
      masterHiddenFromMyTasks: true,
    })
    expect(updateSets[1]?.metadata).toMatchObject({
      masterHiddenFromMyTasks: true,
    })
    expect(
      updateSets.every(
        (set) => typeof (set.metadata as Record<string, unknown>)?.masterHiddenAt === 'string',
      ),
    ).toBe(true)
  })

  it('没有 id 时不查库、不更新', async () => {
    updateSets.length = 0
    const result = await hideOwnerRuns(actor, [])
    expect(result).toEqual({ hidden: 0, skipped: 0 })
    expect(updateSets).toHaveLength(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
