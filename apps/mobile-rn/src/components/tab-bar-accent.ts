// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌‌​‌‍‍​‌​​​​‌‍‍‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍‌​‌​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TabBar 选中态三色「无外圈轻立体」图标色阶(2026-12-19 李总定稿「天蓝 / 浅紫 / 牙黄」「重点在图标上，做出 3D 感」;
 * 同日先否掉高饱和果冻渐变 + 粗描边 + 偏移副本,再按李总「激活态不用非得有外圈线型」改为无外圈描边方案)。
 *
 * 设计原则:
 *   - 底托统一用中性灰(tokens.surface.muted,亮浅灰/暗深灰跟随主题),不染彩色;
 *   - 选中图标不再画一圈对比色外包线:用实心同色渐变填充(填充与描边同一条渐变,描边只负责把轮廓补圆),
 *     再用一条更细的白色半透明内雕线勾回 lucide 原本的线条细节,既有实体感又保留根图辨识度;
 *   - 底部只垫一层同形、下移约 1dp 的深一档「厚度边」,低透明度收底,不做重影、不画整圈边框;
 *   - 三色中心对称:天蓝(AI应用/我的) — 浅紫(社区/资讯) — 牙黄(公司居中暖色锚点);
 *   - 暗色档单独一套:深色釉面填充 + 稍深底缘 + 低透明度白色内雕线,避免在深底发闷。
 */
import {
  TAB_BAR_ACCENT_COLORS,
  type TabBarAccentPaletteEntry,
  type TabBarAccentTone,
} from '@ihui/design-tokens'

export type { TabBarAccentTone }

export interface TabBarAccent extends TabBarAccentPaletteEntry {
  /** 实心釉面填充的 SVG 渐变唯一 id（填充与无外圈描边共用） */
  fillGradientId: string
}

const LIGHT_ACCENTS: Record<TabBarAccentTone, TabBarAccent> = {
  sky: {
    fillGradientId: 'tabbar-icon-sky-fill-light',
    ...TAB_BAR_ACCENT_COLORS.light.sky,
  },
  lavender: {
    fillGradientId: 'tabbar-icon-lavender-fill-light',
    ...TAB_BAR_ACCENT_COLORS.light.lavender,
  },
  butter: {
    fillGradientId: 'tabbar-icon-butter-fill-light',
    ...TAB_BAR_ACCENT_COLORS.light.butter,
  },
}

const DARK_ACCENTS: Record<TabBarAccentTone, TabBarAccent> = {
  sky: {
    fillGradientId: 'tabbar-icon-sky-fill-dark',
    ...TAB_BAR_ACCENT_COLORS.dark.sky,
  },
  lavender: {
    fillGradientId: 'tabbar-icon-lavender-fill-dark',
    ...TAB_BAR_ACCENT_COLORS.dark.lavender,
  },
  butter: {
    fillGradientId: 'tabbar-icon-butter-fill-dark',
    ...TAB_BAR_ACCENT_COLORS.dark.butter,
  },
}

export function tabBarAccentFor(tone: TabBarAccentTone, dark: boolean): TabBarAccent {
  return (dark ? DARK_ACCENTS : LIGHT_ACCENTS)[tone]
}

export const TAB_BAR_ACCENTS = {
  light: LIGHT_ACCENTS,
  dark: DARK_ACCENTS,
} as const