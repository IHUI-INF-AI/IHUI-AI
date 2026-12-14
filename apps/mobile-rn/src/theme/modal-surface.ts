// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 弹层玻璃介质（2026-12-14 三面统一）。
 *
 * 沿革：2026-12-09 液态玻璃批次把九类弹窗统一成 `tokens.glass.bg` 半透明面，真机上
 * 弹层压正文出现「字叠字」→ 当日李总要求回退成实底（`SOLID_*`，见 git 历史）。
 * 2026-12-14 李总再次定档：顶部标签栏 / 底部菜单栏 / 提示弹窗三面统一样式。
 *
 * 与 12-09 的差别：不再靠玻璃自己撑对比度 —— 遮罩仍是通用档 `overlay.modal`
 * （亮 0.4 / 暗 0.6），正文先被压暗再进玻璃，采到的是压暗后的色块。
 *
 * **必须是函数，不能是模块级常量**：`tokens` 是模块级可变单例，`apply('dark')` 在
 * 运行时改值（release 包不重载 JS），模块常量会在 import 那一刻把亮色档冻死 ——
 * 真机实测：暗色主题下弹窗仍是白面，而标题跟着主题翻成白字，直接看不见标题。
 * 所以这里改成「按当前明暗现算」，消费方在 render 里传 `dark`。
 */
import type { ViewStyle } from 'react-native'
import { rnDarkTokens, rnLightTokens, withAlpha, rnRadiusFor } from '@ihui/design-tokens'
import { glassModalScrim } from '@ihui/ui-native'

type GlassTokens = Pick<typeof rnLightTokens, 'glass' | 'stroke' | 'overlay' | 'surface'>

function bag(dark: boolean): GlassTokens {
  return dark ? rnDarkTokens : rnLightTokens
}

/**
 * 弹层面底不透明度（2026-12-14 第二轮定档：李总「不透、没折射、没厚度」）。
 *
 * 0.86 是「能读字但不透」的一档，真机上读成一块白塑料；这里拆成亮/暗两档压到
 * 0.4 上下 —— 背后内容必须能看见轮廓，玻璃才有「透」可言。读性由三件事兜住：
 * 背后先被 blur 取样糊成色块、遮罩压暗、文字本身对比度高。
 */
function modalFillAlpha(dark: boolean): number {
  return dark ? 0.5 : 0.4
}

/** 居中弹窗 / 模态卡玻璃面（投影由调用方按 ELEVATION_STEPS 档追加） */
export function modalGlassSurface(dark: boolean): ViewStyle {
  const tk = bag(dark)
  return {
    backgroundColor: withAlpha(tk.surface.card, modalFillAlpha(dark)),
    borderRadius: rnRadiusFor.panel,
    borderWidth: 1,
    borderColor: tk.stroke.default,
  }
}

/** 底部上滑弹层玻璃面：下沿贴屏，只留上沿圆角 */
export function sheetGlassSurface(dark: boolean): ViewStyle {
  const tk = bag(dark)
  return {
    backgroundColor: withAlpha(tk.surface.card, modalFillAlpha(dark)),
    borderTopLeftRadius: rnRadiusFor.panel,
    borderTopRightRadius: rnRadiusFor.panel,
    borderWidth: 1,
    borderColor: tk.stroke.default,
  }
}

/**
 * 模态遮罩:浓度取 `glassModalScrim` 这一枚唯一源(亮 0.12 / 暗 0.3)。
 * 玻璃要透,遮罩就不能再压到 0.4/0.6 —— 那会把背后压成纯灰,透出来也没内容。
 */
export function modalScrim(dark: boolean): string {
  return glassModalScrim(dark)
}

/**
 * 受光层：顶部内高光读「玻璃厚度」，底部暗边读「压在其上的投影」。
 * 高光取 `glass.highlight`（`--color-glass-highlight` 派生，亮 0.72 / 暗 0.16），
 * 与 Web `var(--color-glass-highlight)` 同一枚令牌。
 */
export function modalSheen(dark: boolean): { top: string; bottom: string } {
  return {
    top: bag(dark).glass.highlight,
    bottom: dark ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.06)',
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
