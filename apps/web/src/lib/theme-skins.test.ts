// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi } from 'vitest'

import {
  applySkinChoice,
  INK_THEME,
  isInkSkin,
  isPinkSkin,
  PINK_SKIN,
  resolveSkinChoice,
  resolveSkinPresetId,
} from './theme-skins'

import type { CustomThemeConfig } from '../stores/appearance-settings'

/**
 * 主题皮肤契约测试(2026-12-01,随「水墨山河」落地)。
 *
 * 锁定四件事(皮肤走 customTheme 通道,一旦判定写错,用户会看到"选了水墨却还是粉色"):
 * 1. 判定必须六键 × 明暗两档逐键相等,用户改过任意一个颜色就不再算内置皮肤;
 * 2. 内置皮肤优先于明暗档(system/light/dark 都要先看皮肤);
 * 3. 水墨山河不锁定明暗(亮=宣纸白墙、暗=夜山淡墨),切皮肤时不得偷偷改用户的明暗偏好;
 * 4. 粉色仍然是"固定亮档"的产品语义,不能被顺手改成跟随系统。
 */

const INK: CustomThemeConfig = { ...INK_THEME }

describe('theme-skins / 内置皮肤判定', () => {
  it('水墨山河:六键两档逐键相等才成立', () => {
    expect(isInkSkin(INK)).toBe(true)
    expect(resolveSkinPresetId(INK)).toBe('ink')
  })

  it('用户改过任意一个颜色就不再算水墨皮肤(避免误把自定义主题锁成内置)', () => {
    const edited: CustomThemeConfig = {
      ...INK,
      light: { ...INK.light, primary: '#123456' },
    }
    expect(isInkSkin(edited)).toBe(false)
    expect(resolveSkinPresetId(edited)).toBeUndefined()
  })

  it('关闭 customTheme 时一律不算皮肤', () => {
    expect(isInkSkin({ ...INK, enabled: false })).toBe(false)
  })

  it('粉色判定与水墨互斥', () => {
    expect(isPinkSkin(INK)).toBe(false)
    expect(isInkSkin(PINK_SKIN)).toBe(false)
  })

  it('大小写差异不算改色(#9E3B2E 与 #9e3b2e 同值)', () => {
    const upper: CustomThemeConfig = {
      ...INK,
      light: { ...INK.light, primary: INK.light.primary.toUpperCase() },
    }
    expect(isInkSkin(upper)).toBe(true)
  })
})

describe('theme-skins / 当前选择解析', () => {
  it('皮肤优先于明暗档', () => {
    expect(resolveSkinChoice(INK, 'dark')).toBe('ink')
    expect(resolveSkinChoice(PINK_SKIN, 'dark')).toBe('pink')
  })

  it('无皮肤时按明暗档映射中性皮肤', () => {
    const neutral: CustomThemeConfig = { ...INK, enabled: false }
    expect(resolveSkinChoice(neutral, 'light')).toBe('pearl')
    expect(resolveSkinChoice(neutral, 'dark')).toBe('obsidian')
    expect(resolveSkinChoice(neutral, 'system')).toBe('system')
  })
})

describe('theme-skins / 应用动作', () => {
  it('水墨山河:写入色板但不改明暗偏好', () => {
    const update = vi.fn()
    const setTheme = vi.fn()
    applySkinChoice('ink', {
      update,
      setTheme,
      customTheme: { ...INK_THEME, enabled: false },
    })
    expect(update).toHaveBeenCalledWith({
      accentColor: 'default',
      customTheme: expect.objectContaining({ enabled: true, light: INK_THEME.light }),
    })
    expect(setTheme).not.toHaveBeenCalled()
  })

  it('粉色:固定亮档(产品语义,不跟随系统)', () => {
    const update = vi.fn()
    const setTheme = vi.fn()
    applySkinChoice('pink', {
      update,
      setTheme,
      customTheme: { ...INK, enabled: false },
    })
    expect(setTheme).toHaveBeenCalledWith('light')
  })

  it('珍珠白/曜石黑:关闭 customTheme 并落对应明暗档', () => {
    const update = vi.fn()
    const setTheme = vi.fn()
    applySkinChoice('pearl', { update, setTheme, customTheme: INK })
    expect(update).toHaveBeenCalledWith({
      accentColor: 'default',
      customTheme: expect.objectContaining({ enabled: false }),
    })
    expect(setTheme).toHaveBeenCalledWith('light')

    applySkinChoice('obsidian', { update, setTheme, customTheme: INK })
    expect(setTheme).toHaveBeenLastCalledWith('dark')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
