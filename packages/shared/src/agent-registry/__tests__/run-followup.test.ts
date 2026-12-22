// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { buildRunFollowupText } from '../run-followup'

/**
 * 复盘指令（recap）回归锁。
 *
 * 两件事必须同时成立：
 *  1. 说清是哪一单、什么状态、用了多久、产出几件，让总管能接着复盘；
 *  2. 指令本身不能带记忆抽取的强标记词，否则 remember_master_turn 会把这段
 *     「请求复盘的话」当成一条长期记忆存进去，污染记忆库。
 */
const NEUTRAL_GOAL = '整理三季度销售数据并输出图表'

describe('buildRunFollowupText · recap', () => {
  it('写清任务、状态、用时和产物，并要求复盘而不是重新派单', () => {
    const text = buildRunFollowupText('recap', {
      runId: 'run-9',
      definitionName: '数据助手',
      goal: NEUTRAL_GOAL,
      status: 'succeeded',
      artifactCount: 2,
      startedAt: '2026-12-22T01:00:00.000Z',
      endedAt: '2026-12-22T01:02:35.000Z',
    })
    expect(text).toContain('数据助手')
    expect(text).toContain(NEUTRAL_GOAL)
    expect(text).toContain('已成功')
    expect(text).toContain('用时 2 分 35 秒')
    expect(text).toContain('产物 2 件')
    expect(text).toContain('请复盘')
    expect(text).toContain('不重新派单')
    expect(text).not.toContain('run-9')
  })

  it('状态缺省按「已结束」说，失败任务也能复盘', () => {
    const text = buildRunFollowupText('recap', {
      runId: 'run-10',
      definitionName: '代码助手',
      goal: '修登录按钮',
      status: 'failed',
      errorMessage: '工具超时',
    })
    expect(text).toContain('失败')
    expect(text).toContain('修登录按钮')
    expect(text).not.toContain('产物')
  })

  it('提示词自身不命中自动记忆的强标记词', () => {
    const markers = [
      '以后', '记住', '记得', '别忘了', '切记', '别', '不要再', '不要', '避免',
      '约定', '规范', '统一', '务必', '坑', '教训', '下次', '今后', '后续',
    ]
    const text = buildRunFollowupText('recap', {
      runId: 'run-11',
      definitionName: '数据助手',
      goal: NEUTRAL_GOAL,
      status: 'succeeded',
    })
    for (const marker of markers) {
      expect(text, `提示词不应包含强标记「${marker}」`).not.toContain(marker)
    }
    expect(text.length).toBeLessThan(500)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
