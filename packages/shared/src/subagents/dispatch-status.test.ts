// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * dispatch-status 单源的判据钉:十态全覆盖、终态/活跃与后端逐态一致、未知态回退。
 * 任一条被改掉(比如后端加了新状态而这里没跟)都会红,防止再漂移出第二张状态表。
 */
import { describe, expect, it } from 'vitest'
import {
  DISPATCH_ACTIVE_STATUSES,
  DISPATCH_STATUS_LABELS,
  DISPATCH_STATUS_TONES,
  DISPATCH_TERMINAL_STATUSES,
  dispatchStatusLabel,
  dispatchStatusTone,
  isDispatchActiveStatus,
  isDispatchTerminalStatus,
} from './dispatch-status'

const ALL_STATES = [
  'pending',
  'queued',
  'running',
  'paused',
  'completed',
  'failed',
  'cancelled',
  'interrupted',
  'preempted',
  'quota_exceeded',
]

describe('dispatch-status 单源', () => {
  it('十态全覆盖:文案表与色调表的键集合都等于后端 ExtendedDispatchStatus', () => {
    expect(Object.keys(DISPATCH_STATUS_LABELS).sort()).toEqual([...ALL_STATES].sort())
    expect(Object.keys(DISPATCH_STATUS_TONES).sort()).toEqual([...ALL_STATES].sort())
  })

  it('终态与后端 isTerminalDispatchStatus 逐态一致(completed/failed/cancelled/preempted/quota_exceeded)', () => {
    for (const s of ['completed', 'failed', 'cancelled', 'preempted', 'quota_exceeded']) {
      expect(isDispatchTerminalStatus(s), s).toBe(true)
    }
    for (const s of ['pending', 'queued', 'running', 'paused', 'interrupted']) {
      expect(isDispatchTerminalStatus(s), s).toBe(false)
    }
    expect([...DISPATCH_TERMINAL_STATUSES].sort()).toEqual(
      ['cancelled', 'completed', 'failed', 'preempted', 'quota_exceeded'].sort(),
    )
  })

  it('活跃只剩 pending/running(queued/interrupted 未终态但不占槽)', () => {
    expect(isDispatchActiveStatus('pending')).toBe(true)
    expect(isDispatchActiveStatus('running')).toBe(true)
    expect(isDispatchActiveStatus('queued')).toBe(false)
    expect(isDispatchActiveStatus('interrupted')).toBe(false)
    expect([...DISPATCH_ACTIVE_STATUSES].sort()).toEqual(['pending', 'running'].sort())
  })

  it('中文文案无空值,且 paused/queued 等扩展态不再是英文原字面量', () => {
    for (const s of ALL_STATES) {
      expect(
        DISPATCH_STATUS_LABELS[s as keyof typeof DISPATCH_STATUS_LABELS].length,
      ).toBeGreaterThan(0)
    }
    expect(dispatchStatusLabel('queued')).toBe('排队中')
    expect(dispatchStatusLabel('preempted')).toBe('被抢占')
    expect(dispatchStatusLabel('quota_exceeded')).toBe('配额超限')
  })

  it('未知态回退:label 原值、tone neutral(不猜语义,不抛)', () => {
    expect(dispatchStatusLabel('weird_new_state')).toBe('weird_new_state')
    expect(dispatchStatusTone('weird_new_state')).toBe('neutral')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
