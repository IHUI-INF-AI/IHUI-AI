// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'

import { buildRoutineSchedule, ROUTINE_MAX_MEMBERS, ROUTINE_SCHEDULE_TIME } from '../index'

describe('buildRoutineSchedule', () => {
  it('只有一个新岗位时走单人派活，写清岗位职责与安全边界', () => {
    const payload = buildRoutineSchedule({
      teamName: '内容创作工作室',
      goal: '把账号从 0 做到能接单',
      members: [{ name: '账号运营', duty: '排发布节奏、写互动引导、复盘数据' }],
    })

    expect(payload).not.toBeNull()
    expect(payload!.dailyAt).toBe(ROUTINE_SCHEDULE_TIME)
    expect(payload!.title).toContain('内容创作工作室')
    expect(payload!.text).toContain(ROUTINE_SCHEDULE_TIME)
    expect(payload!.dispatchTo).toBe('账号运营')
    expect(payload!.mode).toBeUndefined()
    expect(payload!.agents).toBeUndefined()
    expect(payload!.task).toContain('排发布节奏')
    expect(payload!.task).toContain('把账号从 0 做到能接单')
    expect(payload!.task).toContain('对外发送')
  })

  it('多个新岗位走 parallel 一条工作流，每人带自己的岗位职责', () => {
    const payload = buildRoutineSchedule({
      teamName: '电商带货小组',
      goal: '把新品卖出去',
      members: [
        { name: '选品调研', duty: '按预算找能卖的商品' },
        { name: '卖点提炼', duty: '把参数翻成买家听得懂的好处' },
      ],
    })

    expect(payload).not.toBeNull()
    expect(payload!.mode).toBe('parallel')
    expect(payload!.dispatchTo).toBeUndefined()
    expect(payload!.agents).toEqual([
      { name: '选品调研', goal: '按预算找能卖的商品' },
      { name: '卖点提炼', goal: '把参数翻成买家听得懂的好处' },
    ])
    expect(payload!.task).toContain('把新品卖出去')
    expect(payload!.task).toContain('对外发送')
  })

  it('去重去空、最多 9 人，空职责给兜底说明', () => {
    const members = Array.from({ length: 12 }, (_, index) => ({
      name: `岗位${index + 1}`,
      duty: index === 0 ? '   ' : `职责${index + 1}`,
    }))
    const payload = buildRoutineSchedule({
      members: [{ name: ' 岗位1 ', duty: '   ' }, ...members],
    })

    expect(payload!.agents).toHaveLength(ROUTINE_MAX_MEMBERS)
    expect(payload!.agents![0]!.name).toBe('岗位1')
    expect(payload!.agents![0]!.goal).toContain('负责「岗位1」岗位的日常工作')
    expect(new Set(payload!.agents!.map((item) => item.name)).size).toBe(ROUTINE_MAX_MEMBERS)
  })

  it('空岗位返回 null；时间格式不对回落 09:00，合法时间补齐两位小时', () => {
    expect(buildRoutineSchedule({ members: [] })).toBeNull()
    expect(buildRoutineSchedule({ members: [{ name: '  ', duty: 'x' }] })).toBeNull()

    const fallback = buildRoutineSchedule({
      members: [{ name: '文案撰稿', duty: '写稿' }],
      time: '25:99',
    })
    expect(fallback!.dailyAt).toBe(ROUTINE_SCHEDULE_TIME)

    const early = buildRoutineSchedule({
      members: [{ name: '文案撰稿', duty: '写稿' }],
      time: '8:05',
    })
    expect(early!.dailyAt).toBe('08:05')
    expect(early!.title).toContain('每天 08:05 早班')
  })

  it('超长目标、团队名与任务按接口上限截断，安全边界仍保留', () => {
    const payload = buildRoutineSchedule({
      teamName: '很长的班组名字'.repeat(20),
      goal: '目标'.repeat(300),
      members: [
        { name: '岗位甲', duty: '职责'.repeat(400) },
        { name: '岗位乙', duty: '职责' },
      ],
    })

    expect(payload!.title.length).toBeLessThanOrEqual(80)
    expect(payload!.task.length).toBeLessThanOrEqual(500)
    expect(payload!.text.length).toBeLessThanOrEqual(2000)
    expect(payload!.task).toContain('对外发送')
  })
})
