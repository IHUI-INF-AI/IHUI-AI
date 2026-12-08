// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 工作项投影器单测(2026-11-30,个人智能体批次 0)。
//
// 只测纯函数:不连库、不连引擎。验的是四条纪律里能离线验的三条 ——
// 渠道折叠、标题截断、阶段/行动档映射、投影确定性(同一输入两次结果相等)、收件箱分组。

import { describe, expect, it } from 'vitest'
import type { WorkItem } from '@ihui/database'
import type { PanelTicket } from '../work-item-projector.js'
import {
  channelFromSource,
  groupInbox,
  projectPanelTicket,
  titleFromGoal,
} from '../work-item-projector.js'

function makeTicket(overrides: Partial<PanelTicket> = {}): PanelTicket {
  return {
    ticketId: 'ticket-1',
    sourceId: 'hub:web',
    scope: '把首页轮播间距改小',
    strength: 'explicit',
    createdAt: 1000,
    ownerUserId: 'user-1',
    stage: { stage: 'working' },
    sessionId: 'worker-ticket-1',
    directory: 'super-agent/user-1/ticket-1',
    assignment: null,
    report: null,
    attention: null,
    deliveryError: null,
    ended: null,
    inputs: [{ triggerId: 'trigger-1', text: '把首页轮播间距改小', fromPerson: true }],
    leaseLostAt: null,
    lostLeaseCount: 0,
    ...overrides,
  }
}

function makeRow(overrides: Partial<WorkItem> = {}): WorkItem {
  return {
    id: 'row-1',
    ownerUserId: 'user-1',
    ticketId: 'ticket-1',
    parentId: null,
    title: '把首页轮播间距改小',
    goal: '把首页轮播间距改小',
    stage: 'working',
    attention: null,
    channel: 'web',
    workspaceId: null,
    workspacePath: 'super-agent/user-1/ticket-1',
    executor: 'local',
    machineId: null,
    conversationId: 'worker-ticket-1',
    resultSummary: null,
    artifacts: [],
    unread: true,
    createdAt: new Date(1000),
    startedAt: null,
    endedAt: null,
    updatedAt: new Date(1000),
    ...overrides,
  }
}

describe('channelFromSource', () => {
  it('把入口来源串折叠成渠道档', () => {
    expect(channelFromSource('hub:web')).toBe('web')
    expect(channelFromSource('hub:mobile')).toBe('mobile')
    expect(channelFromSource('hub:desktop')).toBe('desktop')
    expect(channelFromSource('chat:abc')).toBe('im')
    expect(channelFromSource('im:group-1')).toBe('im')
    expect(channelFromSource('cron:job-1')).toBe('cron')
    expect(channelFromSource('github')).toBe('github')
  })

  it('认不出来的来源按 api 处理,不静默归到更像样的档位', () => {
    expect(channelFromSource('unknown-source')).toBe('api')
    expect(channelFromSource('')).toBe('api')
  })
})

describe('titleFromGoal', () => {
  it('去掉标题符/列表符/引用符/行内代码标记,取第一行', () => {
    expect(titleFromGoal('## 修复登录\n第二行内容')).toBe('修复登录')
    expect(titleFromGoal('- `chat.ts` 类型报错')).toBe('chat.ts 类型报错')
    expect(titleFromGoal('2. 补一条回归用例')).toBe('补一条回归用例')
  })

  it('超过 60 字截断并加省略号', () => {
    const long = '一'.repeat(80)
    const title = titleFromGoal(long)
    expect(title.length).toBe(61)
    expect(title.endsWith('…')).toBe(true)
  })

  it('空请求给占位标题,不返回空串', () => {
    expect(titleFromGoal('   \n  ')).toBe('未命名工作项')
  })
})

describe('projectPanelTicket', () => {
  it('person 阶段把 action 映射成 attention', () => {
    const row = projectPanelTicket(
      makeTicket({ stage: { stage: 'person', action: 'review' } }),
      2000,
    )
    expect(row.stage).toBe('person')
    expect(row.attention).toBe('review')
  })

  it('非 person 阶段没有 attention', () => {
    const row = projectPanelTicket(
      makeTicket({ stage: { stage: 'working', action: 'queued' } }),
      2000,
    )
    expect(row.stage).toBe('working')
    expect(row.attention).toBeNull()
  })

  it('结束的工单落 endedAt,取首次观察到结束的投影时刻', () => {
    const row = projectPanelTicket(
      makeTicket({
        stage: { stage: 'ended' },
        report: { state: 'ready', text: '已改完并通过 12 条回归' },
        ended: { by: 'executor', outcome: 'done' },
      }),
      2000,
    )
    expect(row.endedAt?.getTime()).toBe(2000)
    expect(row.resultSummary).toBe('已改完并通过 12 条回归')
  })

  it('同一输入两次投影逐字段相等(投影必须确定性)', () => {
    const ticket = makeTicket({ stage: { stage: 'person', action: 'answer' } })
    expect(projectPanelTicket(ticket, 2000)).toEqual(projectPanelTicket(ticket, 2000))
  })

  it('并单后 goal 取全部原始请求,不用 scope 冒充', () => {
    const row = projectPanelTicket(
      makeTicket({
        inputs: [
          { triggerId: 't1', text: '第一条请求', fromPerson: true },
          { triggerId: 't2', text: '第二条请求', fromPerson: true },
        ],
      }),
      2000,
    )
    expect(row.goal).toBe('第一条请求\n\n第二条请求')
  })

  it('批次 0 只落本地执行体,startedAt 保持空(没有真实执行器上报前不猜)', () => {
    const row = projectPanelTicket(makeTicket({ stage: { stage: 'working' } }), 2000)
    expect(row.executor).toBe('local')
    expect(row.machineId).toBeNull()
    expect(row.startedAt).toBeNull()
  })
})

describe('groupInbox', () => {
  it('四档与 TicketStage 一一对应,组内按创建时间倒序', () => {
    const rows = [
      makeRow({ id: 'a', stage: 'working', createdAt: new Date(1000) }),
      makeRow({ id: 'b', stage: 'person', attention: 'review', createdAt: new Date(3000) }),
      makeRow({ id: 'c', stage: 'ended', createdAt: new Date(2000) }),
      makeRow({ id: 'd', stage: 'idle', createdAt: new Date(500) }),
      makeRow({ id: 'e', stage: 'person', attention: 'answer', createdAt: new Date(4000) }),
    ]
    const view = groupInbox(rows)
    expect(view.needsPerson.map((r) => r.id)).toEqual(['e', 'b'])
    expect(view.working.map((r) => r.id)).toEqual(['a'])
    expect(view.idle.map((r) => r.id)).toEqual(['d'])
    expect(view.ended.map((r) => r.id)).toEqual(['c'])
    expect(view.counts).toEqual({
      needsPerson: 2,
      working: 1,
      idle: 1,
      ended: 1,
      unread: 4,
      total: 5,
    })
  })

  it('已读计数不把已结束的工单算进"未读"', () => {
    const view = groupInbox([
      makeRow({ id: 'a', stage: 'ended', unread: true }),
      makeRow({ id: 'b', stage: 'working', unread: false }),
    ])
    expect(view.counts.unread).toBe(0)
  })
})
