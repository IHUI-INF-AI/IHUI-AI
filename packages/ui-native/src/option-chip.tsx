// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import type { ReactNode } from 'react'
import { Text } from './rn'
import { Tappable } from './tappable'
import { BUTTON_DISABLED_OPACITY } from './button'
import { useAppColorScheme } from './color-scheme'
import {
  STROKE_WIDTH,
  rnDarkTokens,
  rnLightTokens,
  rnRadiusFor,
  rnSpacing,
  rnType,
  FONT_WEIGHTS,
} from '@ihui/design-tokens'
import type { StyleProp, TextStyle, ViewStyle } from './rn'
import type { PressableProps } from 'react-native'

/**
 * RN OptionChip —— 可选标签/筛选片/单选项的唯一实现。
 *
 * 此前 Forge / FigmaImport / PublishAiDraft / GenAppView / OrderRefund / ToolApproval
 * 各自手写一份「选中态换底换边换字色」的 Tappable;同一控件散落多屏,状态色与圆角必然漂移。
 * 收口到这里后只保留三档语义:
 * - solid:选中品牌实底 + 品牌反色字(默认,用于模板/语气/平台等可选片)
 * - outline:选中仅描边变强调 + 品牌字(用于退款原因等轻量单选)
 * - soft:选中浅底 + 主字色(用于低强调的场景切换)
 */
export type OptionChipVariant = 'solid' | 'outline' | 'soft'
export type OptionChipRole = 'button' | 'radio' | 'checkbox' | 'tab' | 'menuitem'
export type OptionChipInactiveSurface = 'card' | 'muted' | 'transparent'

export interface OptionChipPalette {
  activeBg?: string
  activeBorder?: string
  activeText?: string
  activeWeight?: TextStyle['fontWeight']
  inactiveBg?: string
  inactiveBorder?: string
  inactiveText?: string
  inactiveWeight?: TextStyle['fontWeight']
}

export interface OptionChipProps {
  selected?: boolean
  onPress: () => void
  /** 字符串走统一字号字重;复合内容(图标+多段文字)直接作为行内节点渲染,几何与语义仍由本组件兜底。 */
  label: ReactNode
  leading?: ReactNode
  variant?: OptionChipVariant
  role?: OptionChipRole
  inactiveSurface?: OptionChipInactiveSurface
  /** 无描边选择片(聊天工具条等轻量开关)关闭描边,几何与语义仍由本组件兜底。 */
  bordered?: boolean
  /** 场景语义色(如财务青绿、模型对比品牌边)只覆盖颜色/字重,几何与圆角仍走单一真相源。 */
  palette?: OptionChipPalette
  disabled?: boolean
  accessibilityLabel?: string
  hitSlop?: PressableProps['hitSlop']
  onLayout?: PressableProps['onLayout']
  testID?: string
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
}

export function OptionChip({
  selected = false,
  onPress,
  label,
  leading,
  variant = 'solid',
  role = 'button',
  inactiveSurface = 'card',
  bordered = true,
  palette: paletteOverride,
  disabled = false,
  accessibilityLabel,
  hitSlop,
  onLayout,
  testID,
  style,
  textStyle,
}: OptionChipProps) {
  const colorScheme = useAppColorScheme()
  const tk = colorScheme === 'dark' ? rnDarkTokens : rnLightTokens

  const inactiveBg =
    inactiveSurface === 'muted'
      ? tk.surface.muted
      : inactiveSurface === 'transparent'
        ? 'transparent'
        : tk.surface.card

  const basePalette =
    variant === 'outline'
      ? {
          activeBg: tk.surface.card,
          activeBorder: tk.line.selected,
          activeText: tk.brand.DEFAULT,
          activeWeight: FONT_WEIGHTS.semibold,
          inactiveBg: tk.surface.card,
          inactiveBorder: tk.line.container,
          inactiveText: tk.text.medium,
          inactiveWeight: FONT_WEIGHTS.regular,
        }
      : variant === 'soft'
        ? {
            activeBg: tk.surface.muted,
            activeBorder: tk.line.container,
            activeText: tk.text.primary,
            activeWeight: FONT_WEIGHTS.medium,
            inactiveBg: tk.surface.card,
            inactiveBorder: tk.line.container,
            inactiveText: tk.text.secondary,
            inactiveWeight: FONT_WEIGHTS.regular,
          }
        : {
            activeBg: tk.brand.cta,
            activeBorder: tk.line.selected,
            activeText: tk.brand.ctaForeground,
            activeWeight: FONT_WEIGHTS.medium,
            inactiveBg,
            inactiveBorder: tk.line.container,
            inactiveText: tk.text.secondary,
            inactiveWeight: FONT_WEIGHTS.regular,
          }

  const palette = {
    backgroundColor: selected
      ? (paletteOverride?.activeBg ?? basePalette.activeBg)
      : (paletteOverride?.inactiveBg ?? basePalette.inactiveBg),
    borderColor: selected
      ? (paletteOverride?.activeBorder ??
        (variant === 'soft' ? tk.line.container : tk.line.selected))
      : (paletteOverride?.inactiveBorder ?? tk.line.container),
    color: selected
      ? (paletteOverride?.activeText ?? basePalette.activeText)
      : (paletteOverride?.inactiveText ?? basePalette.inactiveText),
    fontWeight: selected
      ? (paletteOverride?.activeWeight ?? basePalette.activeWeight)
      : (paletteOverride?.inactiveWeight ?? basePalette.inactiveWeight),
  }

  return (
    <Tappable
      accessibilityRole={role}
      accessibilityState={
        role === 'checkbox' || role === 'radio'
          ? { checked: selected, disabled }
          : role === 'menuitem'
            ? { checked: selected, selected, disabled }
            : { selected, disabled }
      }
      accessibilityLabel={accessibilityLabel}
      hitSlop={hitSlop}
      onLayout={onLayout}
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'flex-start',
          gap: rnSpacing.xs,
          paddingHorizontal: rnSpacing.sm,
          paddingVertical: rnSpacing['2xs'],
          borderRadius: rnRadiusFor.chip,
          borderWidth: bordered ? STROKE_WIDTH.base : 0,
          backgroundColor: palette.backgroundColor,
          borderColor: bordered ? palette.borderColor : 'transparent',
        },
        style,
        disabled && { opacity: BUTTON_DISABLED_OPACITY },
      ]}
    >
      {leading}
      {typeof label === 'string' || typeof label === 'number' ? (
        <Text
          style={[
            {
              fontSize: rnType.bodySm.size,
              lineHeight: rnType.bodySm.lineHeight,
              color: palette.color,
              fontWeight: palette.fontWeight,
            },
            textStyle,
          ]}
        >
          {label}
        </Text>
      ) : (
        label
      )}
    </Tappable>
  )
}
