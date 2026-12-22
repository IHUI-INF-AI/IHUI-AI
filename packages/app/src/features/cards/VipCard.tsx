// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'

import { Fragment, useMemo } from 'react'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { getTokens, tokens as baseTokens, type AppThemeTokens } from '../../theme/tokens'
import { formatDateByTemplateRaw } from '@ihui/shared/utils/date-utils'
import { formatPriceCny } from '@ihui/shared/utils/format'
import { badgeTextStyle, badgeBox, Button, cardSurface, Tappable } from '@ihui/ui-native'

import type { TFunction } from '../../types'

export interface VipCardProps {
  /** 翻译函数(跨端由调用方注入) */
  t: TFunction
  /** VIP 等级 1-9 */
  level: number
  /** 到期时间(ISO 字符串) */
  expireDate: string
  /** 权益列表 */
  benefits: string[]
  /** 自定义等级文案(如"黄金会员",优先于默认"会员尊享"显示) */
  levelName?: string
  /** 剩余天数 */
  daysRemaining?: number
  /** 价格(单位:分,用于购买入口) */
  price?: number
  /** 购买按钮回调(若有 price 则显示按钮) */
  onPurchasePress?: () => void
  /** 底部 slot(用于自定义额外内容) */
  footer?: ReactNode
  onPress?: () => void
  colorScheme?: 'light' | 'dark'
}

/**
 * VipCard — VIP 会员卡(跨端共享)。
 *
 * 纯展示组件:等级徽章 + 到期时间 + 权益标签,数据由调用方传入。
 * 样式遵循 packages/app 现有模式(StyleSheet + getTokens),暗色模式经 colorScheme 切换。
 */
export function VipCard({
  t,
  level,
  expireDate,
  benefits,
  levelName,
  daysRemaining,
  price,
  onPurchasePress,
  footer,
  onPress,
  colorScheme = 'light',
}: VipCardProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const safeLevel = Math.max(1, Math.min(9, Math.trunc(level) || 1))
  const visibleBenefits = benefits.slice(0, 4)
  const overflow = benefits.length - visibleBenefits.length
  const showDays =
    typeof daysRemaining === 'number' && Number.isFinite(daysRemaining) && daysRemaining >= 0
  const showPurchase = typeof price === 'number' && Number.isFinite(price) && price >= 0

  const purchaseInner = (
    <Text style={styles.purchaseBtnText}>
      {showPurchase
        ? t('card.vipPurchaseWithPrice', { price: formatPriceCny(price as number) })
        : t('card.vipPurchase')}
    </Text>
  )

  const inner = (
    <Fragment>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <View style={styles.vipBadge}>
            <Text style={styles.vipBadgeText}>{`VIP${safeLevel}`}</Text>
          </View>
          <Text style={styles.title}>{levelName ?? t('card.vipDefaultTitle')}</Text>
        </View>
        <View style={styles.expireWrap}>
          {showDays ? (
            <Text style={styles.daysText}>{t('card.vipDaysRemaining', { days: daysRemaining ?? 0 })}</Text>
          ) : null}
          <Text style={styles.expireText}>
            {t('card.vipExpireAt', { date: formatDateByTemplateRaw(expireDate, 'YYYY-MM-DD') })}
          </Text>
        </View>
      </View>

      {visibleBenefits.length > 0 ? (
        <View style={styles.benefitsWrap}>
          {visibleBenefits.map((b, i) => (
            <View key={`${i}-${b}`} style={styles.benefitTag}>
              <Text style={styles.benefitText}>{b}</Text>
            </View>
          ))}
          {overflow > 0 ? (
            <View style={[styles.benefitTag, styles.overflowTag]}>
              <Text style={styles.benefitText}>{`+${overflow}`}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {showPurchase ? (
        <Button
          variant="vip"
          size="regular"
          style={styles.purchaseBtnSlot}
          onPress={onPurchasePress}
        >
          {purchaseInner}
        </Button>
      ) : null}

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

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    // 购买按钮槽位:只留 flex-start 布局档,金底/圆角/内距走共享 Button 的 vip 变体
    purchaseBtnSlot: {
      alignSelf: 'flex-start',
      paddingHorizontal: rnSpacing['sm-loose'],
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing.md,
    },
    headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    titleWrap: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    vipBadge: {
      ...badgeBox,
      backgroundColor: tk.warning.DEFAULT,
    },
    vipBadgeText: {
      ...badgeTextStyle,
      color: tk.warning.onAmber,
    },
    title: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    expireWrap: { alignItems: 'flex-end', gap: rnSpacing.xs },
    daysText: {
      fontSize: rnType.body.size,
      color: tk.warning.amberText,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    expireText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    benefitsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['xs-loose'] },
    benefitTag: {
      backgroundColor: tk.surface.card,
      borderRadius: rnRadiusFor.chip,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    overflowTag: {
      backgroundColor: 'transparent',
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
    },
    benefitText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    purchaseBtnText: {
      color: baseTokens.gray['800'],
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.bold,
    },
    footer: { marginTop: rnSpacing.sm },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
