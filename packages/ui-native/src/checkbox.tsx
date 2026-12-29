// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  STROKE_WIDTH,
  cn,
  rnDarkTokens,
  rnLightTokens,
  rnRadiusFor,
  rnSpacing,
} from '@ihui/design-tokens'
import { CHECKBOX_BORDER_WIDTH_PX, CHECKBOX_BOX_PX, CHECKBOX_HIT_SLOP_PX, CHECKBOX_MARK_PX } from '@ihui/shared/ui/checkbox-spec'
import { useAppColorScheme } from './color-scheme'
import { Pressable, View, type StyleProp, type ViewStyle } from './rn'

/**
 * RN Checkbox —— 对齐 web `Checkbox`(packages/ui-react/src/components/checkbox.tsx)的唯一勾选框。
 * 几何/配色逐项同源:
 *  - 16×16,圆角取 `rnRadiusFor.control`(md=6px,同 web rounded-md);
 *  - 未选 1px 描边 `line.container` + `surface.bg`;选中 `brand.cta` 实底 + `brand.ctaForeground` 勾;
 *  - 勾为 12px 级矢量折线(纯 View 双边框,颜色随 checkColor);
 *  - 错误态未选描边取 `line.danger`。
 * 整行可点的场景(任务项/列表卡片)把 `onCheckedChange` 留空即渲染纯视觉勾选框,交互由外层行承担,
 * 避免 Pressable 嵌套导致的双触发;独立场景直接传 `onCheckedChange`。
 */
export interface CheckboxProps {
  checked?: boolean
  onCheckedChange?: (value: boolean) => void
  disabled?: boolean
  error?: boolean
  /** 选中实底档,默认品牌 CTA;VIP 金等品类身份色由调用方显式传入。 */
  checkedColor?: string
  /** 勾号颜色,默认 `brand.ctaForeground`。 */
  checkColor?: string
  /** 勾选框边长,默认 `rnSpacing.lg`(16);调用方有共享档位时可显式传入同一档。 */
  boxSize?: number
  /** 勾号图形盒边长,默认 `rnSpacing.md`(12);与 boxSize 同源缩放。 */
  markSize?: number
  style?: StyleProp<ViewStyle>
  accessibilityLabel?: string
  testID?: string
  hitSlop?: number
}

export function Checkbox({
  checked = false,
  onCheckedChange,
  disabled = false,
  error = false,
  checkedColor,
  checkColor,
  boxSize = CHECKBOX_BOX_PX,
  markSize = CHECKBOX_MARK_PX,
  style,
  accessibilityLabel,
  testID,
  hitSlop = CHECKBOX_HIT_SLOP_PX,
}: CheckboxProps) {
  const colorScheme = useAppColorScheme()
  const tk = colorScheme === 'dark' ? rnDarkTokens : rnLightTokens
  const activeColor = checkedColor ?? tk.brand.cta
  const markColor = checkColor ?? tk.brand.ctaForeground

  const boxStyle = {
    width: boxSize,
    height: boxSize,
    boxSizing: 'border-box' as const,
    borderRadius: rnRadiusFor.control,
    borderWidth: CHECKBOX_BORDER_WIDTH_PX,
    borderColor: checked ? 'transparent' : error ? tk.line.danger : tk.line.container,
    backgroundColor: checked ? activeColor : tk.surface.bg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  }
  const mark = checked ? (
    <View
      style={{
        width: markSize,
        height: markSize,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: Math.round((markSize * 5) / 12),
          height: Math.round((markSize * 9) / 12),
          marginTop: -rnSpacing['2xs'],
          borderRightWidth: STROKE_WIDTH.emphasis,
          borderBottomWidth: STROKE_WIDTH.emphasis,
          borderColor: markColor, // stroke-exempt: 勾号折线图形颜色随 checkColor 动态传入,非容器描边
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  ) : null

  if (!onCheckedChange) {
    return (
      <View testID={testID} accessibilityLabel={accessibilityLabel} style={[boxStyle, style]}>
        {mark}
      </View>
    )
  }

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!checked, disabled }}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      disabled={disabled}
      hitSlop={hitSlop}
      onPress={() => onCheckedChange(!checked)}
      className={cn('active:opacity-60', disabled && 'opacity-50')}
      style={style}
    >
      <View style={boxStyle}>{mark}</View>
    </Pressable>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
