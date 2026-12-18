// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 派单步骤时间轴判据(2026-12-07 立)。
 * 核心约束:只画数据面上真实存在的事件 —— 不编造状态变更时刻,时间非法的消息跳过。
 */
import { describe, expect, it } from 'vitest'

import type { AgentMessage } from '@ihui/shared/subagents'
import { buildTimelineEvents } from '../MasterDispatchTimeline'

const DISPATCH = {
  id: 'd-1',
  goal: '把首页改成三栏',
  createdAt: '2026-12-07T10:00:00.000Z',
}

function msg(
  partial: Partial<AgentMessage> & Pick<AgentMessage, 'id' | 'timestamp'>,
): AgentMessage {
  return {
    fromAgent: 'master',
    toAgent: 'coder',
    content: '内容',
    messageType: 'task',
    ...partial,
  }
}

describe('buildTimelineEvents', () => {
  it('派单创建事件在首位,且携带目标原文', () => {
    const events = buildTimelineEvents(
      DISPATCH,
      [msg({ id: 'm1', timestamp: '2026-12-07T10:01:00.000Z' })],
      '派单创建',
    )
    expect(events[0]).toMatchObject({
      kind: 'dispatch',
      title: '派单创建',
      detail: '把首页改成三栏',
    })
    expect(events).toHaveLength(2)
  })

  it('消息按时间升序排列,与入参顺序无关', () => {
    const events = buildTimelineEvents(DISPATCH, [
      msg({ id: 'late', timestamp: '2026-12-07T10:05:00.000Z' }),
      msg({ id: 'early', timestamp: '2026-12-07T10:02:00.000Z' }),
    ])
    expect(events.map((e) => e.id)).toEqual(['dispatch-d-1', 'early', 'late'])
  })

  it('时间戳缺失或非法的消息跳过,不冒充时刻', () => {
    const events = buildTimelineEvents(DISPATCH, [
      msg({ id: 'bad', timestamp: 'not-a-date' }),
      msg({ id: 'ok', timestamp: '2026-12-07T10:02:00.000Z' }),
    ])
    expect(events.map((e) => e.id)).toEqual(['dispatch-d-1', 'ok'])
  })

  it('派单 createdAt 非法时不画创建事件(宁缺勿造)', () => {
    const events = buildTimelineEvents({ ...DISPATCH, createdAt: 'broken' }, [
      msg({ id: 'ok', timestamp: '2026-12-07T10:02:00.000Z' }),
    ])
    expect(events.map((e) => e.id)).toEqual(['ok'])
  })

  it('消息类型逐态映射到事件 kind,主角写成「从 → 到」', () => {
    const events = buildTimelineEvents(DISPATCH, [
      msg({
        id: 'review-1',
        timestamp: '2026-12-07T10:03:00.000Z',
        fromAgent: 'coder',
        toAgent: 'reviewer',
        messageType: 'review',
      }),
    ])
    const review = events.find((e) => e.id === 'review-1')
    expect(review).toMatchObject({ kind: 'review', title: 'coder → reviewer' })
  })

  it('同一时刻保持入参顺序(稳定排序)', () => {
    const at = '2026-12-07T10:04:00.000Z'
    const events = buildTimelineEvents(DISPATCH, [
      msg({ id: 'a', timestamp: at }),
      msg({ id: 'b', timestamp: at }),
    ])
    expect(events.map((e) => e.id)).toEqual(['dispatch-d-1', 'a', 'b'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
