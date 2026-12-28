// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


// 描边 7 线型单层化回归锁(2026-12-19 定稿)。
// 立因:全端只保留一套描边词汇(line-*);这里钉住「契约表 = tokens.css 变量名 = RN tokens.line 键」
// 三者同源,且第二套颜色角色表(stroke.*)不得回潮。
import { describe, expect, it } from 'vitest'
import {
  LINE_PURPOSES,
  LINE_ROLES,
  PAGE_LINE_ROLES,
  lineClass,
  lineTokenPath,
} from '../src/line-roles.js'
import { rnDarkTokens, rnLightTokens, rnTokens } from '../src/rn-tokens.js'
import { STROKE_WIDTH } from '../src/stroke.js'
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
describe('描边 7 线型 line-roles.ts(全端唯一描边词汇)', () => {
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
  it('每个线型直接指向同名 --color-line-* 变量(不再有第二套颜色角色)', () => {
    for (const role of PAGE_LINE_ROLES) {
      expect(LINE_ROLES[role]).toBe(`--color-line-${role}`)
    }
  })
  it('lineClass / lineTokenPath 覆盖全部线型', () => {
    for (const role of PAGE_LINE_ROLES) {
      expect(lineClass(role)).toBe(`border-line-${role}`)
      expect(lineTokenPath(role)).toBe(`line.${RN_KEY[role]}`)
    }
  })
  it('RN 三张表只保留 line 表(不再有 stroke 第二套表),键集合与线型一一对应', () => {
    const tables = [
      ['rnTokens', rnTokens],
      ['rnLightTokens', rnLightTokens],
      ['rnDarkTokens', rnDarkTokens],
    ] as const
    for (const [name, table] of tables) {
      expect(Object.keys(table.line).sort(), `${name}.line 键集合`).toEqual(
        Object.values(RN_KEY).sort(),
      )
      expect('stroke' in table, `${name} 不得回潮第二套 stroke 表`).toBe(false)
      for (const role of PAGE_LINE_ROLES) {
        const rnKey = RN_KEY[role] as keyof typeof table.line
        expect(table.line[rnKey], `${name}.line.${rnKey} 应可被 RN 解析`).toMatch(
          /^(#[0-9a-fA-F]{6}|rgba?\()/,
        )
      }
    }
  })
  it('亮/暗两档 7 线型逐档不同(暗色档确实覆盖,不是抄亮色)', () => {
    for (const role of PAGE_LINE_ROLES) {
      const rnKey = RN_KEY[role] as keyof typeof rnLightTokens.line
      expect(rnDarkTokens.line[rnKey]).not.toBe(rnLightTokens.line[rnKey])
    }
  })
  it('宽度三档单源:默认 1px / focus 2px / 发丝分隔 0.5px', () => {
    expect(STROKE_WIDTH).toEqual({ hairline: 0.5, base: 1, emphasis: 2 })
  })
})
