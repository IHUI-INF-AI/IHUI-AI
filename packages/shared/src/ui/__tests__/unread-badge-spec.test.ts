// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  UNREAD_BADGE_MAX_COUNT,
  UNREAD_BADGE_STYLE,
  formatUnreadBadgeText,
  normalizeUnreadCount,
} from '../unread-badge-spec'

describe('unread-badge-spec 未读数字角标唯一口径', () => {
  it('1–999 原样显示，不做提前折叠', () => {
    expect(UNREAD_BADGE_MAX_COUNT).toBe(999)
    expect(formatUnreadBadgeText(1)).toBe('1')
    expect(formatUnreadBadgeText(9)).toBe('9')
    expect(formatUnreadBadgeText(10)).toBe('10')
    expect(formatUnreadBadgeText(99)).toBe('99')
    expect(formatUnreadBadgeText(100)).toBe('100')
    expect(formatUnreadBadgeText(999)).toBe('999')
  })

  it('超过 999 统一封顶为 999+', () => {
    expect(formatUnreadBadgeText(1000)).toBe('999+')
    expect(formatUnreadBadgeText(123456)).toBe('999+')
  })

  it('0 / 负数 / 非有限值 / 小数归一规则明确', () => {
    expect(formatUnreadBadgeText(0)).toBe('')
    expect(formatUnreadBadgeText(-5)).toBe('')
    expect(formatUnreadBadgeText(Number.NaN)).toBe('')
    expect(formatUnreadBadgeText(Number.POSITIVE_INFINITY)).toBe('')
    expect(normalizeUnreadCount(2.9)).toBe(2)
    expect(formatUnreadBadgeText(2.9)).toBe('2')
  })

  it('跨端锁:Windows 任务栏 Rust 侧封顶与字形规则必须跟本模块一致', () => {
    const rust = readFileSync(
      resolve(__dirname, '../../../../../apps/desktop/src-tauri/src/lib.rs'),
      'utf8',
    )
    expect(rust).toContain('const BADGE_MAX_UNREAD: u32 = 999;')
    // >999 画「999+」:四个字形 9,9,9,+；100–999 由 while 循环逐位展开真实数字
    expect(rust).toContain('return vec![9, 9, 9, 10];')
    expect(rust).toContain('if unread > BADGE_MAX_UNREAD')
  })

  it('跨端锁:任务栏与头像角标共用 UNREAD_BADGE_STYLE(描边/字重/色值/圆角),不再只有红底白字', () => {
    // 2026-12-25 李总实拍指出任务栏角标「数字太细、缺描边」——把视觉规格也变成跨端锁:
    // 头像角标 = 16px/6px 圆角/red-500/10px 600 白字/ring-2 ring-background;
    // Rust 任务栏 overlay 必须逐项对齐,否则同数字两处长得不一样。
    expect(UNREAD_BADGE_STYLE).toEqual({
      height: 16,
      radius: 6,
      ringWidth: 1.5,
      fontSize: 10,
      fontWeight: 600,
      red: '#ef4444',
      ring: '#f5f5f5',
      text: '#ffffff',
    })
    const rust = readFileSync(
      resolve(__dirname, '../../../../../apps/desktop/src-tauri/src/lib.rs'),
      'utf8',
    )
    expect(rust).toContain('const BADGE_RADIUS_RATIO: f32 = 6.0 / 16.0;')
    expect(rust).toContain('const BADGE_RING_RATIO: f32 = 1.5 / 16.0;')
    expect(rust).toContain('const BADGE_FONT_RATIO: f32 = 10.0 / 16.0;')
    expect(rust).toContain('const BADGE_STROKE_RATIO: f32 = 0.4 / 24.0;')
    expect(rust).toContain('const BADGE_RED_RGB: [u8; 3] = [239, 68, 68];')
    expect(rust).toContain('const BADGE_RING_RGB: [u8; 3] = [245, 245, 245];')
    // 描边用 GDI+ 路径填充 + 同色描边加粗(纯 GdipDrawString fill 会细成一条线)
    expect(rust).toContain('GdipFillPath')
    expect(rust).toContain('GdipDrawPath')
    expect(rust).toContain('GdipAddPathString')
  })
})
