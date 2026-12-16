// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, FlatList, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { CouponItem, CouponScreenProps, CouponStatus } from '../../types'

import { FONT_WEIGHTS, ICON_SIZES, rnSpacing, rnType, rnSpacingFor } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { Ticket } from 'lucide-react-native'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'

import { badgeBox, cardSurface, Button, Refreshable } from '@ihui/ui-native'
/** 优惠券/Props 类型 re-export(单一来源 @ihui/types) */
export type { CouponItem, CouponScreenProps, CouponStatus }

const TABS: CouponStatus[] = ['available', 'used', 'expired']

const TAB_KEYS: Record<CouponStatus, string> = {
  available: 'coupon.available',
  used: 'coupon.used',
  expired: 'coupon.expired',
}

/**
 * 优惠券列表共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header + tab 切换栏 + 横向布局优惠券卡片 + 下拉刷新。
 * 平台特定(导航 / API 调用 / tab 切换拉取 / 日期格式化)由 wrapper 通过 props 注入。
 */
export function CouponScreen({
  t,
  items,
  activeTab,
  onSelectTab,
  loading,
  refreshing,
  error,
  onRefresh,
  onBack,
  colorScheme = 'light',
  onUseCoupon,
  onOpenCouponCenter,
}: CouponScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const statusColor = (status: CouponStatus) => {
    if (status === 'available') return tk.brand.DEFAULT
    if (status === 'used') return tk.text.secondary
    return tk.danger.DEFAULT
  }

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron
            onPress={onBack}
            label={t('common.back')}
            colorScheme={colorScheme}
            style={styles.backBtn}
          />
          <Text style={styles.title}>{t('coupon.title')}</Text>
        </PageShell.Header>
      }
    >
      <View style={styles.heroWrap}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI COUPONS"
          title={t('coupon.title')}
          subtitle={t('coupon.heroSubtitle')}
          metric={{ value: String(items.length), label: t('coupon.heroCountLabel') }}
          icon={<Ticket size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
          testID="coupon-hero"
        />
      </View>
      {/* 券状态切换走全仓唯一分段页签 */}
      <SegmentedTabs
        testID="coupon-tab-switch"
        colorScheme={colorScheme}
        value={activeTab}
        onChange={(id) => onSelectTab(id as CouponStatus)}
        style={styles.tabsSwitch}
        items={TABS.map((s) => ({ id: s, label: t(TAB_KEYS[s]!) }))}
      />

      {error ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{error}</Text>
          <Button variant="ghost" size="sm" onPress={onRefresh}>
            <Text style={styles.retryText}>{t('coupon.retry')}</Text>
          </Button>
        </View>
      ) : null}

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : (
        <FlatList<CouponItem>
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listBody}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={<EmptyState title={t('coupon.empty')} colorScheme={colorScheme} />}
          renderItem={({ item }) => (
            <View style={styles.card} testID={`coupon-card-${item.id}`}>
              <View style={styles.cardLeft}>
                <Text style={styles.amountText}>¥{item.amount}</Text>
                <Text style={styles.minText}>
                  {t('coupon.minSpend', { amount: item.minSpend })}
                </Text>
              </View>
              <View style={styles.cardRight}>
                <Text style={styles.cardName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.validText}>
                  {t('coupon.validUntil')}: {item.validUntil}
                </Text>
                {onUseCoupon && item.status === 'available' ? (
                  <Button style={styles.useBtn} onPress={() => onUseCoupon(item)}>
                    {t('coupon.use')}
                  </Button>
                ) : (
                  <View style={[styles.statusBadge, { backgroundColor: statusColor(item.status) }]}>
                    <Text style={styles.statusText}>
                      {t(TAB_KEYS[item.status as CouponStatus]!)}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          )}
        />
      )}

      {/* 底部「领券中心」:宿主传入 onOpenCouponCenter 才渲染(RN 暂无领券列表页 ⇒ 不传即零变化)。
          absolute + alignSelf center 在 flex 容器内水平居中,不依赖具体屏宽。 */}
      {onOpenCouponCenter ? (
        <Button
          variant="default"
          size="touch"
          style={styles.couponCenterBtn}
          onPress={onOpenCouponCenter}
        >
          <Text style={styles.couponCenterText}>{t('coupon.couponCenter')}</Text>
        </Button>
      ) : null}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    backBtn: { marginBottom: rnSpacing.sm },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    heroWrap: { marginBottom: rnSpacing.sm },
    tabsSwitch: {
      marginVertical: rnSpacing.sm,
    },
    errorBar: {
      paddingVertical: rnSpacing.sm,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    errorText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    retryText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.success.deepText,
    },
    listBody: {
      gap: rnSpacing['sm-loose'],
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    card: {
      ...cardSurface(tk),
      flexDirection: 'row',
      overflow: 'hidden',
    },
    cardLeft: {
      width: 96,
      padding: rnSpacing.lg,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    amountText: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brandAccent.deep,
    },
    minText: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    cardRight: { flex: 1, padding: rnSpacing.md },
    cardName: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    validText: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    statusBadge: {
      ...badgeBox,
      alignSelf: 'flex-start',
      marginTop: rnSpacing.sm,
    },
    statusText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.surface.light,
    },
    /* 可用券「立即使用」小按钮(对齐 miniapp member/coupon 端内形态;仅宿主传 onUseCoupon 时出现) */
    useBtn: { alignSelf: 'flex-start', marginTop: rnSpacing.sm },
    /* 底部「领券中心」通栏 CTA(仅宿主传 onOpenCouponCenter 时出现) */
    couponCenterBtn: {
      position: 'absolute',
      bottom: 16,
      alignSelf: 'center',
      left: 16,
      right: 16,
    },
    couponCenterText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
