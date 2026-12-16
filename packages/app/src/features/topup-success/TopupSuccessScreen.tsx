// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { CheckCircle2, ChevronRight } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TopupSuccessScreenProps } from '../../types'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  GLYPH_BOX_SIZES,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'

import { cardSurface, buttonAppearance, Button, Tappable } from '@ihui/ui-native'
/** Props 类型 re-export(单一来源 @ihui/types) */
export type { TopupSuccessScreenProps }

/**
 * 充值成功共享屏 — 纯 UI 渲染,平台无关
 *
 * 渲染成功图标 + 金额/订单号/时间 + 查看订单/返回首页按钮 + 常见问题入口
 * 弹窗等平台特定能力由 wrapper 注入
 */
export function TopupSuccessScreen({
  t,
  amount,
  orderId,
  time,
  onViewOrder,
  onGoHome,
  faqItems,
  onFaqVisibleChange,
  onBack,
  colorScheme = 'light',
  title,
  subtitle,
  notice,
  rows,
  secondaryLabel,
  primaryLabel,
  footerLink,
  showBack = true,
}: TopupSuccessScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  // 缺省仍是充值结果三行;调用方传 rows 时整卡由其驱动(如 VIP 开通成功的多字段订单卡)
  const detailRows = rows ?? [
    { label: '充值金额', value: `¥${amount.toFixed(2)}` },
    { label: '订单编号', value: orderId },
    { label: '充值时间', value: time ?? '' },
  ]

  return (
    <PageShell
      style={styles.container}
      header={
        showBack ? (
          <PageShell.Header>
            <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
            <Text style={styles.title}>{title ?? '充值结果'}</Text>
          </PageShell.Header>
        ) : null
      }
    >
      <View style={styles.body}>
        <CheckCircle2 size={64} color={tk.success.deep} />
        <Text style={styles.titleText}>{title ?? t('wallet.rechargeSuccess')}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        {notice ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}
        <View style={styles.card}>
          {detailRows.map((r, i) => (
            <Row
              key={`${r.label}-${i}`}
              label={r.label}
              value={r.value}
              onPress={r.onPress}
              tk={tk}
              styles={styles}
            />
          ))}
        </View>
        <View style={styles.actions}>
          <Tappable accessibilityRole="button" style={styles.secondaryBtn} onPress={onViewOrder}>
            <Text style={styles.secondaryText}>{secondaryLabel ?? '查看订单'}</Text>
          </Tappable>
          <Button variant="default" style={styles.primaryBtn} onPress={onGoHome}>
            <Text style={styles.primaryText}>{primaryLabel ?? '返回首页'}</Text>
          </Button>
          {faqItems && faqItems.length > 0 && onFaqVisibleChange && (
            <Tappable
              accessibilityRole="button"
              style={styles.faqLink}
              onPress={() => onFaqVisibleChange(true)}
            >
              <Text style={styles.faqText}>常见问题 ?</Text>
            </Tappable>
          )}
        </View>
        {footerLink ? (
          <Tappable accessibilityRole="button" style={styles.footer} onPress={footerLink.onPress}>
            <View style={styles.footerMain}>
              <Text style={styles.footerTitle}>{footerLink.title}</Text>
              <Text style={styles.footerDesc}>{footerLink.desc}</Text>
            </View>
            <ChevronRight size={ICON_SIZES['2xl']} color={tk.text.secondary} />
          </Tappable>
        ) : null}
      </View>
    </PageShell>
  )
}

function Row({
  label,
  value,
  onPress,
  tk,
  styles,
}: {
  label: string
  value: string
  onPress?: () => void
  tk: AppThemeTokens
  styles: ReturnType<typeof createStyles>
}) {
  const inner = (
    <>
      <Text style={[styles.rowLabel, { color: tk.text.secondary }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: tk.text.primary }]} numberOfLines={1}>
        {value}
      </Text>
    </>
  )
  return onPress ? (
    <Tappable
      accessibilityRole="button"
      style={styles.row}
      onPress={onPress}
      accessibilityLabel={`${label} ${value}`}
    >
      {inner}
    </Tappable>
  ) : (
    <View style={styles.row}>{inner}</View>
  )
}

const rowStyles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowLabel: { fontSize: rnType.body.size },
  rowValue: { fontSize: rnType.title.size, lineHeight: rnType.title.lineHeight, maxWidth: '60%' },
})

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    body: {
      flex: 1,
      alignItems: 'center',
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    },
    icon: { fontSize: GLYPH_BOX_SIZES.hero, marginTop: rnSpacing.md },
    titleText: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    subtitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    notice: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: rnRadius.md,
      paddingVertical: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      backgroundColor: tk.surface.card,
    },
    noticeText: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    card: {
      ...cardSurface(tk),
      width: '100%',
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing.md,
    },
    ...rowStyles,
    actions: { width: '100%', gap: rnSpacing.md, marginTop: rnSpacing.sm },
    secondaryBtn: {
      ...buttonAppearance(tk, 'secondary', 'touch'),
    },
    secondaryText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
    },
    primaryBtn: {
      ...buttonAppearance(tk, 'primary', 'touch'),
    },
    primaryText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    faqLink: { paddingVertical: rnSpacing['xs-loose'], alignSelf: 'center' },
    faqText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    footer: {
      ...cardSurface(tk),
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      padding: rnSpacing.md,
    },
    footerMain: { flex: 1, gap: rnSpacing['xs-loose'] },
    footerTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    footerDesc: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
