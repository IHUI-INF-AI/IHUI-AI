// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * theme-skins — 主题色(皮肤)定义(2026-11-27 立,2026-12-01 增水墨山河)。
 *
 * 皮肤 = 一套 customTheme 色板(亮/暗各一),走既有 --custom-* 通道;
 * 这里只放判等与落库动作,不写 CSS、不新增主题系统。
 * 色板本体在 @ihui/design-tokens 的 skins.ts(跨端同一份,RN/小程序/桌面离线壳读它)。
 * 新增皮肤:在 design-tokens 加 preset,在此加常量与判定,并在外观主题卡/头像菜单加入口。
 */

import { INK_SKIN } from '@ihui/design-tokens'

import type { CustomThemeConfig } from '../stores/appearance-settings'

export const PINK_SKIN: CustomThemeConfig = {
  enabled: true,
  light: {
    primary: '#c23a72',
    background: '#fff5f8',
    foreground: '#3f1f2d',
    card: '#ffffff',
    muted: '#fde7f0',
    border: '#f3c8db',
  },
  dark: {
    primary: '#f472b6',
    background: '#1b1016',
    foreground: '#fbe9f1',
    card: '#251722',
    muted: '#33202c',
    border: '#4a2c3b',
  },
}

/**
 * 水墨山河 = 宣纸底 + 苏州白墙 + 灰瓦边 + 朱砂主色。
 * 六键数值只在 design-tokens/src/skins.ts 定义一次,这里只把它包成 customTheme 形状。
 */
export const INK_THEME: CustomThemeConfig = {
  enabled: true,
  light: { ...INK_SKIN.light },
  dark: { ...INK_SKIN.dark },
}

/** 两套色板逐键相等(任一用户改过的颜色即判不等) */
function sameTheme(theme: CustomThemeConfig, preset: CustomThemeConfig): boolean {
  if (!theme.enabled) return false
  return (['light', 'dark'] as const).every((mode) =>
    (Object.keys(preset[mode]) as (keyof CustomThemeConfig['light'])[]).every(
      (key) => theme[mode][key].toLowerCase() === preset[mode][key].toLowerCase(),
    ),
  )
}

/** 当前自定义主题是否就是粉色皮肤(亮/暗两套逐键相等才算,用户自定义过的颜色不算) */
export function isPinkSkin(theme: CustomThemeConfig): boolean {
  return sameTheme(theme, PINK_SKIN)
}

/** 当前自定义主题是否就是水墨山河皮肤 */
export function isInkSkin(theme: CustomThemeConfig): boolean {
  return sameTheme(theme, INK_THEME)
}

/** 返回命中的内置皮肤 id(未命中 ⇒ undefined);装饰层与设置页入口共用这一份判定 */
export function resolveSkinPresetId(theme: CustomThemeConfig): 'ink' | 'pink' | undefined {
  if (isInkSkin(theme)) return 'ink'
  if (isPinkSkin(theme)) return 'pink'
  return undefined
}

/** 主题卡五选一(2026-12-01 起):中性皮肤 × 明暗档 + 粉色皮肤 + 水墨山河 */
export type SkinChoice = 'system' | 'pearl' | 'obsidian' | 'pink' | 'ink'

export type SkinThemeMode = 'system' | 'light' | 'dark'

/** 当前生效的皮肤选择:内置皮肤优先(它覆盖明暗两套),否则按 next-themes 的明暗档映射中性皮肤 */
export function resolveSkinChoice(
  customTheme: CustomThemeConfig,
  theme: string | undefined,
): SkinChoice {
  if (isInkSkin(customTheme)) return 'ink'
  if (isPinkSkin(customTheme)) return 'pink'
  if (theme === 'light') return 'pearl'
  if (theme === 'dark') return 'obsidian'
  return 'system'
}

/**
 * 应用皮肤选择:中性档关闭 customTheme 并同步明暗档;粉色/水墨档套对应色板。
 *
 * 水墨山河不锁定明暗档(亮档=宣纸白墙、暗档=夜山淡墨都有设计),
 * 用户当前是 dark/system 时保持原档,由 .dark 选择器自动取暗档色板。
 */
export function applySkinChoice(
  choice: SkinChoice,
  deps: {
    update: (patch: {
      accentColor: 'default' | 'rose'
      customTheme: CustomThemeConfig
    }) => void
    setTheme: (mode: SkinThemeMode) => void
    customTheme: CustomThemeConfig
  },
): void {
  const { update, setTheme, customTheme } = deps
  if (choice === 'pink') {
    update({ accentColor: 'rose', customTheme: { ...PINK_SKIN } })
    // 粉色皮肤自带亮/暗两套色板,但产品语义是「固定亮档」,不能跟随系统变暗。
    setTheme('light')
    return
  }
  if (choice === 'ink') {
    update({ accentColor: 'default', customTheme: { ...INK_THEME } })
    return
  }
  update({ accentColor: 'default', customTheme: { ...customTheme, enabled: false } })
  setTheme(choice === 'pearl' ? 'light' : choice === 'obsidian' ? 'dark' : 'system')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
