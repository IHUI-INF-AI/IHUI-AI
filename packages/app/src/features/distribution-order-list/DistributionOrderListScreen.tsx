// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  type ListRenderItem,
  type ViewStyle,
} from 'react-native'
import { SearchInput } from '../../components/SearchInput'
import { ClipboardList } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { DistributionOrderListScreenProps } from '../../types'

import { FONT_WEIGHTS, rnControlHeight, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { formatPrice } from '@ihui/shared/utils'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

/** DistributionOrderListScreen props re-export(单一来源 @ihui/types) */
export type { DistributionOrderListScreenProps }

const TABS = [
  { key: 'all', label: '全部' },
  { key: '0', label: '待结算' },
  { key: '1', label: '退单' },
  { key: '2', label: '已完成' },
] as const

function statusText(status: string): string {
  switch (status) {
    case '0':
    case 'pending':
      return '待结算'
    case '1':
    case 'refunded':
      return '退单'
    case '2':
    case 'settled':
    case 'finished':
      return '已完成'
    default:
      return status || '未知'
  }
}

function statusColor(status: string, tk: AppThemeTokens): string {
  if (status === '1' || status === 'refunded') return tk.danger.DEFAULT
  if (status === '2' || status === 'settled' || status === 'finished') return tk.success.DEFAULT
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
          o.orderId.toLowerCase().includes(keyword.toLowerCase()) ||
          o.userNickname.toLowerCase().includes(keyword.toLowerCase()),
      )
    : orders

  const renderCard = (item: (typeof orders)[number]) => (
    <View style={styles.orderCard}>
      <View style={styles.orderHeader}>
        <Text style={styles.orderLabel} numberOfLines={1}>
          {'订单号:' + item.orderId}
        </Text>
        <View style={[styles.statusTag, { backgroundColor: statusColor(item.status, tk) }]}>
          <Text style={styles.statusText}>{statusText(item.status)}</Text>
        </View>
      </View>
      <Text style={styles.buyerText}>{'买家:' + item.userNickname}</Text>
      <View style={styles.orderFooter}>
        <View style={styles.footerLeft}>
          <Text style={styles.amountText}>{'¥' + formatPrice(item.orderAmount)}</Text>
          <View style={styles.rateTag}>
            <Text style={styles.rateText}>{'佣金 ' + item.rate + '%'}</Text>
          </View>
        </View>
        <View style={styles.footerRight}>
          <Text style={styles.commissionLabel}>本单佣金</Text>
          <Text style={styles.commissionValue}>{'¥' + formatPrice(item.commissionAmount)}</Text>
        </View>
      </View>
      <Text style={styles.timeText}>{'下单时间:' + item.createdAt}</Text>
    </View>
  )

  const renderItem: ListRenderItem<(typeof orders)[number]> = ({ item }) =>
    onPressItem ? (
      <TouchableOpacity
        accessibilityRole="button"
        activeOpacity={0.8}
        onPress={() => onPressItem(item.orderId)}
        accessibilityLabel={t('common.viewDetail')}
      >
        {renderCard(item)}
      </TouchableOpacity>
    ) : (
      renderCard(item)
    )

  return (
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>分销订单列表</Text>
        </GlassHeader>
      }
    >
      <View style={styles.searchWrap}>
        <SearchInput
          value={keyword}
          onChangeText={onKeywordChange}
          placeholder="搜索订单号或买家"
          onSubmit={onSearch}
          colorScheme={colorScheme}
        />
      </View>
      <View style={styles.tabsBar}>
        <View style={styles.tabsRow}>
          {TABS.map((tab) => (
            <TouchableOpacity
              accessibilityRole="button"
              key={tab.key}
              style={[styles.tab, activeTab === tab.key && styles.tabActive]}
              onPress={() => onTabChange(tab.key)}
            >
              <Text style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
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
              icon={<ClipboardList size={26} color={tk.text.secondary} />}
              title="暂无订单数据"
              colorScheme={colorScheme}
            />
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footerLoading}>
              <ActivityIndicator color={tk.brand.DEFAULT} />
            </View>
          ) : null
        }
      />
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg } as ViewStyle,
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.md,
      gap: rnSpacing.md,
    },
    title: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    searchWrap: { padding: rnSpacing['md-loose'], paddingBottom: rnSpacing.sm },
    searchInputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: tk.surface.muted,
      borderRadius: rnRadius.xl,
      paddingHorizontal: rnSpacing.md,
      height: rnControlHeight.touch,
    },
    searchInput: { flex: 1, fontSize: rnType.title.size, color: tk.text.primary },
    tabsBar: {
      paddingHorizontal: rnSpacing.md,
      paddingBottom: rnSpacing.md,
    },
    tabsRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
    },
    tab: {
      flex: 1,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.xl,
      backgroundColor: tk.surface.card,
      alignItems: 'center',
    },
    tabActive: {
      backgroundColor: tk.brand.cta,
    },
    tabText: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
    },
    tabTextActive: {
      color: tk.surface.light,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    listContent: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['2xl'],
      gap: rnSpacing.md,
    },
    orderCard: {
      backgroundColor: tk.surface.card,
      borderRadius: rnRadius.lg,
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
    },
    orderHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    orderLabel: { flex: 1, fontSize: rnType.body.size, color: tk.text.primary },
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
    buyerText: { fontSize: rnType.body.size, color: tk.text.secondary },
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
    rateText: { fontSize: rnType.caption.size, color: tk.text.secondary },
    footerRight: { alignItems: 'flex-end' },
    commissionLabel: { fontSize: rnType.caption.size, color: tk.text.secondary },
    commissionValue: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.danger.deepText,
    },
    timeText: { fontSize: rnType.body.size, color: tk.text.medium },
    footerLoading: { paddingVertical: rnSpacing.md, alignItems: 'center' },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
