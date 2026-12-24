// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { View, Text, FlatList, ScrollView, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { IncomeCommissionItem, IncomeScreenProps } from '@ihui/types'

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { formatPrice } from '@ihui/shared/utils'
import { MoneyNumberText } from '../../components/MoneyNumberText'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'

import { cardSurface, Button, buttonForeground } from '@ihui/ui-native'
/** 收益记录/Props 类型 re-export(单一来源 @ihui/types) */

/**
 * 收益 Tab(对齐 Uniapp pages/income/components/accumulation/index.vue tabList:
 * 全部 / 待结算 / 已结算 / 取消结算)。
 * 后端 /distribution/list 仅返回 status 0=invalid 1=active,无「待结算/取消结算」区分
 * (见 commission_flows.status 注释),故按 settled + cancelled 组合过滤,数据缺状态时对应 Tab 为空。
 */
/** 真钱金额动效统一走 MoneyNumberText 的最终值/滚动值格式化（分为原始单位） */
function formatRmbValue(cents: number | undefined): string {
  return cents === undefined ? '—' : `¥${formatPrice(Math.round(cents))}`
}
function formatRmbCount(cents: number): string {
  return `¥${formatPrice(Math.round(cents))}`
}

type IncomeTab = 'all' | 'pending' | 'settled' | 'cancelled'
const TABS: IncomeTab[] = ['all', 'pending', 'settled', 'cancelled']

/**
 * 收益记录共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header(返回 + 标题)+ loading/error 态
 * + 正常态 ScrollView(summaryCard[purple.light 背景,3 列 stats:今日/累计/可提现 + 提现按钮]
 * + sectionTitle + 状态 Tab 栏 + FlatList[scrollEnabled=false,佣金卡片 title + status + time + amount
 * + 关联订单 + 复制订单号按钮])。
 * 平台特定(导航 / API 调用 / 提现 / 剪贴板)由 wrapper 通过 props 注入。
 */
export function IncomeScreen({
  t,
  data,
  loading,
  error,
  onWithdraw,
  onBack,
  onRetry,
  colorScheme = 'light',
  // 复制订单号(可选注入:平台注入 Clipboard 行为,对齐 Uniapp copyOrderId → setClipboardData)
  onCopyOrder,
}: IncomeScreenProps & {
  /** 复制订单号回调(平台注入剪贴板实现 + 成功提示) */
  onCopyOrder?: (orderId: string) => void
  /** 真重试:壳侧重新发起同一 loader */
  onRetry?: () => void
}) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [activeTab, setActiveTab] = useState<IncomeTab>('all')

  // 按 Tab 过滤(对齐 Uniapp filteredList 语义)
  const filteredList = useMemo(() => {
    switch (activeTab) {
      case 'all':
        return data.list
      case 'settled':
        return data.list.filter((i) => i.settled && !i.cancelled)
      case 'pending':
        return data.list.filter((i) => !i.settled && !i.cancelled)
      case 'cancelled':
        return data.list.filter((i) => !!i.cancelled)
      default:
        return data.list
    }
  }, [data.list, activeTab])

  // 状态文案/配色:取消结算优先于已结算/待结算
  const statusOf = (item: IncomeCommissionItem): { text: string; colorStyle: object } => {
    if (item.cancelled) return { text: t('income.cancelled'), colorStyle: styles.statusCancelled }
    return item.settled
      ? { text: t('income.settled'), colorStyle: styles.statusSettled }
      : { text: t('income.pending'), colorStyle: styles.statusPending }
  }

  const handleCopy = (item: IncomeCommissionItem): void => {
    if (item.orderId) onCopyOrder?.(item.orderId)
  }

  if (loading) {
    return (
      <PageShell
        style={styles.container}
        title={t('income.title')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  if (error) {
    return (
      <PageShell
        style={styles.container}
        title={t('income.title')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        <ErrorState message={error} onRetry={onRetry} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  return (
    <PageShell
      style={styles.container}
      title={t('income.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>{t('income.today')}</Text>
              <View style={styles.moneyValueWrap}>
                <MoneyNumberText
                  value={data.todayCommission}
                  format={formatRmbValue}
                  formatCount={formatRmbCount}
                  textStyle={[styles.summaryValue, { marginTop: 0 }]}
                  lineHeight={rnType.heading.lineHeight}
                  baseColor={tk.text.primary}
                  tone="money"
                />
              </View>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>{t('income.total')}</Text>
              <View style={styles.moneyValueWrap}>
                <MoneyNumberText
                  value={data.totalEarnings}
                  format={formatRmbValue}
                  formatCount={formatRmbCount}
                  textStyle={[styles.summaryValue, { marginTop: 0 }]}
                  lineHeight={rnType.heading.lineHeight}
                  baseColor={tk.text.primary}
                  tone="money"
                />
              </View>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>{t('income.withdrawable')}</Text>
              <View style={styles.moneyValueWrap}>
                <MoneyNumberText
                  value={data.balance}
                  format={formatRmbValue}
                  formatCount={formatRmbCount}
                  textStyle={[styles.summaryValue, { marginTop: 0 }]}
                  lineHeight={rnType.heading.lineHeight}
                  baseColor={tk.text.primary}
                  tone="money"
                />
              </View>
            </View>
          </View>
          {/* 汇总第二行:待结算/已提现(数据源 GET /distribution/overview 的 pending/withdrawnCommission) */}
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>{t('income.pending')}</Text>
              <View style={styles.moneyValueWrap}>
                <MoneyNumberText
                  value={data.pendingCommission}
                  format={formatRmbValue}
                  formatCount={formatRmbCount}
                  textStyle={[styles.summaryValue, { marginTop: 0 }]}
                  lineHeight={rnType.heading.lineHeight}
                  baseColor={tk.text.primary}
                  tone="money"
                />
              </View>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>{t('income.withdrawn')}</Text>
              <View style={styles.moneyValueWrap}>
                <MoneyNumberText
                  value={data.withdrawnCommission}
                  format={formatRmbValue}
                  formatCount={formatRmbCount}
                  textStyle={[styles.summaryValue, { marginTop: 0 }]}
                  lineHeight={rnType.heading.lineHeight}
                  baseColor={tk.text.primary}
                  tone="money"
                />
              </View>
            </View>
          </View>
          <Button
            variant="default"
            onPress={onWithdraw}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          >
            <Text style={styles.withdrawBtnText}>{t('income.withdraw')}</Text>
          </Button>
        </View>

        <Text style={styles.sectionTitle}>{t('income.sectionTitle')}</Text>

        {/* 状态 Tab 栏(对齐 Uniapp tabList:全部/待结算/已结算/取消结算) */}
        {/* 状态筛选走全仓唯一分段页签(原横滑条自成一档) */}
        <SegmentedTabs
          testID="income-tab-switch"
          colorScheme={colorScheme}
          value={activeTab}
          onChange={(id) => setActiveTab(id as IncomeTab)}
          style={styles.tabsSwitch}
          items={TABS.map((tab) => ({ id: tab, label: t(`income.tab.${tab}`) }))}
        />

        <FlatList<IncomeCommissionItem>
          data={filteredList}
          keyExtractor={(item) => item.id}
          scrollEnabled={false}
          contentContainerStyle={{ gap: rnSpacingFor.cardGap }}
          ListEmptyComponent={<EmptyState title={t('income.empty')} colorScheme={colorScheme} />}
          renderItem={({ item }) => {
            const st = statusOf(item)
            return (
              <View style={styles.card}>
                <View style={styles.titleRow}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={[styles.cardStatus, st.colorStyle]}>{st.text}</Text>
                </View>
                <Text style={styles.cardBuyer} numberOfLines={1}>
                  {t('income.buyer', { name: item.title })}
                </Text>
                <View style={styles.metaRow}>
                  <Text style={styles.cardTime}>{item.time}</Text>
                  <Text style={styles.cardAmount}>+¥{item.amount}</Text>
                </View>
                {/* 关联订单 + 复制订单号按钮(对齐 Uniapp copyOrderId → setClipboardData) */}
                <View style={styles.copyRow}>
                  <Text style={styles.cardOrder} numberOfLines={1}>
                    {t('income.relatedOrder', { orderNo: item.orderId ?? '—' })}
                  </Text>
                  {item.orderId ? (
                    <Button
                      variant="brand-outline"
                      size="mini"
                      style={styles.copyBtn}
                      onPress={() => handleCopy(item)}
                      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                      accessibilityRole="button"
                      accessibilityLabel={t('income.copy')}
                    >
                      <Text style={styles.copyBtnText}>{t('income.copy')}</Text>
                    </Button>
                  ) : null}
                </View>
              </View>
            )
          }}
        />
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    body: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    summaryCard: {
      ...cardSurface(tk),
      paddingVertical: rnSpacing.md,
    },
    summaryRow: {
      flexDirection: 'row',
      marginBottom: rnSpacing.md,
    },
    summaryItem: { flex: 1, alignItems: 'center' },
    summaryLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    summaryValue: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    moneyValueWrap: {
      marginTop: rnSpacing.sm,
    },
    withdrawBtnText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    sectionTitle: {
      marginTop: rnSpacing.md,
      marginBottom: rnSpacing.sm,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    // 状态筛选栏:外观交给全仓唯一分段页签
    tabsSwitch: { marginVertical: rnSpacing.sm },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginRight: rnSpacing.sm,
    },
    cardStatus: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    statusSettled: { color: tk.success.deepText },
    statusPending: { color: tk.warning.amberText },
    // 取消结算(对齐 Uniapp 取消结算状态)
    statusCancelled: { color: tk.text.medium },
    // 下单人
    cardBuyer: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      marginTop: rnSpacing['xs-loose'],
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
    },
    cardTime: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    cardAmount: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    // 关联订单 + 复制按钮
    copyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
      gap: rnSpacing.sm,
    },
    cardOrder: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    copyBtn: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.xs,
    },
    copyBtnText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brand.DEFAULT,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠