// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工作流实例状态单一出口(第 26 笔收编)。
 *
 * 守的是什么:`WorkflowDetailScreen`(实例列表)与 `WorkflowInstanceDetailScreen`(实例详情)
 * 曾各自抄一份 `INST_STATUS_KEYS`(5 条 i18n 键)、`instBadgeBg`、`instBadgeFg`(各 6 行),
 * 三样都逐字相同。
 *
 * 这不是"两段长得像":状态徽章是同一套语义 —— 列表页与详情页对同一个 running 实例,
 * 颜色必须一模一样。抄两份时改一份,就会出现「列表里是琥珀色、点进去变橙」这种没人报的偏差,
 * 因为两边都不报错,只是长得不一样。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  INST_STATUS_KEYS,
  instBadgeBg,
  instBadgeFg,
  type WfInstanceStatus,
} from '../src/features/workflows/instance-status'

const SCREENS = [
  'src/features/workflows/WorkflowDetailScreen.tsx',
  'src/features/workflows/WorkflowInstanceDetailScreen.tsx',
]

const ALL: WfInstanceStatus[] = ['pending', 'running', 'completed', 'failed', 'cancelled']

/** 假 token 树:每个键都返回自己的路径,便于断言取的是哪一个档位 */
function fakeTk() {
  return {
    surface: { muted: 'surface.muted' },
    text: { secondary: 'text.secondary' },
    warning: {
      amberLight: 'warning.amberLight',
      amberText: 'warning.amberText',
      orangeLight: 'warning.orangeLight',
    },
    success: { light: 'success.light', deepText: 'success.deepText' },
    danger: { light: 'danger.light', DEFAULT: 'danger.DEFAULT' },
  } as never
}

describe('工作流实例状态单一出口', () => {
  it('两屏都不再自造状态键表与徽章配色', () => {
    for (const rel of SCREENS) {
      const src = readFileSync(resolve(__dirname, '..', rel), 'utf8')
      expect(src, `${rel} 应 import 出口`).toContain("from './instance-status'")
      expect(src, `${rel} 不应再定义 INST_STATUS_KEYS`).not.toMatch(/^const INST_STATUS_KEYS/m)
      expect(src, `${rel} 不应再定义 instBadgeBg/instBadgeFg`).not.toMatch(
        /^function instBadge(Bg|Fg)\(/m,
      )
    }
  })

  it('五个状态都有文案键,且两屏用的是同一份键', () => {
    for (const s of ALL) {
      expect(INST_STATUS_KEYS[s]).toMatch(/^workflowsPage\.status/)
    }
    expect(Object.keys(INST_STATUS_KEYS)).toHaveLength(5)
  })

  it('配色逐状态固定,列表页与详情页取到的是同一组 token', () => {
    const tk = fakeTk()
    const expected: Record<WfInstanceStatus, [string, string]> = {
      pending: ['surface.muted', 'text.secondary'],
      running: ['warning.amberLight', 'warning.amberText'],
      completed: ['success.light', 'success.deepText'],
      failed: ['danger.light', 'danger.DEFAULT'],
      cancelled: ['warning.orangeLight', 'warning.amberText'],
    }
    for (const s of ALL) {
      expect([instBadgeBg(tk, s), instBadgeFg(tk, s)]).toEqual(expected[s])
    }
  })

  it('未知状态不会返回 undefined 把徽章渲染成透明', () => {
    const tk = fakeTk()
    const weird = 'archived' as WfInstanceStatus
    expect(instBadgeBg(tk, weird)).toBe('warning.orangeLight')
    expect(instBadgeFg(tk, weird)).toBe('warning.amberText')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
