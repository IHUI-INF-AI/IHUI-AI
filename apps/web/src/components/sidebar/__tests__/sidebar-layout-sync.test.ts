// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  applySidebarLayoutPatch,
  diffSidebarLayout,
  hasSidebarLayoutPatch,
  mergeSidebarLayoutPatch,
  parseSidebarLayoutPreference,
  sidebarLayoutKey,
  sidebarLayoutPreferenceNeedsNormalization,
} from '../sidebar-layout-sync'

describe('侧栏布局偏好解析(跨设备同步)', () => {
  it('合法值按几何档夹紧并保留折叠态', () => {
    expect(parseSidebarLayoutPreference({ width: 170, collapsed: true }, 160, 180)).toEqual({
      width: 170,
      collapsed: true,
    })
    expect(parseSidebarLayoutPreference({ width: 399, collapsed: false }, 160, 180)).toEqual({
      width: 180,
      collapsed: false,
    })
    expect(parseSidebarLayoutPreference({ width: 101.6, collapsed: true }, 160, 180)).toEqual({
      width: 160,
      collapsed: true,
    })
  })

  it('形状不合法一律返回 null，不让脏值覆盖本机偏好', () => {
    expect(parseSidebarLayoutPreference(null, 160, 180)).toBeNull()
    expect(parseSidebarLayoutPreference({ width: '170', collapsed: true }, 160, 180)).toBeNull()
    expect(parseSidebarLayoutPreference({ width: 170, collapsed: 'yes' }, 160, 180)).toBeNull()
    expect(
      parseSidebarLayoutPreference({ width: Number.NaN, collapsed: true }, 160, 180),
    ).toBeNull()
  })

  it('比较键区分宽度与折叠态', () => {
    expect(sidebarLayoutKey({ width: 170, collapsed: true })).toBe('170:1')
    expect(sidebarLayoutKey({ width: 170, collapsed: false })).toBe('170:0')
  })

  it('越界/小数宽度识别为需要归一后回写，正常值不回声上传', () => {
    const normalized = parseSidebarLayoutPreference({ width: 100, collapsed: false }, 160, 180)
    expect(normalized).toEqual({ width: 160, collapsed: false })
    expect(
      sidebarLayoutPreferenceNeedsNormalization({ width: 100, collapsed: false }, normalized!),
    ).toBe(true)
    const rounded = parseSidebarLayoutPreference({ width: 175.5, collapsed: true }, 160, 180)
    expect(rounded).toEqual({ width: 176, collapsed: true })
    expect(
      sidebarLayoutPreferenceNeedsNormalization({ width: 175.5, collapsed: true }, rounded!),
    ).toBe(true)
    expect(
      sidebarLayoutPreferenceNeedsNormalization(
        { width: 172, collapsed: true },
        {
          width: 172,
          collapsed: true,
        },
      ),
    ).toBe(false)
  })

  it('分字段合并只带变化字段，另一台设备的字段保留', () => {
    const baseline = { width: 160, collapsed: false }
    expect(diffSidebarLayout(baseline, { width: 172, collapsed: false })).toEqual({ width: 172 })
    expect(diffSidebarLayout(baseline, { width: 160, collapsed: true })).toEqual({
      collapsed: true,
    })
    expect(hasSidebarLayoutPatch(diffSidebarLayout(baseline, baseline))).toBe(false)
    expect(applySidebarLayoutPatch({ width: 172, collapsed: true }, { width: 196 })).toEqual({
      width: 196,
      collapsed: true,
    })
    expect(mergeSidebarLayoutPatch({ width: 172 }, { collapsed: true, width: undefined })).toEqual({
      width: 172,
      collapsed: true,
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
