// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { failureBriefPrompt, isFailureRun } from '../master-failure-brief'

/**
 * 「让它查这次为什么失败」的文案锁（2026-12-14）。
 *
 * 锁三条容易回退的口径：写明读日志、写明别重跑、长目标必须截断。
 */

describe('failureBriefPrompt', () => {
  it('把智能体、时间、目标、报错都写进去，并要求读日志', () => {
    const prompt = failureBriefPrompt({
      agentName: 'DevOps 工程师',
      run: {
        status: 'failed',
        goal: '数一下 dependencies 有多少条依赖',
        errorMessage: '子智能体没有产出结果：True',
        startedAt: '2026-12-14T06:29:00.000Z',
        createdAt: '2026-12-14T06:28:50.000Z',
      },
    })

    expect(prompt).toContain('DevOps 工程师')
    expect(prompt).toContain('数一下 dependencies 有多少条依赖')
    expect(prompt).toContain('子智能体没有产出结果：True')
    expect(prompt).toContain('日志')
    expect(prompt).toContain('别重跑')
  })

  it('没有报错就明说，不留空括号', () => {
    const prompt = failureBriefPrompt({
      agentName: '代码助手',
      run: {
        status: 'timeout',
        goal: '跑全量回归',
        errorMessage: null,
        startedAt: null,
        createdAt: '2026-12-14T06:00:00.000Z',
      },
    })

    expect(prompt).toContain('当时没有留下报错信息')
    expect(prompt).not.toContain('报错：；')
  })

  it('超长目标与报错都截断，不把整段粘贴撑进输入框', () => {
    const prompt = failureBriefPrompt({
      agentName: '代码助手',
      run: {
        status: 'failed',
        goal: '一'.repeat(400),
        errorMessage: '二'.repeat(400),
        startedAt: null,
        createdAt: '2026-12-14T06:00:00.000Z',
      },
    })

    expect(prompt).toContain('…')
    expect(prompt.length).toBeLessThan(420)
  })

  it('跑砸的状态集合认单 l 的 canceled，也认双 l 的 cancelled', () => {
    expect(isFailureRun('failed')).toBe(true)
    expect(isFailureRun('timeout')).toBe(true)
    expect(isFailureRun('canceled')).toBe(true)
    expect(isFailureRun('cancelled')).toBe(true)
    expect(isFailureRun('succeeded')).toBe(false)
    expect(isFailureRun('running')).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
