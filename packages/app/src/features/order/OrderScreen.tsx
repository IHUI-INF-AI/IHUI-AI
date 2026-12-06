// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState, type ReactNode } from 'react'
import { View, Text, Image, FlatList, RefreshControl, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { CategoryInlineBar } from '../../components/category/CategoryInlineBar'
import type { AppOrderStatus, OrderItem, OrderScreenProps, OrderTab } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, PressableCard, ScreenSkeleton } from '../../components/ScreenStates'
import { TextField } from '../../components/TextField'
import { Tappable } from '@ihui/ui-native'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

/** 订单/Tab/Props 类型 re-export(单一来源 @ihui/types) */
export type { AppOrderStatus, OrderItem, OrderScreenProps, OrderTab }

/**
 * Tab 集对齐 Uniapp pages/user_order_list/index.vue tabList:
 * 全部 / 待支付 / 待收货 / 已完成 / 已退款(原 RN 多 paid 缺 refunded)。
 * 'shipped' 在后端映射为 'paid'(见 mobile-rn tabToStatus,对齐 Uniapp 待收货筛 status 1|2)。
 */
const TABS: OrderTab[] = ['all', 'pending', 'shipped', 'completed', 'refunded']

/**
 * 订单列表共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header + tab 切换栏 + 订单卡片列表 + 下拉刷新。
 * 平台特定(导航 / API 调用 / tab 切换拉取)由 wrapper 通过 props 注入。
 */
export function OrderScreen({
  t,
  items,
  activeTab,
  onSelectTab,
  loading,
  refreshing,
  error,
  onRefresh,
  onPressItem,
  onBack,
  colorScheme = 'light',
  // 上拉分页(可选注入,对齐 Uniapp onReachBottom → loadMore;未注入则列表不分页)
  onLoadMore,
  loadingMore = false,
  hasMore = true,
  onPay,
  listHeader,
}: OrderScreenProps & {
  /** 上拉加载下一页回调(平台注入,内部自行守卫 hasMore/loading) */
  onLoadMore?: () => void
  /** 是否正在加载下一页(控制 footer 提示) */
  loadingMore?: boolean
  /** 是否还有更多数据(控制 footer 提示) */
  hasMore?: boolean
  /**
   * 去支付回调(平台注入;共享屏内零 Taro、零 wx.requestPayment)。
   * 待支付行在注入后渲染「去支付」操作区;未注入则不渲染,保持列表原貌。
   */
  onPay?: (item: OrderItem) => void
  /**
   * 列表头部插槽(积分热力图等页面级附加卡)。
   * 由平台注入 ReactNode,共享屏只负责挂到 FlatList 头部,不耦合具体数据。
   */
  listHeader?: ReactNode
}) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  // 本地搜索关键词:匹配订单号 / 商品名(对齐 Uniapp user_order_list searchText 过滤,见 index.vue:195-197)
  const [keyword, setKeyword] = useState('')
  const filteredItems = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    if (!kw) return items
    return items.filter(
      (item) => item.orderNo.toLowerCase().includes(kw) || item.title.toLowerCase().includes(kw),
    )
  }, [items, keyword])

  const tabItems = useMemo(
    () => TABS.map((tab) => ({ id: tab, label: t(`order.tab.${tab}`) })),
    [t],
  )

  const statusColors = (status: AppOrderStatus) => {
    switch (status) {
      case 'pending':
        return { bg: tk.warning.amberLight, text: tk.warning.amberText }
      case 'paid':
        return { bg: tk.success.light, text: tk.success.deepText }
      case 'shipped':
        return { bg: tk.brand.DEFAULT, text: tk.surface.light }
      case 'completed':
        return { bg: tk.success.light, text: tk.success.deepText }
      case 'cancelled':
        return { bg: tk.danger.light, text: tk.danger.deepText }
      case 'refunded':
        return { bg: tk.surface.muted, text: tk.text.secondary }
      default:
        return { bg: tk.surface.muted, text: tk.text.secondary }
    }
  }

  return (
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('order.title')}</Text>
        </GlassHeader>
      }
    >
      <CategoryInlineBar
        items={tabItems}
        selectedId={activeTab}
        onSelect={onSelectTab}
        colorScheme={colorScheme}
        contentPaddingHorizontal={10}
        itemGap={8}
      />

      <TextField
        colorScheme={colorScheme}
        style={styles.searchInput}
        value={keyword}
        onChangeText={setKeyword}
        placeholder={t('order.searchPlaceholder')}
        placeholderTextColor={tk.text.secondary}
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
        accessibilityLabel={t('order.searchPlaceholder')}
      />

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item: OrderItem) => item.id}
          ListHeaderComponent={listHeader as unknown as never}
          renderItem={({ item }) => {
            const sc = statusColors(item.status)
            // 商品图信息块(有 image 时与图并排;无图直接平铺,保持现状不占位)
            const info = (
              <>
                <View style={styles.cardHead}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: sc.bg }]}>
                    <Text style={[styles.badgeText, { color: sc.text }]}>
                      {t(`order.status.${item.status}`)}
                    </Text>
                  </View>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.orderNo} numberOfLines={2}>
                    {item.orderNo}
                  </Text>
                  <Text style={styles.metaTime}>{item.createdAt}</Text>
                </View>
                <View style={styles.amountRow}>
                  <Text style={styles.amountLabel}>{t('order.amount')}</Text>
                  <Text style={styles.amountValue}>
                    {item.amount !== null ? `¥${item.amount.toFixed(2)}` : '—'}
                  </Text>
                </View>
              </>
            )
            return (
              <PressableCard
                style={styles.card}
                onPress={() => onPressItem(item)}
                colorScheme={colorScheme}
              >
                {item.image ? (
                  <View style={styles.cardBodyRow}>
                    <Image
                      source={{ uri: item.image }}
                      style={styles.cardImg}
                      resizeMode="cover"
                      accessibilityLabel={item.title}
                    />
                    <View style={styles.cardInfo}>{info}</View>
                  </View>
                ) : (
                  info
                )}
                {item.status === 'pending' && onPay ? (
                  <View style={styles.payRow}>
                    <Tappable
                      style={styles.payBtn}
                      onPress={() => onPay(item)}
                      accessibilityRole="button"
                      accessibilityLabel={t('order.pay')}
                    >
                      <Text style={styles.payBtnText}>{t('order.pay')}</Text>
                    </Tappable>
                  </View>
                ) : null}
              </PressableCard>
            )
          }}
          contentContainerStyle={styles.listBody}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={<EmptyState title={t('order.empty')} colorScheme={colorScheme} />}
          onEndReachedThreshold={0.2}
          onEndReached={onLoadMore ? () => onLoadMore() : undefined}
          ListFooterComponent={
            onLoadMore && filteredItems.length > 0 ? (
              <View style={styles.footer}>
                {loadingMore ? (
                  <Text style={styles.muted}>{t('common.loading')}</Text>
                ) : !hasMore ? (
                  <Text style={styles.muted}>{t('order.noMore')}</Text>
                ) : null}
              </View>
            ) : null
          }
        />
      )}
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    },
    title: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    searchInput: {
      marginHorizontal: rnSpacing['sm-loose'],
      marginTop: rnSpacing.xs,
      marginBottom: rnSpacing.xs,
      paddingHorizontal: rnSpacing.md,
      minHeight: rnControlHeight.medium,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
      fontSize: rnType.body.size,
      color: tk.text.primary,
    },
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    muted: { fontSize: rnType.body.size, color: tk.text.secondary, marginTop: rnSpacing.sm },
    // 上拉分页 footer:对齐 Uniapp loadMore 底部加载提示
    footer: { alignItems: 'center', paddingVertical: rnSpacing.lg },
    listBody: { padding: rnSpacing['sm-loose'] },
    card: {
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
      marginBottom: rnSpacing.md,
    },
    // 商品图 130×130 圆角(对齐 Uniapp card-img;无图不渲染)
    cardBodyRow: { flexDirection: 'row', gap: rnSpacing.md },
    cardImg: {
      width: 130,
      height: 130,
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.card,
    },
    cardInfo: { flex: 1 },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    badge: {
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
      overflow: 'hidden',
    },
    badgeText: { fontSize: rnType.caption.size },
    metaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
    },
    orderNo: {
      flexShrink: 1,
      marginRight: rnSpacing.sm,
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    metaTime: { fontSize: rnType.caption.size, color: tk.text.medium },
    amountRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
    },
    payRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: rnSpacing.sm },
    payBtn: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
    payBtnText: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    amountLabel: { fontSize: rnType.caption.size, color: tk.text.medium },
    amountValue: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
