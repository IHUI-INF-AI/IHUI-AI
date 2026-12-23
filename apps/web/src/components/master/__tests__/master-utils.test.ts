// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  advanceReportWatermark,
  formatMasterWait,
  pickFinishedRunsSince,
  readReportWatermark,
} from '../master-utils'
import { masterStageText } from '@ihui/shared'
import type { MasterRunView } from '../master-types'

describe('masterStageText', () => {
  it('派活说成人话，并说明要等几分钟', () => {
    const text = masterStageText(['agent_ops'])
    expect(text).toContain('子智能体')
    expect(text).toContain('可能要几分钟')
    expect(text).not.toContain('agent_ops')
  })

  it('多个工具去重后按人类话术拼接', () => {
    expect(masterStageText(['agent_registry', 'agent_registry', 'master_memory'])).toBe(
      '正在查智能体注册表，正在翻我记住的东西…',
    )
  })

  it('没登记的工具保留原名，不静默吞掉', () => {
    expect(masterStageText(['some_new_tool'])).toContain('some_new_tool')
  })

  it('空工具列表说正在处理，不说空话', () => {
    expect(masterStageText([])).toBe('正在处理…')
    expect(masterStageText(undefined)).toBe('正在处理…')
  })

  it('只有 agent_ops 带等待提示，别的工具不吓人', () => {
    expect(masterStageText(['create_artifact'])).not.toContain('几分钟')
    expect(masterStageText(['create_artifact', 'agent_ops'])).toContain('几分钟')
  })
})

describe('formatMasterWait', () => {
  it('一分钟以内按秒说', () => {
    expect(formatMasterWait(0)).toBe('0 秒')
    expect(formatMasterWait(45)).toBe('45 秒')
    expect(formatMasterWait(59.8)).toBe('59 秒')
  })

  it('过了分钟按分秒说，整分钟不挂零头', () => {
    expect(formatMasterWait(60)).toBe('1 分')
    expect(formatMasterWait(95)).toBe('1 分 35 秒')
    expect(formatMasterWait(600)).toBe('10 分')
  })

  it('坏值返回空串，调用方不拼出半截括号', () => {
    expect(formatMasterWait(Number.NaN)).toBe('')
    expect(formatMasterWait(-1)).toBe('')
    expect(formatMasterWait(Number.POSITIVE_INFINITY)).toBe('')
  })
})

function fakeStorage(initial?: string) {
  const map = new Map<string, string>()
  if (initial !== undefined) map.set('k', initial)
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
    peek: () => map.get('k'),
  }
}

function runView(overrides: Partial<MasterRunView>): MasterRunView {
  return {
    id: 'r',
    definitionName: '写周报',
    goal: '写周报',
    status: 'succeeded',
    mode: 'single',
    parentRunId: null,
    createdAt: '2026-12-09T00:00:00.000Z',
    startedAt: '2026-12-09T00:00:00.000Z',
    endedAt: '2026-12-09T01:00:00.000Z',
    artifactCount: 0,
    errorMessage: null,
    ...overrides,
  }
}

describe('播报水位判据(会话消息条与全局轻通知共用)', () => {
  it('首访写基线,本轮不播报', () => {
    const storage = fakeStorage()
    expect(readReportWatermark(storage, 'k')).toBeNull()
    expect(storage.peek()).toBeTruthy()
  })

  it('坏值重置为当前时刻,不播报', () => {
    const storage = fakeStorage('not-a-date')
    expect(readReportWatermark(storage, 'k')).toBeNull()
    expect(Number.isFinite(Date.parse(storage.peek() ?? ''))).toBe(true)
  })

  it('只挑水位之后的顶层终态,新到旧排,子运行不播', () => {
    const since = Date.parse('2026-12-09T00:30:00.000Z')
    const runs = [
      runView({ id: 'old', endedAt: '2026-12-09T00:10:00.000Z' }),
      runView({ id: 'sub', parentRunId: 'p', endedAt: '2026-12-09T02:00:00.000Z' }),
      runView({ id: 'running', status: 'running', endedAt: null }),
      runView({ id: 'new1', endedAt: '2026-12-09T01:00:00.000Z' }),
      runView({ id: 'new2', status: 'failed', endedAt: '2026-12-09T02:00:00.000Z' }),
    ]
    expect(pickFinishedRunsSince(runs, since).map((r) => r.id)).toEqual(['new2', 'new1'])
  })

  it('推进水位到最近播报的 endedAt', () => {
    const storage = fakeStorage('2026-12-09T00:30:00.000Z')
    advanceReportWatermark(storage, 'k', '2026-12-09T02:00:00.000Z')
    expect(storage.peek()).toBe('2026-12-09T02:00:00.000Z')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
