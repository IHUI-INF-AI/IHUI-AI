// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import type { MasterRunView } from '../view'
import {
  buildRunHierarchy,
  hierarchyChildrenOf,
  isHierarchyFinished,
  isMasterTaskNoise,
  latestHierarchyParent,
} from '../run-hierarchy'

function run(over: Partial<MasterRunView> & { id: string }): MasterRunView {
  return {
    definitionName: '代码助手',
    goal: '干一件事',
    status: 'succeeded',
    mode: 'single',
    createdAt: '2026-12-16T00:00:00.000Z',
    startedAt: null,
    endedAt: null,
    artifactCount: 0,
    errorMessage: null,
    ...over,
  }
}

describe('run-hierarchy', () => {
  it('过滤测试定义与 e2e 目标，不误伤正常任务', () => {
    expect(isMasterTaskNoise(run({ id: '1', definitionName: 'e2e_check' }))).toBe(true)
    expect(isMasterTaskNoise(run({ id: '2', goal: 'e2e-login 冒烟' }))).toBe(true)
    expect(isMasterTaskNoise(run({ id: '3', definitionName: '代码评审', goal: '检查登录' }))).toBe(false)
  })

  it('优先选在跑的总管派发父任务，否则取最近一条', () => {
    const done = run({ id: 'done', status: 'succeeded', metadata: { hierarchy: 'master' } })
    const active = run({ id: 'active', status: 'running', metadata: { masterSessionId: 's1' } })
    expect(latestHierarchyParent([done, active])?.id).toBe('active')
    expect(latestHierarchyParent([done])?.id).toBe('done')
    expect(latestHierarchyParent([run({ id: 'plain' })])).toBeNull()
  })

  it('子任务按对话任务序号再按创建时间排序', () => {
    const parent = run({ id: 'p', metadata: { hierarchy: 'master' } })
    const b = run({ id: 'b', parentRunId: 'p', metadata: { conversationTaskIndex: 2 } })
    const a = run({
      id: 'a',
      parentRunId: 'p',
      createdAt: '2026-12-16T00:00:01.000Z',
      metadata: { conversationTaskIndex: 1 },
    })
    const other = run({ id: 'x', parentRunId: 'other' })
    expect(hierarchyChildrenOf([b, other, a], parent).map((item) => item.id)).toEqual(['a', 'b'])
  })

  it('buildRunHierarchy 一次给出父任务与空步骤子任务列表', () => {
    const parent = run({ id: 'p', status: 'running', metadata: { hierarchy: 'master' } })
    const child = run({ id: 'c', parentRunId: 'p', metadata: { conversationTaskIndex: 1 } })
    const view = buildRunHierarchy([parent, child])
    expect(view?.parent.id).toBe('p')
    expect(view?.children).toHaveLength(1)
    expect(view?.children[0]?.steps).toEqual([])
  })

  it('父与子全部终态才算这组派发跑完，可收起记录', () => {
    const parent = run({ id: 'p', status: 'succeeded', metadata: { hierarchy: 'master' } })
    const doneChild = run({ id: 'c1', status: 'failed' })
    const activeChild = run({ id: 'c2', status: 'running' })
    expect(isHierarchyFinished({ parent, children: [{ run: doneChild, steps: [] }] })).toBe(true)
    expect(isHierarchyFinished({ parent, children: [{ run: activeChild, steps: [] }] })).toBe(false)
    expect(
      isHierarchyFinished({
        parent: run({ id: 'p2', status: 'running' }),
        children: [],
      }),
    ).toBe(false)
  })
})
