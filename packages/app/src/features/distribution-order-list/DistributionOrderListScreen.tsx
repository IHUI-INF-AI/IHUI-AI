// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { statusText } from './distribution-order-status'
import { useMemo } from 'react'
import { View, Text, FlatList, StyleSheet, type ListRenderItem, type ViewStyle } from 'react-native'
import { SearchInput } from '../../components/SearchInput'
import { ClipboardList } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { DistributionOrderListScreenProps, TFunction } from '../../types'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadius,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { formatPrice } from '@ihui/shared/utils'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { CategoryMenu } from '../../components/category/CategoryMenu'

import { cardSurface, Loading, Tappable } from '@ihui/ui-native'
/** DistributionOrderListScreen props re-export(单一来源 @ihui/types) */
/**
 * 订单状态筛选：与 Web `/distribution/orders` 的 8 个订单状态 + 全部对齐。
 * 多于四格不再硬塞分段页签，统一改走全仓唯一的分类菜单（下拉选择 + 当前项回显）。
 */
const STATUS_FILTERS = [
  { key: 'all', labelKey: 'distributionOrders.tabAll' },
  { key: 'pending', labelKey: 'distributionOrders.tabPending' },
  { key: 'paid', labelKey: 'distributionOrders.statusPaid' },
  { key: 'shipped', labelKey: 'distributionOrders.statusShipped' },
  { key: 'completed', labelKey: 'distributionOrders.tabCompleted' },
  { key: 'cancelled', labelKey: 'distributionOrders.statusCancelled' },
  { key: 'refunding', labelKey: 'distributionOrders.statusRefunding' },
  { key: 'refunded', labelKey: 'distributionOrders.tabRefund' },
  { key: 'failed', labelKey: 'distributionOrders.statusFailed' },
] as const

const STATUS_LABEL_KEYS: Record<string, string> = {
  '0': 'distributionOrders.tabPending',
  pending: 'distributionOrders.tabPending',
  '1': 'distributionOrders.tabRefund',
  refunded: 'distributionOrders.tabRefund',
  '2': 'distributionOrders.tabCompleted',
  settled: 'distributionOrders.tabCompleted',
  finished: 'distributionOrders.tabCompleted',
}

function orderStatusLabel(status: string, t: TFunction): string {
  const key = STATUS_LABEL_KEYS[status]
  if (key) return t(key)
  return status ? statusText(status, t) : t('distributionOrders.statusUnknown')
}

function statusColor(status: string, tk: AppThemeTokens): string {
  if (['1', 'refunded', 'cancelled', 'failed'].includes(status)) return tk.danger.DEFAULT
  if (['2', 'settled', 'finished', 'completed', 'paid', 'shipped'].includes(status)) {
    return tk.success.DEFAULT
  }
  return tk.text.secondary
}

export function DistributionOrderListScreen({
  t,
  orders,
  keyword,
  activeTab,
  loading,
  loadingMore,
  errorText,
  onRetry,
  onSearch,
  onKeywordChange,
  onTabChange,
  onEndReached,
  onBack,
  onPressItem,
  colorScheme = 'light',
}: DistributionOrderListScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const filtered = keyword.trim()
    ? orders.filter(
        (o) =>
          (o.orderNo ?? o.orderId).toLowerCase().includes(keyword.toLowerCase()) ||
          o.userNickname.toLowerCase().includes(keyword.toLowerCase()),
      )
    : orders

  const renderCard = (item: (typeof orders)[number]) => (
    <View style={styles.orderCard}>
      <View style={styles.orderHeader}>
        <Text style={styles.orderLabel} numberOfLines={1}>
          {t('distributionOrders.orderNo', { orderId: item.orderNo ?? item.orderId })}
        </Text>
        <View style={[styles.statusTag, { backgroundColor: statusColor(item.status, tk) }]}>
          <Text style={styles.statusText}>{orderStatusLabel(item.status, t)}</Text>
        </View>
      </View>
      <Text style={styles.buyerText}>
        {t('distributionOrders.buyer', { name: item.userNickname })}
      </Text>
      <View style={styles.orderFooter}>
        <View style={styles.footerLeft}>
          <Text style={styles.amountText}>{'¥' + formatPrice(item.orderAmount)}</Text>
          <View style={styles.rateTag}>
            <Text style={styles.rateText}>{t('distributionOrders.rate', { rate: item.rate })}</Text>
          </View>
        </View>
        <View style={styles.footerRight}>
          <Text style={styles.commissionLabel}>{t('distributionOrders.commission')}</Text>
          <Text style={styles.commissionValue}>{'¥' + formatPrice(item.commissionAmount)}</Text>
        </View>
      </View>
      <Text style={styles.timeText}>
        {t('distributionOrders.orderedAt', { time: item.createdAt })}
      </Text>
    </View>
  )

  const renderItem: ListRenderItem<(typeof orders)[number]> = ({ item }) =>
    onPressItem ? (
      <Tappable
        accessibilityRole="button"
        onPress={() => onPressItem(item.orderId)}
        accessibilityLabel={t('common.viewDetail')}
      >
        {renderCard(item)}
      </Tappable>
    ) : (
      renderCard(item)
    )

  return (
    <PageShell
      style={styles.container}
      title={t('distributionOrders.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <View style={styles.searchWrap}>
        <SearchInput
          value={keyword}
          onChangeText={onKeywordChange}
          placeholder={t('distributionOrders.searchPlaceholder')}
          onSubmit={onSearch}
          colorScheme={colorScheme}
        />
      </View>
      {/* 订单状态筛选与 Web 对齐 8 种状态，统一走全仓唯一分类菜单 */}
      <CategoryMenu
        testID="distribution-order-tab-switch"
        colorScheme={colorScheme}
        selectedId={activeTab}
        onSelect={(id) => onTabChange(id)}
        style={styles.tabsSwitch}
        items={STATUS_FILTERS.map((item) => ({ id: item.key, label: t(item.labelKey) }))}
        placeholder={t('distributionOrders.tabAll')}
        panelTitle={t('distributionOrders.filterTitle')}
        triggerA11yLabel={t('distributionOrders.filterTitle')}
      />
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.3}
        ListEmptyComponent={
          loading ? (
            <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
          ) : errorText ? (
            // 有错误文案时先报错误并给重试:空态文案会被读成"本来就没有订单"
            <ErrorState
              message={errorText}
              onRetry={onRetry}
              retryLabel={t('common.retry')}
              colorScheme={colorScheme}
            />
          ) : (
            <EmptyState
              icon={<ClipboardList size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
              title={t('distributionOrders.empty')}
              colorScheme={colorScheme}
            />
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footerLoading}>
              <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} />
            </View>
          ) : null
        }
      />
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg } as ViewStyle,
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    searchWrap: { paddingTop: rnSpacing['md-loose'], paddingBottom: rnSpacing.sm },
    searchInputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: tk.surface.inputBg,
      borderRadius: rnRadiusFor.panel,
      paddingHorizontal: rnSpacing.md,
      height: rnControlHeight.touch,
    },
    searchInput: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
    },
    tabsSwitch: {
      marginBottom: rnSpacing.md,
    },
    listContent: {
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    },
    orderCard: {
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
    },
    orderHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    orderLabel: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    statusTag: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
    },
    statusText: {
      fontSize: rnType.caption.size,
      color: tk.surface.light,
      fontWeight: FONT_WEIGHTS.medium,
    },
    buyerText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    orderFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    footerLeft: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    amountText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    rateTag: {
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
    },
    rateText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    footerRight: { alignItems: 'flex-end' },
    commissionLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    commissionValue: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.danger.deepText,
    },
    timeText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    footerLoading: { paddingVertical: rnSpacing.md, alignItems: 'center' },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
