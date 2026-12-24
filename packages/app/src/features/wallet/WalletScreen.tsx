// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { Coins } from 'lucide-react-native'
import { formatPrice, formatZhihui } from '@ihui/shared/utils'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { WalletFlowItem, WalletOverview, WalletScreenProps } from '../../types'

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { MoneyCtaButton } from '../../components/MoneyCtaButton'
import { MoneyNumberText } from '../../components/MoneyNumberText'
import { SectionHeader } from '../../components/SectionHeader'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'

import { cardSurface, Button, Refreshable } from '@ihui/ui-native'
import { ErrorToast } from '../../components/ErrorToast'
/** 钱包/Props 类型 re-export(单一来源 @ihui/types) */
export type { WalletOverview }

/** onFlowsPageChange 契约别名换算页码时的回落页大小(与 web / RN 宿主 PAGE_SIZE 一致) */
const FALLBACK_FLOWS_PAGE_SIZE = 20

/** 智汇值文本(1 元 = 100 智汇值,账内 1 单位即 1 智汇值;直接两位小数展示) */
function fenToYuan(points: number): string {
  return Number.isFinite(points) ? formatZhihui(points) : '—'
}

/** 真钱金额文本(分 → 元,提现/佣金口径仍按人民币展示) */
function yuanText(cents: number): string {
  return Number.isFinite(cents) ? formatPrice(cents) : '—'
}

/** 真钱金额动效统一走 MoneyNumberText 的最终值/滚动值格式化 */
function formatRmbValue(cents: number | undefined): string {
  return cents === undefined ? '—' : `¥${yuanText(Math.round(cents))}`
}
function formatRmbCount(cents: number): string {
  return `¥${yuanText(Math.round(cents))}`
}

/**
 * 钱包共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header + 4 个金额卡片(主色/次色区分) + 充值/提现按钮 + 下拉刷新。
 * 平台特定(导航 / API 调用)由 wrapper 通过 props 注入。
 */
export function WalletScreen({
  t,
  balance,
  loading,
  error,
  onRefresh,
  onAction,
  onBack,
  colorScheme = 'light',
  flows,
  overview,
  onRetryFlows,
  onLoadMoreFlows,
  onLogin,
  loginRequired,
  loginRequiredText,
  onFlowsPageChange,
  onRetry,
}: WalletScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  // 契约别名兼容:旧名优先,未传时回退到 onFlowsPageChange/onRetry/loginRequired 这一组契约名
  const flowsLoginRequired = loginRequired ?? flows?.loginRequired
  const flowsLoginText = loginRequiredText ?? t('wallet.loginRequiredHint')
  const retryFlows = onRetryFlows ?? onRetry
  const moreFlows =
    onLoadMoreFlows ??
    (onFlowsPageChange
      ? () =>
          onFlowsPageChange(Math.floor((flows?.items.length ?? 0) / FALLBACK_FLOWS_PAGE_SIZE) + 1)
      : undefined)

  // 四个金额同属「账户余额概览」,同层级同色;此前 primary/muted 交替是随手给的色,真机上看起来是两档不相干的数据。
  const cards: Array<{ label: string; value: number | null }> = balance
    ? [
        { label: t('wallet.balance'), value: balance.availableCents },
        { label: t('wallet.permanent'), value: balance.balanceCents },
        { label: t('wallet.dailyCredit'), value: balance.dailyCents },
        { label: t('wallet.frozen'), value: balance.frozenCents },
      ]
    : []
  const [primaryCard, ...secondaryCards] = cards
  const formatPointsValue = (points: number | undefined) =>
    points === undefined ? '—' : `${formatZhihui(points)} ${t('wallet.points')}`
  const formatPointsCount = (points: number) =>
    `${formatZhihui(points)} ${t('wallet.points')}`

  return (
    <PageShell
      style={styles.container}
      title={t('wallet.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {error ? <ErrorToast message={error} /> : null}

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.body}
        refreshControl={<Refreshable refreshing={loading && !!balance} onRefresh={onRefresh} />}
      >
        {loading && !balance ? (
          <ScreenSkeleton variant="card" count={1} colorScheme={colorScheme} />
        ) : !primaryCard ? (
          <ErrorState
            colorScheme={colorScheme}
            dense
            message={t('wallet.loadFailed')}
            onRetry={onRefresh}
          />
        ) : (
          <>
            <View style={styles.overviewSection}>
              <View style={styles.secondaryGrid}>
                {secondaryCards.map((c) => (
                  <View key={c.label} style={styles.secondaryCard}>
                    <Text style={styles.overviewLabel}>{c.label}</Text>
                    <View style={styles.moneyValueWrap}>
                      <MoneyNumberText
                        value={c.value ?? undefined}
                        format={formatPointsValue}
                        formatCount={formatPointsCount}
                        textStyle={[styles.overviewValue, { marginTop: 0 }]}
                        lineHeight={rnType.title.lineHeight}
                        baseColor={tk.text.primary}
                        tone="neutral"
                      />
                    </View>
                  </View>
                ))}
              </View>
            </View>
          </>
        )}

        {overview ? (
          <View style={styles.overviewSection}>
            <SectionHeader
              accent
              title={t('wallet.overviewTitle')}
              colorScheme={colorScheme}
              style={styles.sectionHeader}
            />
            <View style={styles.overviewGrid}>
              {[
                {
                  label: t('wallet.withdrawable'),
                  value: overview.withdrawableCents,
                  primary: true,
                },
                { label: t('wallet.withdrawalPending'), value: overview.withdrawalPendingCents },
                { label: t('wallet.commissionTotal'), value: overview.commissionTotalCents },
                { label: t('wallet.withdrawn'), value: overview.withdrawnCents },
              ].map((row) => (
                <View key={row.label} style={styles.overviewCard}>
                  <Text style={styles.overviewLabel}>{row.label}</Text>
                  <View style={styles.moneyValueWrap}>
                    <MoneyNumberText
                      value={row.value}
                      format={formatRmbValue}
                      formatCount={formatRmbCount}
                      textStyle={[
                        styles.overviewValue,
                        { marginTop: 0 },
                        row.primary ? styles.overviewValuePrimary : null,
                      ]}
                      lineHeight={rnType.title.lineHeight}
                      baseColor={row.primary ? tk.brandAccent.deep : tk.text.primary}
                      tone="money"
                    />
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {onAction && balance ? (
          <View style={styles.actions}>
            <MoneyCtaButton
              tone="obsidian"
              title={t('wallet.recharge')}
              icon={Coins}
              onPress={() => onAction('recharge')}
              accessibilityLabel={t('wallet.recharge')}
            />
            <View style={styles.secondaryActions}>
              <Button
                variant="secondary"
                size="md"
                accessibilityRole="button"
                style={styles.actionBtn}
                onPress={() => onAction('withdraw')}
              >
                {t('wallet.withdraw')}
              </Button>
              <Button
                variant="secondary"
                size="md"
                accessibilityRole="button"
                style={styles.actionBtn}
                onPress={() => onAction('income')}
              >
                {t('wallet.incomeDetail')}
              </Button>
            </View>
          </View>
        ) : null}

        {flows ? (
          <View style={styles.flowsSection}>
            <SectionHeader accent title={t('wallet.flowsTitle')} colorScheme={colorScheme} />

            {flowsLoginRequired ? (
              <View style={styles.flowState}>
                <Text style={styles.muted}>{flowsLoginText}</Text>
                {onLogin ? (
                  <Button
                    variant="default"
                    onPress={onLogin}
                    accessibilityLabel={t('wallet.goLogin')}
                  >
                    <Text style={styles.loginBtnText}>{t('wallet.goLogin')}</Text>
                  </Button>
                ) : null}
              </View>
            ) : flows.loading ? (
              <ScreenSkeleton variant="list" count={3} colorScheme={colorScheme} />
            ) : flows.error ? (
              <ErrorState
                message={flows.error}
                onRetry={retryFlows}
                retryLabel={t('wallet.flowsRetry')}
                colorScheme={colorScheme}
                dense
              />
            ) : flows.items.length === 0 ? (
              <EmptyState bare title={t('wallet.flowsEmpty')} colorScheme={colorScheme} />
            ) : (
              flows.items.map((item) => <FlowRow key={item.id} item={item} t={t} styles={styles} />)
            )}

            {!flowsLoginRequired &&
            !flows.loading &&
            !flows.error &&
            flows.items.length > 0 &&
            flows.items.length < flows.total &&
            moreFlows ? (
              <Button
                variant="outline"
                size="md"
                onPress={moreFlows}
                disabled={!!flows.loadingMore}
                accessibilityLabel={t('wallet.flowsLoadMore')}
              >
                <Text style={styles.moreText}>
                  {flows.loadingMore ? t('wallet.loading') : t('wallet.flowsLoadMore')} (
                  {flows.items.length}/{flows.total})
                </Text>
              </Button>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

interface FlowRowProps {
  item: WalletFlowItem
  t: WalletScreenProps['t']
  styles: ReturnType<typeof createStyles>
}

/** 窄屏卡片行:类型 + 金额(正负色) / 备注 / 时间 / 变动后余额 */
function FlowRow({ item, t, styles }: FlowRowProps) {
  const positive = item.amountCents >= 0
  const tone = positive ? styles.flowIn : styles.flowOut
  return (
    <View style={styles.flowRow}>
      <View style={styles.flowTop}>
        <Text style={styles.flowType}>{item.sourceLabel}</Text>
        <Text style={[styles.flowAmount, tone]}>
          {positive ? '+' : '-'}
          {fenToYuan(Math.abs(item.amountCents))} {t('wallet.points')}
        </Text>
      </View>
      <Text style={styles.flowMeta} numberOfLines={1}>
        {item.description && item.description.length > 0
          ? item.description
          : t('wallet.flowRemarkEmpty')}
      </Text>
      <Text style={styles.flowMeta}>{item.createdAtText}</Text>
      <Text style={styles.flowMeta}>
        {t('wallet.balanceAfter')}: {fenToYuan(item.balanceAfterCents)} {t('wallet.points')}
      </Text>
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    body: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    center: { alignItems: 'center', paddingVertical: rnSpacing['5xl'] },
    muted: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    overviewSection: {
      ...cardSurface(tk),
      marginBottom: rnSpacingFor.cardGap,
      padding: rnSpacing.md,
    },
    sectionHeader: { marginBottom: rnSpacing.sm },
    secondaryGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
    },
    secondaryCard: { flexGrow: 1, flexBasis: '28%', minWidth: 0 },
    overviewGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: rnSpacing.sm,
    },
    overviewCard: { width: '48%' },
    overviewLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    overviewValue: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    moneyValueWrap: {
      marginTop: rnSpacing['2xs'],
    },
    overviewValuePrimary: { color: tk.brandAccent.deep },
    actions: {
      gap: rnSpacing.sm,
      marginTop: rnSpacing.sm,
    },
    secondaryActions: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
    },
    // 充值主钮已收编 MoneyCtaButton 独占一行;本表只保留提现/收益明细两枚次级按钮等宽布局。
    actionBtn: {
      flex: 1,
    },
    flowsSection: { marginTop: rnSpacing['2xl'], gap: rnSpacing.sm },
    flowRow: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing['2xs'],
    },
    flowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    flowType: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    flowAmount: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
    },
    flowIn: { color: tk.success.deepText },
    flowOut: { color: tk.danger.deepText },
    flowNeutral: { color: tk.text.secondary },
    flowMeta: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    flowState: { alignItems: 'center', paddingVertical: rnSpacing.lg, gap: rnSpacing.sm },
    loginBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    moreText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.primary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠