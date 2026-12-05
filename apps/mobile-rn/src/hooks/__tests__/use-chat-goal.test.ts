// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'
import type { GoalUpdateEvent } from '@ihui/api-client'

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(), setItem: vi.fn() },
}))

import { applyGoalFrame, type ChatGoal } from '../use-chat-goal'

const base: ChatGoal = {
  id: 'goal-1',
  text: '把三端目标卡对齐',
  status: 'active',
  progress: 40,
  blockers: ['缺服务端账本'],
  createdAt: 1_000,
  updatedAt: 2_000,
}

function frame(patch: Partial<GoalUpdateEvent>): GoalUpdateEvent {
  return { sessionId: 's1', status: 'active', ...patch }
}

describe('applyGoalFrame', () => {
  it('cleared 单帧清空(幂等)', () => {
    expect(applyGoalFrame(base, frame({ status: 'cleared' }))).toBeNull()
    expect(applyGoalFrame(null, frame({ status: 'cleared' }))).toBeNull()
  })

  it('未知档原样不动,不折成 active', () => {
    const prev = { ...base }
    const next = applyGoalFrame(prev, frame({ status: 'impossible' as GoalUpdateEvent['status'] }))
    expect(next).toBe(prev)
  })

  it('同目标继续:保留端内 progress/blockers,覆盖服务端计量', () => {
    const next = applyGoalFrame(
      base,
      frame({ status: 'paused', elapsedMs: 9_000, tokenUsage: 120, updatedAt: 1_700_000_000 }),
    )
    expect(next).toMatchObject({
      text: base.text,
      status: 'paused',
      progress: 40,
      blockers: base.blockers,
      elapsedMs: 9_000,
      tokenUsage: 120,
      updatedAt: 1_700_000_000_000,
    })
  })

  it('换目标按帧新建:progress/blockers 归零,不凭空造旧进度', () => {
    const next = applyGoalFrame(base, frame({ objective: '新目标', status: 'blocked' }))
    expect(next).toMatchObject({
      text: '新目标',
      status: 'blocked',
      progress: 0,
      blockers: [],
    })
  })

  it('本地没有目标时按帧新建(别的端先 /goal 也能看见)', () => {
    const next = applyGoalFrame(null, frame({ objective: '别的端设的目标' }))
    expect(next?.text).toBe('别的端设的目标')
    expect(next?.status).toBe('active')
  })
})
