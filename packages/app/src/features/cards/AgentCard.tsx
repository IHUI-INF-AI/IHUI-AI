// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { formatRating } from './card-rating'
import {
  DISPLAY_GLYPH_SIZES,
  FONT_WEIGHTS,
  getRnHue,
  getRnHueTintOnly,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
  GLYPH_BOX_SIZES,
} from '@ihui/design-tokens'

import { Fragment, useMemo } from 'react'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AppIcon } from '@ihui/types'

import { cardSurface, AppImage, Tappable } from '@ihui/ui-native'
import { formatCompactCount, formatPriceCny } from '@ihui/shared/utils/format'
interface AgentCardProps {
  /** 图标组件(AppIcon)/URL(图片)/emoji 字符串 */
  icon: AppIcon | string
  name: string
  description: string
  /** 使用次数 */
  usageCount: number
  /** 创建者昵称 */
  creator?: string
  tags?: string[]
  /** 评分(如 4.5,显示 ★4.5) */
  rating?: number
  /** 是否免费(显示"免费"标签 vs "¥xx") */
  isFree?: boolean
  /** 价格(单位:分,若 isFree=false 显示) */
  price?: number
  /** 底部 slot(用于聊天按钮等) */
  footer?: ReactNode
  onPress?: () => void
  colorScheme?: 'light' | 'dark'
}

/**
 * AgentCard — AI 智能体卡(跨端共享)。
 *
 * 纯展示组件:图标(emoji 或 URL)+ 名称 + 描述 + 标签 + 使用次数 + 创建者。
 * 数据由调用方传入,样式遵循 packages/app 现有模式(StyleSheet + getTokens)。
 */
export function AgentCard({
  icon,
  name,
  description,
  usageCount,
  creator,
  tags,
  rating,
  isFree,
  price,
  footer,
  onPress,
  colorScheme = 'light',
}: AgentCardProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk, colorScheme), [tk, colorScheme])
  const showRating = typeof rating === 'number' && Number.isFinite(rating) && rating > 0
  const showPrice =
    typeof isFree === 'boolean' ||
    (typeof price === 'number' && Number.isFinite(price) && price >= 0)

  const priceNode = (() => {
    if (!showPrice) return null
    if (isFree === true) {
      return (
        <View style={styles.freeTag}>
          <Text style={styles.freeTagText}>免费</Text>
        </View>
      )
    }
    if (typeof price === 'number' && Number.isFinite(price) && price >= 0) {
      return <Text style={styles.price}>{formatPriceCny(price)}</Text>
    }
    return null
  })()

  const renderIcon = () => {
    if (typeof icon === 'function') {
      const IconComp = icon
      return <IconComp size={DISPLAY_GLYPH_SIZES.md} color={tk.text.primary} />
    }
    if (typeof icon === 'string' && icon.startsWith('http')) {
      return <AppImage source={{ uri: icon }} style={styles.iconImg} />
    }
    return <Text style={styles.iconEmoji}>{icon}</Text>
  }

  const inner = (
    <Fragment>
      <View style={styles.headRow}>
        <View style={styles.iconBox}>{renderIcon()}</View>
        <View style={styles.meta}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.description} numberOfLines={2}>
            {description}
          </Text>
        </View>
      </View>

      {tags && tags.length > 0 ? (
        <View style={styles.tagsRow}>
          {tags.slice(0, 3).map((tag, i) => (
            <View key={`${i}-${tag}`} style={styles.tag}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.footerRow}>
        <Text style={styles.footerText}>{formatCompactCount(usageCount)} 次使用</Text>
        {showRating ? (
          <Text style={styles.ratingText}>{formatRating(rating as number)}</Text>
        ) : null}
        {creator ? <Text style={styles.footerText}>by {creator}</Text> : null}
        <View style={styles.footerSpacer} />
        {priceNode}
      </View>

      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </Fragment>
  )

  if (onPress) {
    return (
      <Tappable accessibilityRole="button" onPress={onPress} style={styles.card}>
        {inner}
      </Tappable>
    )
  }
  return <View style={styles.card}>{inner}</View>
}

function createStyles(tk: AppThemeTokens, colorScheme: 'light' | 'dark') {
  const rnHue = getRnHue(colorScheme)
  const rnHueTintOnly = getRnHueTintOnly(colorScheme)
  const ICON_TINT = rnHue.emerald.tintStrong
  const FREE_TINT = rnHueTintOnly.green.tintStrong
  return StyleSheet.create({
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing['sm-loose'],
    },
    headRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md },
    iconBox: {
      width: rnSpacing['5xl'],
      height: rnSpacing['5xl'],
      borderRadius: rnRadiusFor.panel,
      backgroundColor: ICON_TINT,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    iconEmoji: { fontSize: GLYPH_BOX_SIZES.md, lineHeight: GLYPH_BOX_SIZES.md },
    iconImg: { width: rnSpacing['5xl'], height: rnSpacing['5xl'], borderRadius: rnRadiusFor.panel },
    meta: { flex: 1, gap: rnSpacing.xs },
    name: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    description: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['xs-loose'] },
    tag: {
      backgroundColor: tk.surface.muted,
      borderRadius: rnRadiusFor.chip,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    tagText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    footerRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md, flexWrap: 'wrap' },
    footerText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    ratingText: {
      fontSize: rnType.caption.size,
      color: tk.warning.amberText,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    footerSpacer: { flex: 1, minWidth: rnSpacing.sm},
    price: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.danger.deepText,
    },
    freeTag: {
      backgroundColor: FREE_TINT,
      borderRadius: rnRadiusFor.chip,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
    },
    freeTagText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    footer: { marginTop: rnSpacing.sm },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
