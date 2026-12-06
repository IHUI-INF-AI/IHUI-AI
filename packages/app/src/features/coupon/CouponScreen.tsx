// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, TouchableOpacity, FlatList, RefreshControl, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { CouponItem, CouponScreenProps, CouponStatus } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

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
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron
            onPress={onBack}
            label={t('common.back')}
            colorScheme={colorScheme}
            style={styles.backBtn}
          />
          <Text style={styles.title}>{t('coupon.title')}</Text>
          <Text style={styles.subtitle}>{t('coupon.subtitle')}</Text>
        </GlassHeader>
      }
    >
      <View style={styles.tabs}>
        {TABS.map((s) => {
          const active = s === activeTab
          return (
            <TouchableOpacity
              accessibilityRole="button"
              key={s}
              onPress={() => onSelectTab(s)}
              style={[styles.tab, active && styles.tabActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {t(TAB_KEYS[s]!)}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      {error ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={onRefresh}>
            <Text style={styles.retryText}>{t('coupon.retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : (
        <FlatList<CouponItem>
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listBody}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={<EmptyState title={t('coupon.empty')} colorScheme={colorScheme} />}
          renderItem={({ item }) => (
            <View style={styles.card}>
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
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={styles.useBtn}
                    onPress={() => onUseCoupon(item)}
                  >
                    <Text style={styles.useBtnText}>{t('coupon.use')}</Text>
                  </TouchableOpacity>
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
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.couponCenterBtn}
          onPress={onOpenCouponCenter}
        >
          <Text style={styles.couponCenterText}>{t('coupon.couponCenter')}</Text>
        </TouchableOpacity>
      ) : null}
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: { paddingHorizontal: rnSpacing['sm-loose'], paddingBottom: rnSpacing.sm },
    backBtn: { marginBottom: rnSpacing.sm },
    title: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.secondary },
    tabs: {
      flexDirection: 'row',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      gap: rnSpacing.sm,
    },
    tab: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.card,
    },
    tabActive: { backgroundColor: tk.brand.cta },
    tabText: { fontSize: rnType.body.size, color: tk.text.secondary },
    tabTextActive: { color: tk.surface.light },
    errorBar: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    errorText: { fontSize: rnType.body.size, color: tk.danger.deepText },
    retryText: { fontSize: rnType.body.size, color: tk.success.deepText },
    listBody: {
      gap: rnSpacing['sm-loose'],
      padding: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['3xl'],
    },
    card: {
      flexDirection: 'row',
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      overflow: 'hidden',
      backgroundColor: tk.surface.light,
    },
    cardLeft: {
      width: 96,
      padding: rnSpacing.lg,
      backgroundColor: tk.success.light,
      alignItems: 'center',
      justifyContent: 'center',
    },
    amountText: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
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
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    validText: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, color: tk.text.medium },
    statusBadge: {
      alignSelf: 'flex-start',
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
    },
    statusText: { fontSize: rnType.caption.size, color: tk.surface.light },
    /* 可用券「立即使用」小按钮(对齐 miniapp member/coupon 端内形态;仅宿主传 onUseCoupon 时出现) */
    useBtn: {
      alignSelf: 'flex-start',
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
    useBtnText: { fontSize: rnType.caption.size, color: tk.brand.ctaForeground },
    /* 底部「领券中心」通栏 CTA(仅宿主传 onOpenCouponCenter 时出现) */
    couponCenterBtn: {
      position: 'absolute',
      bottom: 16,
      alignSelf: 'center',
      left: 16,
      right: 16,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
    couponCenterText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
