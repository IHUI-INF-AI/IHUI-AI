// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, FlatList, ScrollView, Pressable, StyleSheet } from 'react-native'
import { ChevronRight } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'
import type { ModelIncomeItem, ModelIncomeScreenProps, ModelIncomeTab } from '../../types'

import {
  FONT_WEIGHTS,
  ICON_SIZES,
  STROKE_WIDTH,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { MoneyNumberText } from '../../components/MoneyNumberText'
import {
  moneyNumberFormatYuan,
  moneyNumberFormatYuanCount,
} from '@ihui/shared/ui'

import {
  AppModal,
  Avatar,
  cardSurface,
  Button,
  buttonForeground,
  Input,
  Sheet,
  Refreshable,
  Radio,
} from '@ihui/ui-native'
/** ModelIncome 共享屏 — props 注入式跨端组件(纯 UI,不依赖平台 API) */
export type { ModelIncomeItem, ModelIncomeTab }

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
  feeTip,
  cashEntry,
  cashDetail,
  withdrawAmountModal,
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

  if (cashDetail) {
    return (
      <PageShell
        style={styles.container}
        title={cashDetail.title}
        onBack={cashDetail.onBack}
        backLabel={cashDetail.backLabel}
        colorScheme={colorScheme}
      >
        <ScrollView contentContainerStyle={styles.cashListBody}>
          <Button
            variant="ghost"
            size="mini"
            onPress={cashDetail.onBack}
            style={styles.cashBackLink}
          >
            <Text style={styles.cashBackText}>{cashDetail.backLabel}</Text>
          </Button>
          {cashDetail.loading ? (
            <Text style={styles.cashLoading}>{cashDetail.loadingText}</Text>
          ) : cashDetail.items.length > 0 ? (
            cashDetail.items.map((item) => (
              <View key={item.id} style={styles.cashItem}>
                <View style={styles.cashItemMain}>
                  <Text style={styles.cashAmount}>{item.amountText}</Text>
                  <Text style={styles.cashTime}>{item.time}</Text>
                </View>
                <Text style={styles.cashStatus}>{item.status}</Text>
              </View>
            ))
          ) : (
            <EmptyState
              title={cashDetail.emptyTitle}
              aiPrompt={cashDetail.emptyAiPrompt}
              colorScheme={colorScheme}
            />
          )}
        </ScrollView>
      </PageShell>
    )
  }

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
    <PageShell
      style={styles.container}
      title={t('modelIncome.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <View style={styles.summaryCard}>
        <View style={styles.sumTop}>
          <View style={styles.sumLeading}>
            <Text style={styles.sumLabel}>{t('modelIncome.accumulated')}</Text>
            <MoneyNumberText
              value={accumulated}
              format={moneyNumberFormatYuan}
              formatCount={moneyNumberFormatYuanCount}
              textStyle={styles.sumAmount}
              lineHeight={rnType.subtitle.lineHeight}
              baseColor={tk.text.primary}
              tone="money"
            />
            <Text style={styles.sumLabel}>{t('modelIncome.yuan')}</Text>
          </View>
          <Button onPress={onOpenWithdraw} disabled={withdrawDisabled}>
            {t('modelIncome.withdrawBtn')}
          </Button>
        </View>
        <View style={styles.sumRow}>
          <View style={styles.sumCol}>
            <Text style={styles.sumSubLabel}>{t('modelIncome.withdrawable')}</Text>
            <View style={styles.moneyValueWrap}>
              <MoneyNumberText
                value={withdrawable}
                format={moneyNumberFormatYuan}
                formatCount={moneyNumberFormatYuanCount}
                textStyle={[styles.sumSubAmount, { marginTop: 0 }]}
                lineHeight={rnType.subtitle.lineHeight}
                baseColor={tk.text.primary}
                tone="money"
              />
            </View>
          </View>
          <View style={styles.sumCol}>
            <Text style={styles.sumSubLabel}>{t('modelIncome.withdrawn')}</Text>
            <View style={styles.moneyValueWrap}>
              <MoneyNumberText
                value={withdrawn}
                format={moneyNumberFormatYuan}
                formatCount={moneyNumberFormatYuanCount}
                textStyle={[styles.sumSubAmount, { marginTop: 0 }]}
                lineHeight={rnType.subtitle.lineHeight}
                baseColor={tk.text.primary}
                tone="money"
              />
            </View>
          </View>
        </View>
        <View style={styles.sumFooter}>
          <View style={styles.sumFooterItem}>
            <Text style={styles.sumFooterLabel}>{t('modelIncome.today')}</Text>
            <View style={styles.moneyValueWrap}>
              <MoneyNumberText
                value={today}
                format={moneyNumberFormatYuan}
                formatCount={moneyNumberFormatYuanCount}
                textStyle={[styles.sumFooterVal, { marginTop: 0 }]}
                lineHeight={rnType.title.lineHeight}
                baseColor={tk.text.primary}
                tone="money"
              />
            </View>
          </View>
          <View style={styles.sumFooterItem}>
            <Text style={styles.sumFooterLabel}>{t('modelIncome.pending')}</Text>
            <View style={styles.moneyValueWrap}>
              <MoneyNumberText
                value={pending}
                format={moneyNumberFormatYuan}
                formatCount={moneyNumberFormatYuanCount}
                textStyle={[styles.sumFooterVal, { marginTop: 0 }]}
                lineHeight={rnType.title.lineHeight}
                baseColor={tk.text.primary}
                tone="money"
              />
            </View>
          </View>
        </View>
      </View>

      <Text style={styles.tip}>{t('modelIncome.tip')}</Text>
      {feeTip ? <Text style={styles.feeTip}>{feeTip}</Text> : null}
      {cashEntry ? (
        <Button
          variant="ghost"
          size="mini"
          onPress={cashEntry.onPress}
          style={styles.cashEntry}
        >
          <Text style={styles.cashEntryLabel}>{cashEntry.label}</Text>
          <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
        </Button>
      ) : null}

      {/* 收益状态切换走全仓唯一分段页签 */}
      <SegmentedTabs
        testID="model-income-tab-switch"
        colorScheme={colorScheme}
        value={activeTab}
        onChange={(id) => onSelectTab(id as (typeof TABS)[number])}
        style={styles.tabSwitch}
        items={TABS.map((tab) => ({ id: tab, label: tabLabel(tab) }))}
      />

      <FlatList
        data={filteredItems}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{
          paddingTop: rnSpacingFor.pagePadTop,
          paddingBottom: rnSpacingFor.pageBottom,
        }}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        ItemSeparatorComponent={() => <View style={{ height: rnSpacingFor.cardGap }} />}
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
                  <Avatar
                    size={'md'}
                    name={item.userNickname}
                    textColor={tk.text.primary}
                    style={{ marginRight: rnSpacing['sm-loose'] }}
                  />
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

      <Sheet
        open={showWithdrawModal}
        onOpenChange={(next) => {
          if (!next) onCloseWithdraw()
        }}
        title={t('modelIncome.withdrawModal.title')}
        // 内容自带下边距,不加统一间距
        contentGap={false}
        headerAction={
          <Button
            variant="ghost"
            size="mini"
            onPress={onCloseWithdraw}
            accessibilityLabel={t('common.cancel')}
          >
            {t('common.cancel')}
          </Button>
        }
      >
        <Text style={styles.modalSub}>
          {t('modelIncome.withdrawModal.subtitle')} ¥{withdrawable.toFixed(2)}
        </Text>
        {/*
          唯一渠道、不可切换 —— 这里原本是带按压淡出属性的容器，却没有 onPress:按下去有按压反馈、松手什么也不发生,用户只会以为卡了。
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
          <Radio checked />
        </View>
        <Text style={styles.modalNote}>{t('modelIncome.withdrawModal.moreMethods')}</Text>
        <Button variant="default" style={styles.modalBtn} onPress={onConfirmWithdraw}>
          <Text style={styles.modalBtnText}>{t('modelIncome.withdrawModal.confirm')}</Text>
        </Button>
      </Sheet>

      <AppModal
        visible={withdrawAmountModal?.visible ?? false}
        variant="fade"
        onRequestClose={() => withdrawAmountModal?.onCancel()}
      >
        {withdrawAmountModal ? (
          <Pressable style={styles.modalOverlay} onPress={withdrawAmountModal.onCancel}>
            <Pressable style={styles.modalCard} onPress={(event) => event.stopPropagation()}>
              <Text style={styles.modalTitle}>{withdrawAmountModal.title}</Text>
              <Text style={styles.modalAvailable}>{withdrawAmountModal.availableLabel}</Text>
              <View style={styles.amountField}>
                <Text style={styles.amountSymbol}>¥</Text>
                <Input
                  value={withdrawAmountModal.amountValue}
                  onChangeText={withdrawAmountModal.onAmountChange}
                  placeholder={withdrawAmountModal.placeholder}
                  accessibilityLabel={withdrawAmountModal.placeholder}
                  keyboardType="decimal-pad"
                  style={styles.amountInput}
                />
              </View>
              <Button
                variant="ghost"
                size="mini"
                onPress={withdrawAmountModal.onAll}
                style={styles.allRow}
              >
                <Text style={styles.allText}>{withdrawAmountModal.allLabel}</Text>
              </Button>
              <View style={styles.modalActions}>
                <Button
                  variant="tertiary"
                  style={styles.modalButton}
                  onPress={withdrawAmountModal.onCancel}
                >
                  {withdrawAmountModal.cancelLabel}
                </Button>
                <Button
                  style={styles.modalButton}
                  loading={Boolean(withdrawAmountModal.submitting)}
                  disabled={Boolean(withdrawAmountModal.submitting)}
                  onPress={withdrawAmountModal.onConfirm}
                >
                  {withdrawAmountModal.confirmLabel}
                </Button>
              </View>
            </Pressable>
          </Pressable>
        ) : null}
      </AppModal>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    summaryCard: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
    },
    sumTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    sumLeading: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: rnSpacing['2xs'],
    },
    sumLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    sumAmount: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    sumRow: { flexDirection: 'row', marginTop: rnSpacing.lg },
    sumCol: { flex: 1 },
    sumSubLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    sumSubAmount: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    moneyValueWrap: {
      marginTop: rnSpacing.sm,
    },
    sumFooter: {
      flexDirection: 'row',
      marginTop: rnSpacing['md-loose'],
      padding: rnSpacing['sm-loose'],
      borderRadius: rnRadiusFor.panel,
      backgroundColor: 'transparent',
    },
    sumFooterItem: { flex: 1 },
    sumFooterLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    sumFooterVal: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    tip: {
      marginTop: rnSpacing['sm-loose'],
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    tabSwitch: { marginTop: rnSpacing.md },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    },
    cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardOrder: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    cardStatus: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    statusSettled: { color: tk.brand.DEFAULT },
    statusPending: { color: tk.brandAccent.deep },
    cardTime: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    cardMain: { flexDirection: 'row', alignItems: 'center', marginTop: rnSpacing['sm-loose'] },
    cardInfo: { flex: 1 },
    cardName: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardMeta: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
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
    modalSub: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    feeTip: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    cashEntry: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
      paddingHorizontal: 0,
      paddingVertical: rnSpacing.sm,
    },
    cashEntryLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brandAccent.deep,
    },
    cashListBody: {
      padding: rnSpacing.lg,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    cashBackLink: {
      alignSelf: 'flex-start',
      paddingVertical: rnSpacing.sm,
      marginBottom: rnSpacing.sm,
    },
    cashBackText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    cashLoading: {
      paddingVertical: rnSpacing.xl,
      textAlign: 'center',
      fontSize: rnType.body.size,
      color: tk.text.medium,
    },
    cashItem: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: rnSpacingFor.cardPad,
      marginBottom: rnSpacingFor.cardGap,
    },
    cashItemMain: { flex: 1, marginRight: rnSpacing.sm },
    cashAmount: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cashTime: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    cashStatus: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: tk.overlay.modal,
      justifyContent: 'center',
      padding: rnSpacing['2xl'],
    },
    modalCard: {
      backgroundColor: tk.surface.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      borderRadius: rnRadiusFor.panel,
      padding: rnSpacing['md-loose'],
    },
    modalTitle: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      textAlign: 'center',
    },
    modalAvailable: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
      textAlign: 'center',
    },
    amountField: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: rnSpacing.lg,
      paddingHorizontal: rnSpacing.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      borderRadius: rnRadiusFor.panel,
    },
    amountSymbol: {
      marginRight: rnSpacing.sm,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    amountInput: {
      flex: 1,
      height: 48,
      paddingHorizontal: 0,
      borderWidth: 0,
      color: tk.text.primary,
      fontSize: rnType.subtitle.size,
      backgroundColor: 'transparent',
    },
    allRow: {
      alignSelf: 'flex-end',
      paddingHorizontal: 0,
      paddingVertical: rnSpacing.sm,
      marginTop: rnSpacing.xs,
    },
    allText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.brandAccent.deep,
    },
    modalActions: {
      flexDirection: 'row',
      gap: rnSpacing['sm-loose'],
      marginTop: rnSpacing['xs-loose'],
    },
    modalButton: { flex: 1 },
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
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: rnSpacing.md,
    },
    payIconText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    payName: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
    },
    modalNote: {
      marginTop: rnSpacing.md,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    modalBtn: {
      marginTop: rnSpacing.xl,
    },
    modalBtnText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
