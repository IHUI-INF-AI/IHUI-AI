// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ComponentType } from 'react'
import { ICON_SIZES, rnDarkTokens, rnLightTokens, rnSpacing, rnType } from '@ihui/design-tokens'
import { useAppColorScheme } from './color-scheme'
import { Loading } from './loading'
import { OptionChip } from './option-chip'

const QUICK_ACTION_CHIP_STYLE = {
  paddingHorizontal: rnSpacing.sm,
  paddingVertical: rnSpacing.xs,
  maxWidth: '100%',
} as const

const QUICK_ACTION_TEXT_STYLE = {
  fontSize: rnType.body.size,
  flexShrink: 1,
} as const

const QUICK_ACTION_FULL_WIDTH_STYLE = {
  alignSelf: 'stretch',
} as const

export type QuickActionIcon = ComponentType<{ size?: number; color?: string }>

export interface QuickActionButtonProps {
  /** 按钮文案（单行） */
  label: string
  /** 前置图标；尺寸与颜色由组件固定，调用方不得覆写 */
  icon?: QuickActionIcon
  /** 加载态；锁定按钮并展示统一 spinner */
  busy?: boolean
  disabled?: boolean
  /** 仅调整宽度为撑满父容器（长句开口示例换行用）；描边/内衬/字号仍由组件固定 */
  fullWidth?: boolean
  onPress: () => void
  accessibilityLabel?: string
  testID?: string
}

/**
 * 全项目 RN / 小程序端快捷动作按钮唯一实现。
 *
 * 样式基准固定为「帮我批改这份作业」按钮（2026-12-27 李总定调）：
 * 复用 OptionChip(outline) 的几何/描边/语义色，固定内衬与字号；
 * 不开放 style / textStyle 覆写，避免不同入口的快捷按钮样式漂移。
 * Web 端对应实现为 @ihui/ui-react 的 QuickActionButton。
 */
export function QuickActionButton({
  label,
  icon: Icon,
  busy = false,
  disabled = false,
  fullWidth = false,
  onPress,
  accessibilityLabel,
  testID,
}: QuickActionButtonProps) {
  const colorScheme = useAppColorScheme()
  const tk = colorScheme === 'dark' ? rnDarkTokens : rnLightTokens
  const isDisabled = Boolean(disabled || busy)

  return (
    <OptionChip
      role="button"
      variant="outline"
      selected={false}
      onPress={onPress}
      disabled={isDisabled}
      leading={
        busy ? (
          <Loading size="sm" color={tk.text.secondary} />
        ) : Icon ? (
          <Icon size={ICON_SIZES.md} color={tk.text.secondary} />
        ) : undefined
      }
      label={label}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={
        fullWidth
          ? [QUICK_ACTION_CHIP_STYLE, QUICK_ACTION_FULL_WIDTH_STYLE]
          : QUICK_ACTION_CHIP_STYLE
      }
      textStyle={QUICK_ACTION_TEXT_STYLE}
    />
  )
}
