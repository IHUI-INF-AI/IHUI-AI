// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import type { MasterRunView } from '@ihui/shared'

import {
  collectHierarchyIds,
  countTaskStats,
  filterTaskRuns,
  groupTaskRuns,
  sortTaskRuns,
  taskTitle,
} from '../web-master-tasks-model'

function run(id: string, status: string, goal = `任务 ${id}`): MasterRunView {
  return {
    id,
    definitionName: '数据助手',
    goal,
    status,
    mode: 'single',
    createdAt: `2026-12-22T0${id.slice(-1)}:00:00.000Z`,
    artifactCount: 0,
    errorMessage: null,
  } as MasterRunView
}

const t = ((key: string) => key) as (key: string) => string

describe('web-master-tasks-model 纯函数', () => {
  it('排序：在跑优先，其余按创建时间从新到旧', () => {
    const runs = [run('a-1', 'succeeded'), run('a-2', 'running'), run('a-3', 'failed')]
    expect(sortTaskRuns(runs).map((r) => r.id)).toEqual(['a-2', 'a-3', 'a-1'])
  })

  it('统计五档与总数', () => {
    const stats = countTaskStats([
      run('a-1', 'queued'),
      run('a-2', 'blocked'),
      run('a-3', 'succeeded'),
      run('a-4', 'failed'),
      run('a-5', 'timeout'),
    ])
    expect(stats).toEqual({
      running: 1,
      blocked: 1,
      succeeded: 1,
      failed: 1,
      endedOther: 1,
      total: 5,
    })
  })

  it('筛选：剔除层级内子任务，按状态组与关键词过滤', () => {
    const runs = [run('a-1', 'running', '整理销售数据'), run('a-2', 'failed', '写周报')]
    const hierarchyIds = collectHierarchyIds({
      parent: { id: 'a-9' },
      children: [{ run: { id: 'a-1' } }],
    } as never)
    expect(hierarchyIds.has('a-1')).toBe(true)
    expect(
      filterTaskRuns({ sorted: runs, hierarchyIds, statusGroup: null, trimmedQuery: '' }).map(
        (r) => r.id,
      ),
    ).toEqual(['a-2'])
    expect(
      filterTaskRuns({
        sorted: runs,
        hierarchyIds: new Set(),
        statusGroup: 'failed',
        trimmedQuery: '周报',
      }).map((r) => r.id),
    ).toEqual(['a-2'])
    const allStatuses = [
      run('b-1', 'queued'),
      run('b-2', 'running'),
      run('b-3', 'paused'),
      run('b-4', 'blocked'),
      run('b-5', 'failed'),
      run('b-6', 'succeeded'),
    ]
    expect(
      filterTaskRuns({
        sorted: allStatuses,
        hierarchyIds: new Set(),
        statusGroup: 'active',
        trimmedQuery: '',
      }).map((r) => r.id),
    ).toEqual(['b-1', 'b-2', 'b-3', 'b-4'])
  })

  it('分组：固定为受阻 / 在跑 / 失败 / 成功 / 其他结束五组', () => {
    const groups = groupTaskRuns([run('a-1', 'blocked'), run('a-2', 'queued')], t)
    expect(groups.map((g) => g.key)).toEqual([
      'blocked',
      'running',
      'failed',
      'succeeded',
      'endedOther',
    ])
    expect(groups[0]!.runs.map((r) => r.id)).toEqual(['a-1'])
    expect(groups[1]!.runs.map((r) => r.id)).toEqual(['a-2'])
  })

  it('标题只取首行并截到 42 字', () => {
    expect(taskTitle('第一行\n第二行', '兜底')).toBe('第一行')
    expect(taskTitle('', '兜底')).toBe('兜底')
    expect(taskTitle('一'.repeat(50), '')).toBe(`${'一'.repeat(42)}…`)
  })
})
