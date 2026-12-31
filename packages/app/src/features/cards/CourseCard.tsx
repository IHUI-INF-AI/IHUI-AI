// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { formatRating } from './card-rating'
import {
  FONT_WEIGHTS,
  ICON_SIZES,
  getRnHue,
  getRnHueTintOnly,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'

import { Fragment, useMemo } from 'react'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { BookOpen } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

import { Avatar, badgeBox, cardSurface, AppImage, Tappable } from '@ihui/ui-native'
import { formatCompactCount, formatPriceCny } from '@ihui/shared/utils/format'
import type { TFunction } from '../../types'

interface CourseCardProps {
  /** 翻译函数(跨端由调用方注入) */
  t: TFunction
  /** 封面 URL(缺省渲染课程占位底色 + 图标) */
  cover?: string
  title: string
  /** 讲师 */
  lecturer: string
  /** 讲师名后的补充信息(课时数等,可选) */
  lecturerMeta?: string
  /** 讲师行显示头像(默认 false,沿用「讲师 · 姓名」) */
  showLecturerAvatar?: boolean
  /** 价格(单位:分) */
  price: number
  /** 报名人数 */
  enrollCount: number
  /** 报名人数文案覆盖(调用方本地化时使用) */
  enrollText?: string
  /** 课程描述(2 行截断) */
  description?: string
  /** 难度等级 */
  level?: 'beginner' | 'intermediate' | 'advanced'
  /** 是否免费(若 true 显示"免费"标签,优先于 price) */
  isFree?: boolean
  /** 是否 VIP 课程(封面右上角显示 VIP 角标) */
  isVip?: boolean
  /** 评分 */
  rating?: number
  /** 标签 */
  tags?: string[]
  /** 封面高度(默认 128) */
  coverHeight?: number
  /** 底部 slot(用于报名按钮等) */
  footer?: ReactNode
  onPress?: () => void
  colorScheme?: 'light' | 'dark'
  style?: StyleProp<ViewStyle>
}

function levelLabel(level: 'beginner' | 'intermediate' | 'advanced', t: TFunction): string {
  if (level === 'beginner') return t('card.courseLevelBeginner')
  if (level === 'intermediate') return t('card.courseLevelIntermediate')
  return t('card.courseLevelAdvanced')
}

/**
 * CourseCard — 课程卡(跨端共享)。
 *
 * 纯展示组件:封面 + 标题 + 讲师 + 价格 + 报名人数。
 * 封面 Image 全宽贴顶,卡片 overflow:hidden 让图片遵循圆角。
 * 数据由调用方传入,样式遵循 packages/app 现有模式(StyleSheet + getTokens)。
 */
export function CourseCard({
  t,
  cover,
  title,
  lecturer,
  lecturerMeta,
  showLecturerAvatar,
  price,
  enrollCount,
  enrollText,
  description,
  level,
  isFree,
  isVip,
  rating,
  tags,
  coverHeight = 128,
  footer,
  onPress,
  colorScheme = 'light',
  style,
}: CourseCardProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk, colorScheme), [tk, colorScheme])
  const showRating = typeof rating === 'number' && Number.isFinite(rating) && rating > 0
  const freeActive = isFree === true

  const priceNode = freeActive ? (
    <View style={styles.freeTag}>
      <Text style={styles.freeTagText}>{t('card.free')}</Text>
    </View>
  ) : (
    <Text style={styles.price}>{formatPriceCny(price)}</Text>
  )

  const inner = (
    <Fragment>
      <View style={[styles.coverBox, { height: coverHeight }]}>
        {cover ? (
          <AppImage
            source={{ uri: cover }}
            style={styles.cover}
            resizeMode="cover"
            accessibilityLabel={title}
          />
        ) : (
          <View style={styles.coverPlaceholder}>
            <BookOpen size={ICON_SIZES['4xl']} color={tk.text.secondary} />
          </View>
        )}
        {isVip ? (
          <View style={styles.vipBadge}>
            <Text style={styles.vipBadgeText}>VIP</Text>
          </View>
        ) : null}
      </View>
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
          {showLecturerAvatar ? (
            <Avatar size="xs" name={lecturer} textColor={tk.text.primary} />
          ) : null}
          <Text style={styles.lecturer} numberOfLines={1}>
            {showLecturerAvatar ? lecturer : t('card.lecturerName', { name: lecturer })}
          </Text>
          {lecturerMeta ? <Text style={styles.lecturerMeta}>{lecturerMeta}</Text> : null}
          {level ? (
            <View style={styles.levelBadge}>
              <Text style={styles.levelText}>{levelLabel(level, t)}</Text>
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
          <Text style={styles.enroll} numberOfLines={1}>
            {enrollText ?? t('card.enrollCount', { count: formatCompactCount(enrollCount) })}
          </Text>
        </View>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </Fragment>
  )

  if (onPress) {
    return (
      <Tappable accessibilityRole="button" onPress={onPress} style={[styles.card, style]}>
        {inner}
      </Tappable>
    )
  }
  return <View style={[styles.card, style]}>{inner}</View>
}

function createStyles(tk: AppThemeTokens, colorScheme: 'light' | 'dark') {
  const rnHue = getRnHue(colorScheme)
  const rnHueTintOnly = getRnHueTintOnly(colorScheme)
  const FREE_TINT = rnHueTintOnly.green.tintStrong
  const LEVEL_TINT = rnHue.blue.tintStrong
  return StyleSheet.create({
    card: {
      ...cardSurface(tk),
      overflow: 'hidden',
    },
    coverBox: { width: '100%', backgroundColor: tk.surface.muted, overflow: 'hidden' },
    cover: { width: '100%', height: '100%' },
    coverPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    vipBadge: {
      ...badgeBox,
      position: 'absolute',
      top: rnSpacing.xs,
      right: rnSpacing.xs,
      backgroundColor: tk.brand.cta,
    },
    vipBadgeText: {
      ...rnType.badge,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.ctaForeground,
    },
    body: { padding: rnSpacingFor.cardPad, gap: rnSpacing.sm },
    title: {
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
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm, flexWrap: 'wrap' },
    lecturer: {
      flexShrink: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    lecturerMeta: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    levelBadge: {
      ...badgeBox,
      backgroundColor: LEVEL_TINT,
    },
    levelText: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brandAccent.deep,
    },
    ratingText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.warning.amberText,
      fontWeight: FONT_WEIGHTS.semibold,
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
    footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    price: {
      fontSize: rnType.subtitle.size,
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
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    enroll: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    footer: { marginTop: rnSpacing.sm },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
