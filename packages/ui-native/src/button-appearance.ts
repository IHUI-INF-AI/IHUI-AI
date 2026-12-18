// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 按钮外观唯一档案(2026-12-14 立,李总「所有按钮都得统一,整个项目不允许乱七八糟」)。
 *
 * 立因(现读):三根面 233 个文件里散着 517 个按钮样式块、214 个键名 —— 同一个「主按钮」
 * 在不同屏各写一遍 height/radius/底色,高度出现过 32/34/36/38/40/42/46/48/50 九个数。
 * 每个块单独看起来都对,叠在 App 里就是「同一件事长九张脸」。
 *
 * 本档只回答两件事,消费方**只许引用,不许再写**:
 *   buttonAppearance(tk, variant, size) → 容器的形状与颜色(高度/圆角/底色/描边/居中)
 *   buttonForeground(tk, variant)       → 文字色(与容器成对,禁止各挑各的)
 *
 * 六个变体(语义唯一):
 *   primary   主操作(黑底白字,品牌 CTA)
 *   secondary 次操作(卡片底 + 中性描边)
 *   tertiary  第三档(灰底,工具栏/轻操作)
 *   ghost     无底无边(纯文字按钮)
 *   outline   透明底 + 中性描边
 *   danger    危险操作(填充红)
 *
 * 四档尺寸 = 控件高度唯一真相源 rnControlHeight 的 compact/regular/medium/touch,
 * 圆角 = rnRadiusFor.control(控件档),禁止端内再写 px 数。
 */
import type { ViewStyle } from 'react-native'
import { STROKE_WIDTH, rnControlHeight, rnRadiusFor } from '@ihui/design-tokens'

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'ghost' | 'outline' | 'danger'
export type ButtonSize = 'mini' | 'compact' | 'regular' | 'medium' | 'touch' | 'md'

/**
 * `md` 是 `regular` 的兼容别名（2026-12-14）。
 *
 * 立因：共享屏按 web 习惯写 `size="md"`（实测 11 个文件），而 RN 基座档位是
 * mini/compact/regular/medium/touch —— 直接报「Type '"md"' is not assignable to
 * type 'ButtonSize'」。折叠成 regular 而不是新增第六档：高度真相源仍是
 * rnControlHeight 的五个值，别名只为让两套命名说同一件事。新代码一律写 regular。
 */
const SIZE_KEY: Record<ButtonSize, 'mini' | 'compact' | 'regular' | 'medium' | 'touch'> = {
  mini: 'mini',
  compact: 'compact',
  regular: 'regular',
  medium: 'medium',
  touch: 'touch',
  md: 'regular',
}

/** 只取本档真正用到的色槽:结构性最小集,避免把整个 AppThemeTokens 形状复制一遍 */
export interface ButtonAppearanceTokens {
  brand: { cta: string; ctaForeground: string }
  surface: { card: string; muted: string }
  stroke: { default: string; strong: string }
  danger: { DEFAULT: string }
  text: { primary: string }
}

/**
 * 按钮容器外观。返回值直接展开进 StyleSheet:
 *   submitBtn: { ...buttonAppearance(tk, 'primary', 'touch'), marginTop: rnSpacing.md },
 * 调用方只许再补布局(间距/宽高约束/定位),不得覆盖底色/描边/圆角/高度。
 */
export function buttonAppearance(
  tk: ButtonAppearanceTokens,
  variant: ButtonVariant,
  size: ButtonSize = 'touch',
): ViewStyle {
  const base: ViewStyle = {
    minHeight: rnControlHeight[SIZE_KEY[size]],
    borderRadius: rnRadiusFor.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  }
  switch (variant) {
    case 'primary':
      return { ...base, backgroundColor: tk.brand.cta }
    case 'secondary':
      return {
        ...base,
        backgroundColor: tk.surface.card,
        borderWidth: STROKE_WIDTH.base,
        borderColor: tk.line.container,
      }
    case 'tertiary':
      return { ...base, backgroundColor: tk.surface.muted }
    case 'ghost':
      return { ...base, backgroundColor: 'transparent' }
    case 'outline':
      return {
        ...base,
        backgroundColor: 'transparent',
        borderWidth: STROKE_WIDTH.base,
        borderColor: tk.line.container,
      }
    case 'danger':
      return { ...base, backgroundColor: tk.danger.DEFAULT }
  }
}

/** 按钮文字色:与容器成对,禁止「黑底配深字」这类跨档错配 */
export function buttonForeground(tk: ButtonAppearanceTokens, variant: ButtonVariant): string {
  if (variant === 'primary' || variant === 'danger') return tk.brand.ctaForeground
  return tk.text.primary
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
