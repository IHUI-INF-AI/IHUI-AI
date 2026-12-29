// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { RADIUS_ROLES, RADIUS_STEPS } from '@ihui/design-tokens'
import {
  CHECKBOX_BORDER_WIDTH_PX,
  CHECKBOX_BOX_PX,
  CHECKBOX_HIT_SLOP_PX,
  CHECKBOX_MARK_PX,
  CHECKBOX_RADIUS_TIER,
} from '../checkbox-spec'

const repo = (p: string) => resolve(__dirname, '../../../../../' + p)

describe('checkbox-spec 勾选框跨端唯一规格', () => {
  it('几何档唯一且与设计令牌一致', () => {
    expect(CHECKBOX_BOX_PX).toBe(16)
    expect(CHECKBOX_MARK_PX).toBe(12)
    expect(CHECKBOX_RADIUS_TIER).toBe('md')
    expect(RADIUS_ROLES.control).toBe(CHECKBOX_RADIUS_TIER)
    expect(RADIUS_STEPS[CHECKBOX_RADIUS_TIER]).toBe(6)
    expect(CHECKBOX_BORDER_WIDTH_PX).toBe(1)
    expect(CHECKBOX_HIT_SLOP_PX).toBe(8)
  })

  it('Web Checkbox 消费共享规格，不再手写 16/12/6/1 的类名字面值', () => {
    const src = readFileSync(repo('packages/ui-react/src/components/checkbox.tsx'), 'utf8')
    expect(src).toContain('@ihui/shared/ui/checkbox-spec')
    for (const key of [
      'CHECKBOX_BOX_PX',
      'CHECKBOX_MARK_PX',
      'CHECKBOX_RADIUS_TIER',
      'CHECKBOX_BORDER_WIDTH_PX',
    ]) {
      expect(src).toContain(key)
    }
    expect(src).not.toContain("'peer h-4 w-4 shrink-0 rounded-md border ")
    expect(src).not.toContain('<Check className="h-3 w-3"')
  })

  it('RN / 小程序 Checkbox 消费同一共享规格', () => {
    const src = readFileSync(repo('packages/ui-native/src/checkbox.tsx'), 'utf8')
    expect(src).toContain('@ihui/shared/ui/checkbox-spec')
    for (const key of [
      'CHECKBOX_BOX_PX',
      'CHECKBOX_MARK_PX',
      'CHECKBOX_BORDER_WIDTH_PX',
      'CHECKBOX_HIT_SLOP_PX',
    ]) {
      expect(src).toContain(key)
    }
    expect(src).not.toContain('boxSize = rnSpacing.lg')
    expect(src).not.toContain('markSize = rnSpacing.md')
    expect(src).not.toContain('hitSlop = 8')
  })
})
