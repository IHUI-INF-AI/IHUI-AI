// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'

import { ALWAYS_ON_INTERVAL_MINUTES, ALWAYS_ON_MAX_MEMBERS, buildAlwaysOnSchedule } from '../index'

describe('buildAlwaysOnSchedule', () => {
  it('只有一个新岗位时走单人常驻派活：7×24 无钟点、立刻开首轮、写清岗位职责与安全边界', () => {
    const payload = buildAlwaysOnSchedule({
      teamName: '内容创作工作室',
      goal: '把账号从 0 做到能接单',
      members: [{ name: '账号运营', duty: '排发布节奏、写互动引导、复盘数据' }],
    })

    expect(payload).not.toBeNull()
    expect(payload!.everyMinutes).toBe(ALWAYS_ON_INTERVAL_MINUTES)
    expect(payload!.startNow).toBe(true)
    expect(payload!.title).toContain('7×24 常驻运转')
    expect(payload!.title).toContain('内容创作工作室')
    expect(payload!.text).toContain('7×24')
    expect(payload!.text).not.toContain('09:00')
    expect((payload as { dailyAt?: string }).dailyAt).toBeUndefined()
    expect(payload!.dispatchTo).toBe('账号运营')
    expect(payload!.mode).toBeUndefined()
    expect(payload!.agents).toBeUndefined()
    expect(payload!.task).toContain('排发布节奏')
    expect(payload!.task).toContain('把账号从 0 做到能接单')
    expect(payload!.task).toContain('上一轮')
    expect(payload!.task).toContain('对外发送')
  })

  it('多个新岗位走 team 两轮协作一条常驻工作流，每人带职责、目标与 7×24 值班约束', () => {
    const payload = buildAlwaysOnSchedule({
      teamName: '电商带货小组',
      goal: '把新品卖出去',
      members: [
        { name: '选品调研', duty: '按预算找能卖的商品' },
        { name: '卖点提炼', duty: '把参数翻成买家听得懂的好处' },
      ],
    })

    expect(payload).not.toBeNull()
    expect(payload!.everyMinutes).toBe(ALWAYS_ON_INTERVAL_MINUTES)
    expect(payload!.startNow).toBe(true)
    expect(payload!.mode).toBe('team')
    expect(payload!.maxRounds).toBe(2)
    expect(payload!.dispatchTo).toBeUndefined()
    expect(payload!.agents?.map((item) => item.name)).toEqual(['选品调研', '卖点提炼'])
    for (const agent of payload!.agents ?? []) {
      expect(agent.goal).toContain('7×24 常驻值班')
      expect(agent.goal).toContain('把新品卖出去')
      expect(agent.goal).toContain('不要凑数')
      expect(agent.goal).toContain('对外发送')
    }
    expect(payload!.agents![0]!.goal).toContain('按预算找能卖的商品')
    expect(payload!.task).toContain('把新品卖出去')
    expect(payload!.task).toContain('7×24 常驻值班')
    expect(payload!.task).toContain('上一轮汇总')
    expect(payload!.task).toContain('两轮研讨')
    expect(payload!.task).toContain('对外发送')
  })

  it('去重去空、最多 9 人，空职责给兜底说明', () => {
    const members = Array.from({ length: 12 }, (_, index) => ({
      name: `岗位${index + 1}`,
      duty: index === 0 ? '   ' : `职责${index + 1}`,
    }))
    const payload = buildAlwaysOnSchedule({
      members: [{ name: ' 岗位1 ', duty: '   ' }, ...members],
    })

    expect(payload!.agents).toHaveLength(ALWAYS_ON_MAX_MEMBERS)
    expect(payload!.agents![0]!.name).toBe('岗位1')
    expect(payload!.agents![0]!.goal).toContain('负责「岗位1」岗位的日常工作')
    expect(new Set(payload!.agents!.map((item) => item.name)).size).toBe(ALWAYS_ON_MAX_MEMBERS)
  })

  it('空岗位返回 null；标题与说明不绑任何钟点', () => {
    expect(buildAlwaysOnSchedule({ members: [] })).toBeNull()
    expect(buildAlwaysOnSchedule({ members: [{ name: '  ', duty: 'x' }] })).toBeNull()

    const fallback = buildAlwaysOnSchedule({
      members: [{ name: '文案撰稿', duty: '写稿' }],
    })
    expect(fallback!.title.startsWith('7×24 常驻运转')).toBe(true)
    expect(fallback!.text).toContain('全天候')
    expect(fallback!.text).toContain('5 分钟')
    expect(JSON.stringify(fallback)).not.toContain('09:00')
  })

  it('超长目标、团队名与职责按接口上限截断，安全边界仍保留', () => {
    const payload = buildAlwaysOnSchedule({
      teamName: '很长的班组名字'.repeat(20),
      goal: '目标'.repeat(300),
      members: [
        { name: '岗位甲', duty: '职责'.repeat(400) },
        { name: '岗位乙', duty: '职责' },
      ],
    })

    expect(payload!.title.length).toBeLessThanOrEqual(80)
    expect(payload!.task.length).toBeLessThanOrEqual(500)
    expect(payload!.text.length).toBeLessThanOrEqual(500)
    expect(payload!.task).toContain('对外发送')
    for (const agent of payload!.agents ?? []) {
      expect(agent.goal.length).toBeLessThanOrEqual(4000)
      expect(agent.goal).toContain('对外发送')
    }
  })
})
