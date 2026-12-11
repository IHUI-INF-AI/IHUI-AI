// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  FONT_WEIGHTS,
  rnHue,
  rnHueTintOnly,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'

import { Fragment, useMemo } from 'react'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

import { AppImage } from '@ihui/ui-native'
import { formatPrice as formatPriceShared } from '@ihui/shared/utils/format'
export interface CourseCardProps {
  /** 封面 URL */
  cover: string
  title: string
  /** 讲师 */
  lecturer: string
  /** 价格(单位:分) */
  price: number
  /** 报名人数 */
  enrollCount: number
  /** 课程描述(2 行截断) */
  description?: string
  /** 难度等级 */
  level?: 'beginner' | 'intermediate' | 'advanced'
  /** 是否免费(若 true 显示"免费"标签,优先于 price) */
  isFree?: boolean
  /** 评分 */
  rating?: number
  /** 标签 */
  tags?: string[]
  /** 底部 slot(用于报名按钮等) */
  footer?: ReactNode
  onPress?: () => void
  colorScheme?: 'light' | 'dark'
}

const FREE_TINT = rnHueTintOnly.green.tintStrong
const LEVEL_TINT = rnHue.blue.tintStrong

function formatPrice(cents: number): string {
  if (!Number.isFinite(cents) || cents < 0) return '¥0.00'
  return `¥${formatPriceShared(cents)}`
}

function formatCount(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '0'
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}

function formatRating(r: number): string {
  if (!Number.isFinite(r) || r < 0) return '★0'
  return `★${r.toFixed(1)}`
}

function levelLabel(level: 'beginner' | 'intermediate' | 'advanced'): string {
  if (level === 'beginner') return '入门'
  if (level === 'intermediate') return '进阶'
  return '高级'
}

/**
 * CourseCard — 课程卡(跨端共享)。
 *
 * 纯展示组件:封面 + 标题 + 讲师 + 价格 + 报名人数。
 * 封面 Image 全宽贴顶,卡片 overflow:hidden 让图片遵循圆角。
 * 数据由调用方传入,样式遵循 packages/app 现有模式(StyleSheet + getTokens)。
 */
export function CourseCard({
  cover,
  title,
  lecturer,
  price,
  enrollCount,
  description,
  level,
  isFree,
  rating,
  tags,
  footer,
  onPress,
  colorScheme = 'light',
}: CourseCardProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const showRating = typeof rating === 'number' && Number.isFinite(rating) && rating > 0
  const freeActive = isFree === true

  const priceNode = freeActive ? (
    <View style={styles.freeTag}>
      <Text style={styles.freeTagText}>免费</Text>
    </View>
  ) : (
    <Text style={styles.price}>{formatPrice(price)}</Text>
  )

  const inner = (
    <Fragment>
      <AppImage
        source={{ uri: cover }}
        style={styles.cover}
        resizeMode="cover"
        accessibilityLabel={title}
      />
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {description ? (
          <Text style={styles.description} numberOfLines={2}>
            {description}
          </Text>
        ) : null}
        <View style={styles.metaRow}>
          <Text style={styles.lecturer}>讲师 · {lecturer}</Text>
          {level ? (
            <View style={styles.levelBadge}>
              <Text style={styles.levelText}>{levelLabel(level)}</Text>
            </View>
          ) : null}
          {showRating ? (
            <Text style={styles.ratingText}>{formatRating(rating as number)}</Text>
          ) : null}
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
          {priceNode}
          <Text style={styles.enroll}>{formatCount(enrollCount)} 报名</Text>
        </View>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </Fragment>
  )

  if (onPress) {
    return (
      // 按压态样式不得写在 Pressable 的 style 上(守门 131 那一型):Pressable 注册过
      // cssInterop,函数形态声明被展开成空对象,整份内联样式静默消失。
      // 卡面档(底色/描边/圆角/overflow)落到内层 View 的数组形态;封面 Image 的 width 100%
      // 仍相对该内层盒解析,外层无档时由父容器给槽位,与下面那条纯 View 分支渲染出逐字节
      // 相同的盒子 —— 两条分支本来就同用 styles.card。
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
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: 'transparent',
    },
    pressed: { opacity: 0.6 },
    cover: { width: '100%', height: 128, backgroundColor: tk.surface.card },
    body: { padding: rnSpacingFor.cardPad, gap: rnSpacing.sm },
    title: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    description: { fontSize: rnType.body.size, color: tk.text.secondary },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm, flexWrap: 'wrap' },
    lecturer: { fontSize: rnType.body.size, color: tk.text.secondary },
    levelBadge: {
      backgroundColor: LEVEL_TINT,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
    },
    levelText: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brandAccent.deep,
    },
    ratingText: {
      fontSize: rnType.caption.size,
      color: tk.warning.amberText,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['xs-loose'] },
    tag: {
      backgroundColor: tk.surface.card,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: 3,
    },
    tagText: { fontSize: rnType.caption.size, color: tk.text.secondary },
    footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    price: {
      fontSize: rnType.subtitle.size,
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
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    enroll: { fontSize: rnType.caption.size, color: tk.text.medium },
    footer: { marginTop: rnSpacing.sm },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
