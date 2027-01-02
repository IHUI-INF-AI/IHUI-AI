// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ComponentProps } from 'react'
import { Text, View } from './rn'
import { cn, rnDarkTokens, rnLightTokens } from '@ihui/design-tokens'
import { useAppColorScheme } from './color-scheme'
import { cardSurface } from './card-appearance'
import { makeCardSection } from '@ihui/shared/ui/card-parts'
import {
  CARD_CONTENT_PADDING_PX,
  CARD_FOOTER_GAP_PX,
  CARD_HEADER_GAP_PX,
  CARD_PADDING_PX,
  CARD_RADIUS_TIER,
} from '@ihui/shared/ui/card-spec'

const RADIUS_CLASS: Record<typeof CARD_RADIUS_TIER, string> = { lg: 'rounded-lg' }

/**
 * 平台专属项(不下沉 card-spec,两端允许不同形,逐条登记):
 *  - 类名字面量:必须留在本文件 —— nativewind 只扫本包源,spec 文件不在扫描面内,拼串产不出规则。
 *  ⇒ 取值档一律取自 card-spec,本文件只做"档 → 本端承载类"的映射。
 *
 * 2026-11-23 用户定档:卡片容器静息不画描边,只保留卡片表面填充
 * (2026-12-23 起与 cardSurface 同源;页面底 surface.bg 与卡片 surface.card 的色差负责分层)。
 */
const PADDING_CLASS: Record<number, string> = { 12: 'p-md' }
const PADDING_X_CLASS: Record<number, string> = { 12: 'px-md' }
const PADDING_T_CLASS: Record<number, string> = { 12: 'pt-md' }
const PADDING_B_CLASS: Record<number, string> = { 12: 'pb-md' }
const HEADER_GAP_CLASS: Record<number, string> = { 6: 'mb-xs-loose' }
const FOOTER_GAP_CLASS: Record<number, string> = { 8: 'mt-sm' }

export type CardProps = ComponentProps<typeof View>
export type CardTitleProps = ComponentProps<typeof Text>
export type CardDescriptionProps = ComponentProps<typeof Text>

export function Card({ className, style, ...props }: CardProps) {
  const scheme = useAppColorScheme()
  const tk = scheme === 'dark' ? rnDarkTokens : rnLightTokens
  return (
    <View
      className={cn(RADIUS_CLASS[CARD_RADIUS_TIER], className)}
      style={[cardSurface(tk), style]}
      {...props}
    />
  )
}

const CARD_HEADER_CLASSES = [
  PADDING_X_CLASS[CARD_PADDING_PX],
  PADDING_T_CLASS[CARD_PADDING_PX],
  HEADER_GAP_CLASS[CARD_HEADER_GAP_PX],
]

export const CardHeader = makeCardSection<CardProps>(View, CARD_HEADER_CLASSES)

export function CardTitle({ className, ...props }: CardTitleProps) {
  return <Text className={cn('text-base font-semibold text-foreground', className)} {...props} />
}

export function CardDescription({ className, ...props }: CardDescriptionProps) {
  return <Text className={cn('text-sm text-muted-foreground', className)} {...props} />
}

const CARD_CONTENT_CLASSES = [PADDING_CLASS[CARD_CONTENT_PADDING_PX]]

export const CardContent = makeCardSection<CardProps>(View, CARD_CONTENT_CLASSES)

const CARD_FOOTER_CLASSES = [
  PADDING_X_CLASS[CARD_PADDING_PX],
  PADDING_B_CLASS[CARD_PADDING_PX],
  FOOTER_GAP_CLASS[CARD_FOOTER_GAP_PX],
]

export const CardFooter = makeCardSection<CardProps>(View, CARD_FOOTER_CLASSES)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
