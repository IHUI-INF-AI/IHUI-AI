// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import type { ReactNode } from 'react'
import { Text } from './rn'
import { Tappable } from './tappable'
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
export type OptionChipRole = 'button' | 'radio' | 'checkbox'
export type OptionChipInactiveSurface = 'card' | 'muted' | 'transparent'

export interface OptionChipProps {
  selected?: boolean
  onPress: () => void
  label: string
  leading?: ReactNode
  variant?: OptionChipVariant
  role?: OptionChipRole
  inactiveSurface?: OptionChipInactiveSurface
  disabled?: boolean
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
  disabled = false,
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

  const palette =
    variant === 'outline'
      ? {
          backgroundColor: tk.surface.card,
          borderColor: selected ? tk.stroke.selected : tk.stroke.default,
          color: selected ? tk.brand.DEFAULT : tk.text.medium,
          fontWeight: selected ? FONT_WEIGHTS.semibold : FONT_WEIGHTS.regular,
        }
      : variant === 'soft'
        ? {
            backgroundColor: selected ? tk.surface.muted : tk.surface.card,
            borderColor: tk.stroke.default,
            color: selected ? tk.text.primary : tk.text.secondary,
            fontWeight: selected ? FONT_WEIGHTS.medium : FONT_WEIGHTS.regular,
          }
        : {
            backgroundColor: selected ? tk.brand.cta : inactiveBg,
            borderColor: selected ? tk.stroke.selected : tk.stroke.default,
            color: selected ? tk.brand.ctaForeground : tk.text.secondary,
            fontWeight: selected ? FONT_WEIGHTS.medium : FONT_WEIGHTS.regular,
          }

  return (
    <Tappable
      accessibilityRole={role}
      accessibilityState={
        role === 'checkbox'
          ? { checked: selected, disabled }
          : { selected, disabled }
      }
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
          borderWidth: STROKE_WIDTH.base,
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
        },
        style,
      ]}
    >
      {leading}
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
    </Tappable>
  )
}

