// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  FONT_WEIGHTS,
  rnHue,
  rnHueTintOnly,
  rnRadius,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'

import { Fragment, useMemo } from 'react'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AppIcon } from '@ihui/types'

import { AppImage } from '@ihui/ui-native'
import { formatPrice as formatPriceShared } from '@ihui/shared/utils/format'
export interface AgentCardProps {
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

const ICON_TINT = rnHue.emerald.tintStrong
const FREE_TINT = rnHueTintOnly.green.tintStrong

function formatCount(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '0'
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}

function formatPrice(cents: number): string {
  if (!Number.isFinite(cents) || cents < 0) return '¥0.00'
  return `¥${formatPriceShared(cents)}`
}

function formatRating(r: number): string {
  if (!Number.isFinite(r) || r < 0) return '★0'
  return `★${r.toFixed(1)}`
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
  const styles = useMemo(() => createStyles(tk), [tk])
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
      return <Text style={styles.price}>{formatPrice(price)}</Text>
    }
    return null
  })()

  const renderIcon = () => {
    if (typeof icon === 'function') {
      const IconComp = icon
      return <IconComp size={48} color={tk.text.primary} />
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
        <Text style={styles.footerText}>{formatCount(usageCount)} 次使用</Text>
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
      // 按压态样式不得写在 Pressable 的 style 上(守门 131 那一型):Pressable 注册过
      // cssInterop,函数形态声明被展开成空对象,整份内联样式静默消失。
      // 卡面档(底色/描边/圆角/padding/gap)落到内层 View 的数组形态;gap 仍作用在同一批
      // 子元素上(内层 View 就是这些子元素的父),外层无档时由父容器给槽位,与下面那条纯
      // View 分支渲染出逐字节相同的盒子 —— 两条分支本来就同用 styles.card。
      <Pressable accessibilityRole="button" onPress={onPress}>
        {({ pressed }) => (
          <View style={[styles.card, pressed ? styles.pressed : null]}>{inner}</View>
        )}
      </Pressable>
    )
  }
  return <View style={styles.card}>{inner}</View>
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    card: {
      backgroundColor: tk.surface.card,
      borderRadius: rnRadius.lg,
      padding: rnSpacing['md-loose'],
      gap: rnSpacing['sm-loose'],
      borderWidth: 1,
      borderColor: 'transparent',
    },
    pressed: { opacity: 0.6 },
    headRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md },
    iconBox: {
      width: 48,
      height: 48,
      borderRadius: rnRadius.xl,
      backgroundColor: ICON_TINT,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    iconEmoji: { fontSize: rnType.display.size },
    iconImg: { width: 48, height: 48, borderRadius: rnRadius.xl },
    meta: { flex: 1, gap: rnSpacing.xs },
    name: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    description: { fontSize: rnType.body.size, color: tk.text.secondary },
    tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['xs-loose'] },
    tag: {
      backgroundColor: tk.surface.card,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: 3,
    },
    tagText: { fontSize: rnType.caption.size, color: tk.text.secondary },
    footerRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md, flexWrap: 'wrap' },
    footerText: { fontSize: rnType.caption.size, color: tk.text.medium },
    ratingText: {
      fontSize: rnType.caption.size,
      color: tk.warning.amberText,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    footerSpacer: { flex: 1, minWidth: 8 },
    price: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.danger.deepText,
    },
    freeTag: {
      backgroundColor: FREE_TINT,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
    },
    freeTagText: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    footer: { marginTop: rnSpacing.sm },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
