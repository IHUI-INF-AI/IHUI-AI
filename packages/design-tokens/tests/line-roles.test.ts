// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 线型语义层(line-roles.ts)契约锁:7 线型 ↔ 7 颜色角色 ↔ RN tokens.line 三张表逐档同值。
// 立因:页面层只回答线的用途后,"用途→颜色"与"RN line→stroke"都是普通对象字面量,
// 没有任何守门在算它们是否还一一对应 —— 这条测试把两张表钉在一起,漂移即红。
import { describe, expect, it } from 'vitest'

import {
  LINE_PURPOSES,
  LINE_ROLES,
  PAGE_LINE_ROLES,
  lineClass,
  lineTokenPath,
} from '../src/line-roles.js'
import { rnDarkTokens, rnLightTokens, rnTokens } from '../src/rn-tokens.js'

/** 线型 → RN tokens.line 键(连字符角色转驼峰:container-strong → containerStrong)。 */
const RN_KEY: Record<keyof typeof LINE_ROLES, string> = {
  divider: 'divider',
  container: 'container',
  'container-strong': 'containerStrong',
  inverse: 'inverse',
  focus: 'focus',
  selected: 'selected',
  danger: 'danger',
}

describe('线型语义层 line-roles.ts(页面层唯一句柄)', () => {
  it('7 个线型 = 5 个用途 + container-strong 变体 + inverse 上下文', () => {
    expect(PAGE_LINE_ROLES).toEqual([
      'divider',
      'container',
      'container-strong',
      'inverse',
      'focus',
      'selected',
      'danger',
    ])
    expect([...LINE_PURPOSES]).toEqual(['divider', 'container', 'focus', 'selected', 'danger'])
  })

  it('每个线型都指向 7 个 stroke 颜色角色之一(页面不选色)', () => {
    const ROLE_SET = new Set([
      'subtle',
      'default',
      'strong',
      'inverse',
      'focus',
      'selected',
      'danger',
    ])
    for (const role of PAGE_LINE_ROLES) {
      expect(ROLE_SET.has(LINE_ROLES[role].color)).toBe(true)
    }
  })

  it('lineClass / lineTokenPath 覆盖全部线型', () => {
    for (const role of PAGE_LINE_ROLES) {
      expect(lineClass(role)).toBe(`border-line-${role}`)
      expect(lineTokenPath(role)).toBe(`line.${RN_KEY[role]}`)
    }
  })

  it('RN 三张表的 line 逐档等于同表 stroke(改 stroke 必须同步 line)', () => {
    const tables = [
      ['rnTokens', rnTokens],
      ['rnLightTokens', rnLightTokens],
      ['rnDarkTokens', rnDarkTokens],
    ] as const
    for (const [name, table] of tables) {
      for (const role of PAGE_LINE_ROLES) {
        const rnKey = RN_KEY[role] as keyof typeof table.line
        const color = LINE_ROLES[role].color as keyof typeof table.stroke
        expect(table.line[rnKey], `${name}.line.${rnKey} 应等于 ${name}.stroke.${color}`).toBe(
          table.stroke[color],
        )
      }
      expect(Object.keys(table.line).sort()).toEqual(Object.values(RN_KEY).sort())
    }
  })
})
