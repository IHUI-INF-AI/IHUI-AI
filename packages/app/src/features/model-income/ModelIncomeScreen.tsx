// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  Modal,
  StyleSheet,
  RefreshControl,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { ModelIncomeItem, ModelIncomeScreenProps, ModelIncomeTab } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

/** ModelIncome 共享屏 — props 注入式跨端组件(纯 UI,不依赖平台 API) */
export type { ModelIncomeItem, ModelIncomeScreenProps, ModelIncomeTab }

const TABS: ModelIncomeTab[] = ['all', 'pending', 'settled']

function isSettled(status: string): boolean {
  return status === 'settled' || status === '2'
}

export function ModelIncomeScreen({
  t,
  items,
  summary,
  loading,
  refreshing,
  error,
  activeTab,
  onSelectTab,
  onRefresh,
  showWithdrawModal,
  onOpenWithdraw,
  onCloseWithdraw,
  onConfirmWithdraw,
  withdrawDisabled = false,
  loadingMore = false,
  hasMore = true,
  onLoadMore,
  onBack,
  onRetry,
  colorScheme = 'light',
}: ModelIncomeScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const accumulated = summary?.totalCommission ?? 0
  const withdrawable = summary?.availableCommission ?? 0
  const withdrawn = summary?.withdrawnCommission ?? 0
  const today = summary?.day ?? 0
  const pending = summary?.pendingCommission ?? 0

  const filteredItems = useMemo(
    () =>
      items.filter((i) =>
        activeTab === 'all'
          ? true
          : activeTab === 'pending'
            ? !isSettled(i.status ?? '')
            : isSettled(i.status ?? ''),
      ),
    [items, activeTab],
  )

  if (loading) {
    return <ScreenSkeleton variant="list" count={5} colorScheme={colorScheme} />
  }

  if (error) {
    return (
      <ErrorState
        message={error || t('common.loadFailed')}
        onRetry={onRetry}
        retryLabel={t('modelIncome.retry')}
        colorScheme={colorScheme}
      />
    )
  }

  const tabLabel = (tab: ModelIncomeTab): string => {
    if (tab === 'all') return t('modelIncome.tab.all')
    if (tab === 'pending') return t('modelIncome.tab.pending')
    return t('modelIncome.tab.settled')
  }

  return (
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.headerTitle}>{t('modelIncome.title')}</Text>
        </GlassHeader>
      }
    >
      <View style={styles.summaryCard}>
        <View style={styles.sumTop}>
          <Text style={styles.sumLabel}>
            {t('modelIncome.accumulated')}{' '}
            <Text style={styles.sumAmount}>{accumulated.toFixed(2)}</Text> {t('modelIncome.yuan')}
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.withdrawBtn, withdrawDisabled && styles.withdrawBtnDisabled]}
            onPress={onOpenWithdraw}
            disabled={withdrawDisabled}
            activeOpacity={0.8}
          >
            <Text style={styles.withdrawBtnText}>{t('modelIncome.withdrawBtn')}</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.sumRow}>
          <View style={styles.sumCol}>
            <Text style={styles.sumSubLabel}>{t('modelIncome.withdrawable')}</Text>
            <Text style={styles.sumSubAmount}>{withdrawable.toFixed(2)}</Text>
          </View>
          <View style={styles.sumCol}>
            <Text style={styles.sumSubLabel}>{t('modelIncome.withdrawn')}</Text>
            <Text style={styles.sumSubAmount}>{withdrawn.toFixed(2)}</Text>
          </View>
        </View>
        <View style={styles.sumFooter}>
          <View style={styles.sumFooterItem}>
            <Text style={styles.sumFooterLabel}>{t('modelIncome.today')}</Text>
            <Text style={styles.sumFooterVal}>{today.toFixed(2)}</Text>
          </View>
          <View style={styles.sumFooterItem}>
            <Text style={styles.sumFooterLabel}>{t('modelIncome.pending')}</Text>
            <Text style={styles.sumFooterVal}>{pending.toFixed(2)}</Text>
          </View>
        </View>
      </View>

      <Text style={styles.tip}>{t('modelIncome.tip')}</Text>

      <View style={styles.tabRow}>
        {TABS.map((tab) => {
          const active = tab === activeTab
          return (
            <TouchableOpacity
              accessibilityRole="button"
              key={tab}
              style={[styles.tabItem, active && styles.tabItemActive]}
              onPress={() => onSelectTab(tab)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{tabLabel(tab)}</Text>
            </TouchableOpacity>
          )
        })}
      </View>

      <FlatList
        data={filteredItems}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ padding: rnSpacing['sm-loose'] }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        ListEmptyComponent={<EmptyState title={t('modelIncome.empty')} colorScheme={colorScheme} />}
        onEndReached={onLoadMore}
        onEndReachedThreshold={0.3}
        ListFooterComponent={
          loadingMore ? (
            <Text style={styles.footer}>{t('common.loading')}</Text>
          ) : items.length > 0 && !hasMore ? (
            <Text style={styles.footer}>{t('common.noMore')}</Text>
          ) : null
        }
        renderItem={({ item }) => {
          const settled = isSettled(item.status ?? '')
          return (
            <View style={styles.card}>
              {item.orderId || item.status ? (
                <View style={styles.cardHead}>
                  {item.orderId ? (
                    <Text style={styles.cardOrder} numberOfLines={1}>
                      {t('modelIncome.orderLabel')} {item.orderId}
                    </Text>
                  ) : (
                    <View style={{ flex: 1 }} />
                  )}
                  {item.status ? (
                    <Text
                      style={[
                        styles.cardStatus,
                        settled ? styles.statusSettled : styles.statusPending,
                      ]}
                    >
                      {tabLabel(settled ? 'settled' : 'pending')}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              {item.createdAt ? <Text style={styles.cardTime}>{item.createdAt}</Text> : null}
              <View style={styles.cardMain}>
                {item.userNickname ? (
                  <View style={styles.cardAvatar}>
                    <Text style={styles.cardAvatarText}>{item.userNickname.charAt(0)}</Text>
                  </View>
                ) : null}
                {item.userNickname || item.orderAmount !== undefined || item.rate !== undefined ? (
                  <View style={styles.cardInfo}>
                    {item.userNickname ? (
                      <Text style={styles.cardName} numberOfLines={1}>
                        {item.userNickname}
                      </Text>
                    ) : null}
                    {item.orderAmount !== undefined || item.rate !== undefined ? (
                      <Text style={styles.cardMeta}>
                        {item.orderAmount !== undefined
                          ? `${t('modelIncome.orderLabel')} ¥${item.orderAmount.toFixed(2)}`
                          : null}
                        {item.orderAmount !== undefined && item.rate !== undefined ? ' · ' : null}
                        {item.rate !== undefined
                          ? `${t('modelIncome.rateLabel')} ${item.rate}%`
                          : null}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
                {item.commissionAmount !== undefined ? (
                  <Text style={styles.cardAmount}>+¥{item.commissionAmount.toFixed(2)}</Text>
                ) : null}
              </View>
            </View>
          )
        }}
      />

      <Modal
        visible={showWithdrawModal}
        transparent
        animationType="slide"
        onRequestClose={onCloseWithdraw}
      >
        <View
          style={styles.modalMask}
          accessibilityViewIsModal
          onAccessibilityEscape={onCloseWithdraw}
        >
          <View style={styles.modalBody}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>{t('modelIncome.withdrawModal.title')}</Text>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={onCloseWithdraw}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.modalClose}>{t('common.cancel')}</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>
              {t('modelIncome.withdrawModal.subtitle')} ¥{withdrawable.toFixed(2)}
            </Text>
            {/*
              唯一渠道、不可切换 —— 这里原本是带 activeOpacity={0.8} 的 TouchableOpacity,
              却没有 onPress:按下去有按压反馈、松手什么也不发生,用户只会以为卡了。
              右侧单选圈本来就是实心(brand 底 + brandAccent 描边)= 已选中态,
              所以静态展示才和事实一致:不是"选项",是"本次只能走微信"。
            */}
            <View style={styles.payOption}>
              <View style={styles.payLeft}>
                <View style={styles.payIcon}>
                  <Text style={styles.payIconText}>{t('modelIncome.withdrawModal.wechat')}</Text>
                </View>
                <Text style={styles.payName}>{t('modelIncome.withdrawModal.wechat')}</Text>
              </View>
              <View style={styles.payRadio} />
            </View>
            <Text style={styles.modalNote}>{t('modelIncome.withdrawModal.moreMethods')}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.modalBtn}
              onPress={onConfirmWithdraw}
              activeOpacity={0.8}
            >
              <Text style={styles.modalBtnText}>{t('modelIncome.withdrawModal.confirm')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    headerTitle: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    summaryCard: {
      marginHorizontal: rnSpacing['sm-loose'],
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.muted,
    },
    sumTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    sumLabel: { fontSize: rnType.body.size, color: tk.text.medium },
    sumAmount: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    withdrawBtn: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
    withdrawBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.light,
    },
    withdrawBtnDisabled: { opacity: 0.5 },
    sumRow: { flexDirection: 'row', marginTop: rnSpacing.lg },
    sumCol: { flex: 1 },
    sumSubLabel: { fontSize: rnType.body.size, color: tk.text.secondary },
    sumSubAmount: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    sumFooter: {
      flexDirection: 'row',
      marginTop: rnSpacing['md-loose'],
      padding: rnSpacing['sm-loose'],
      borderRadius: rnRadius.xl,
      backgroundColor: tk.surface.muted,
    },
    sumFooterItem: { flex: 1 },
    sumFooterLabel: { fontSize: rnType.caption.size, color: tk.text.secondary },
    sumFooterVal: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    tip: {
      marginHorizontal: rnSpacing['sm-loose'],
      marginTop: rnSpacing['sm-loose'],
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    tabRow: {
      flexDirection: 'row',
      marginHorizontal: rnSpacing['sm-loose'],
      marginTop: rnSpacing.md,
      padding: rnSpacing.xs,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.surface.card,
    },
    tabItem: {
      flex: 1,
      height: 32,
      borderRadius: rnRadius.xl,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabItemActive: { backgroundColor: tk.surface.light },
    tabText: { fontSize: rnType.body.size, color: tk.text.secondary },
    tabTextActive: { color: tk.text.primary, fontWeight: FONT_WEIGHTS.semibold },
    card: {
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
    },
    cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardOrder: { flex: 1, fontSize: rnType.body.size, color: tk.text.secondary },
    cardStatus: { fontSize: rnType.caption.size, fontWeight: FONT_WEIGHTS.semibold },
    statusSettled: { color: tk.brand.DEFAULT },
    statusPending: { color: tk.brandAccent.deep },
    cardTime: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, color: tk.text.medium },
    cardMain: { flexDirection: 'row', alignItems: 'center', marginTop: rnSpacing['sm-loose'] },
    cardAvatar: {
      width: 44,
      height: 44,
      borderRadius: rnRadius['2xl'],
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: rnSpacing['sm-loose'],
    },
    cardAvatarText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardInfo: { flex: 1 },
    cardName: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardMeta: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, color: tk.text.medium },
    cardAmount: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brandAccent.deep,
    },
    footer: {
      paddingVertical: rnSpacing.md,
      textAlign: 'center',
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    modalMask: { flex: 1, justifyContent: 'flex-end', backgroundColor: tk.overlay.modal },
    modalBody: {
      backgroundColor: tk.surface.light,
      borderTopLeftRadius: rnRadius['2xl'],
      borderTopRightRadius: rnRadius['2xl'],
      padding: rnSpacing.xl,
    },
    modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    modalTitle: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    modalClose: { fontSize: rnType.body.size, color: tk.text.secondary },
    modalSub: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.medium },
    payOption: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing.lg,
      paddingVertical: rnSpacing.sm,
    },
    payLeft: { flexDirection: 'row', alignItems: 'center' },
    payIcon: {
      width: 36,
      height: 36,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: rnSpacing.md,
    },
    payIconText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.light,
    },
    payName: { fontSize: rnType.title.size, color: tk.text.primary },
    payRadio: {
      width: 18,
      height: 18,
      borderRadius: '50%',
      borderWidth: 2,
      borderColor: tk.brandAccent.deep,
      backgroundColor: tk.brand.cta,
    },
    modalNote: { marginTop: rnSpacing.md, fontSize: rnType.caption.size, color: tk.text.medium },
    modalBtn: {
      marginTop: rnSpacing.xl,
      height: 44,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalBtnText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.light,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
