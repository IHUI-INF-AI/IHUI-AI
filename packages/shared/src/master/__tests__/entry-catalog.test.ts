// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  MASTER_ENTRY_KEYS,
  MASTER_MORE_GROUPS,
  MASTER_PINNED_KEYS,
  MASTER_QUICK_LINK_KEYS,
  MASTER_SHEET_GROUPS,
} from '../entry-catalog'

/**
 * 总管入口目录单测（2026-12-27，入口唯一性收敛 P1-2）。
 *
 * 钉住三件事：
 *   ① 键全集无重复；两端清单里不允许出现未登记的键（写错 key 单测直接红）；
 *   ② Web「更多」三组恰好覆盖全部非驻留快捷入口，每个入口只归属一组；
 *   ③ 手机端「更多」五组覆盖除 artifacts 外的全部入口，顺序就是抽屉里的展示顺序。
 */
describe('@ihui/shared/master 总管入口目录', () => {
  it('键全集无重复，两端清单只引用已登记的键', () => {
    expect(new Set(MASTER_ENTRY_KEYS).size).toBe(MASTER_ENTRY_KEYS.length)
    const referenced = [
      ...MASTER_QUICK_LINK_KEYS,
      ...MASTER_PINNED_KEYS,
      ...MASTER_MORE_GROUPS.flatMap((group) => group.keys),
      ...MASTER_SHEET_GROUPS.flatMap((group) => group.keys),
    ]
    for (const key of referenced) {
      expect(MASTER_ENTRY_KEYS).toContain(key)
    }
  })

  it('Web 常驻四项都在快捷入口键表里，且顺序与快捷入口表一致', () => {
    const pinnedInOrder = MASTER_QUICK_LINK_KEYS.filter((key) =>
      (MASTER_PINNED_KEYS as readonly string[]).includes(key),
    )
    expect(pinnedInOrder).toEqual([...MASTER_PINNED_KEYS])
  })

  it('Web「更多」三组按团队与人手 → 智能体运营 → 运营与计划排列，恰好覆盖全部非驻留入口且无重复', () => {
    expect(MASTER_MORE_GROUPS.map((group) => group.labelKey)).toEqual([
      'groupTeam',
      'groupAgentOps',
      'groupOps',
    ])
    const grouped = MASTER_MORE_GROUPS.flatMap((group) => group.keys)
    expect(new Set(grouped).size).toBe(grouped.length)
    const pinned = new Set<string>(MASTER_PINNED_KEYS)
    const expected = MASTER_QUICK_LINK_KEYS.filter((key) => !pinned.has(key)).sort()
    expect([...grouped].sort()).toEqual(expected)
    for (const group of MASTER_MORE_GROUPS) {
      expect(group.keys.length).toBeGreaterThan(0)
    }
  })

  it('手机端「更多」五组按执行 → 一人公司 → 审批与体检 → 智能体运营 → 观察与设置排列，覆盖除当前对话产物外的全部入口且无重复', () => {
    expect(MASTER_SHEET_GROUPS.map((group) => group.labelKey)).toEqual([
      'groupExec',
      'groupOps',
      'groupReview',
      'groupAgentOps',
      'groupObserve',
    ])
    const grouped = MASTER_SHEET_GROUPS.flatMap((group) => group.keys)
    expect(new Set(grouped).size).toBe(grouped.length)
    // artifacts 只在 Web 常驻快捷条出现，手机端由对话区承载，不进抽屉（不是漏登）。
    const expected = MASTER_ENTRY_KEYS.filter((key) => key !== 'artifacts').sort()
    expect([...grouped].sort()).toEqual(expected)
    for (const group of MASTER_SHEET_GROUPS) {
      expect(group.keys.length).toBeGreaterThan(0)
    }
  })

  it('两端共有的「智能体运营」组是同一组键（2026-12-27 新增四页）', () => {
    const agentOpsKeys = ['subagents', 'orchestration', 'agentRuntime', 'agentTimeline']
    const webGroup = MASTER_MORE_GROUPS.find((group) => group.labelKey === 'groupAgentOps')
    const sheetGroup = MASTER_SHEET_GROUPS.find((group) => group.labelKey === 'groupAgentOps')
    expect(webGroup?.keys).toEqual(agentOpsKeys)
    expect(sheetGroup?.keys).toEqual(agentOpsKeys)
  })
})
