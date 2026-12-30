// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { parseSidebarWidth } from '../sidebar-preference'

/**
 * 侧栏宽度读取的唯一解析判据（2026-12-30 收口）。
 * 此前「读值 → 解析 → 夹紧/取整」在 layout.tsx 内联脚本、Sidebar 首次 effect、storage 监听
 * 三处各写一遍，只有 effect 那份没取整（175.5 能钻进 state）。
 */
describe('parseSidebarWidth', () => {
  it('合法值取整为整数', () => {
    expect(parseSidebarWidth('170', 160, 180)).toBe(170)
    expect(parseSidebarWidth('175.5', 160, 180)).toBe(176)
    expect(parseSidebarWidth('160', 160, 180)).toBe(160)
    expect(parseSidebarWidth('180', 160, 180)).toBe(180)
  })

  it('缺失 / 空串 / 非数字 / 越界一律返回 null（保持默认，不把脏值写进 state）', () => {
    expect(parseSidebarWidth(null, 160, 180)).toBeNull()
    expect(parseSidebarWidth(undefined, 160, 180)).toBeNull()
    expect(parseSidebarWidth('', 160, 180)).toBeNull()
    expect(parseSidebarWidth('abc', 160, 180)).toBeNull()
    expect(parseSidebarWidth('159', 160, 180)).toBeNull()
    expect(parseSidebarWidth('181', 160, 180)).toBeNull()
    expect(parseSidebarWidth('Infinity', 160, 180)).toBeNull()
  })
})
