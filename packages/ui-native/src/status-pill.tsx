// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@ihui/design-tokens'
import {
  STATUS_PILL_DEFAULT_TONE,
  STATUS_PILL_GAP_PX,
  STATUS_PILL_PADDING_X_PX,
  STATUS_PILL_PADDING_Y_PX,
  STATUS_PILL_RADIUS_TIER,
  STATUS_PILL_TEXT_TIER,
  type StatusPillTone,
} from '@ihui/shared/ui/status-pill-spec'
import { Text, View } from './rn'

/**
 * 紧凑状态胶囊 RN / 小程序唯一组件（2026-12-29 立，与 Web StatusPill 同源）。
 *
 * 几何档位取 @ihui/shared/ui/status-pill-spec；本文件只做「规格档 → 本端类名」
 * 与语义色调映射。小程序端经 tsconfig 的 react-native 兼容别名复用同一实现。
 */
const RADIUS_CLASS: Record<typeof STATUS_PILL_RADIUS_TIER, string> = { md: 'rounded-md' }
const PADDING_X_CLASS: Record<number, string> = { 8: 'px-2' }
const PADDING_Y_CLASS: Record<number, string> = { 2: 'py-0.5' }
const GAP_CLASS: Record<number, string> = { 4: 'gap-1' }
const TEXT_CLASS: Record<typeof STATUS_PILL_TEXT_TIER, string> = { label: 'text-label' }

const TONE_BOX_CLASS: Record<StatusPillTone, string> = {
  muted: 'bg-muted',
  primary: 'bg-muted-soft',
  success: 'bg-success-tint',
  warning: 'bg-warning-tint',
  danger: 'bg-danger-tint',
  info: 'bg-info-tint',
}

const TONE_TEXT_CLASS: Record<StatusPillTone, string> = {
  muted: 'text-muted-foreground',
  primary: 'text-primary',
  success: 'text-success-text',
  warning: 'text-warning-text',
  danger: 'text-danger-text',
  info: 'text-info-text',
}

export interface StatusPillProps extends Omit<ComponentProps<typeof View>, 'children'> {
  tone?: StatusPillTone
  textClassName?: string
  children?: ReactNode
}

export function StatusPill({
  tone = STATUS_PILL_DEFAULT_TONE,
  className,
  textClassName,
  children,
  ...rest
}: StatusPillProps) {
  return (
    <View
      {...rest}
      className={cn(
        'flex-row items-center',
        RADIUS_CLASS[STATUS_PILL_RADIUS_TIER],
        PADDING_X_CLASS[STATUS_PILL_PADDING_X_PX],
        PADDING_Y_CLASS[STATUS_PILL_PADDING_Y_PX],
        GAP_CLASS[STATUS_PILL_GAP_PX],
        TONE_BOX_CLASS[tone],
        className,
      )}
      accessibilityRole="text"
    >
      <Text
        numberOfLines={1}
        className={cn(
          TEXT_CLASS[STATUS_PILL_TEXT_TIER],
          'font-medium',
          TONE_TEXT_CLASS[tone],
          textClassName,
        )}
      >
        {children}
      </Text>
    </View>
  )
}
