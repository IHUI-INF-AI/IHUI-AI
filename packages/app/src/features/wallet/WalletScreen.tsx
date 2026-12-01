// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import {
  ActivityIndicator,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  StyleSheet,
} from 'react-native'
import { formatPrice } from '@ihui/shared/utils'
import { resolveWalletFlowMeta } from '@ihui/shared/utils/wallet-flow-meta'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { WalletBalance, WalletFlowItem, WalletOverview, WalletScreenProps } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { ScreenSkeleton, ErrorState } from '../../components/ScreenStates'
import { glassHeaderStyle } from '../../theme/glass-header'

/** 钱包/Props 类型 re-export(单一来源 @ihui/types) */
export type { WalletBalance, WalletOverview, WalletScreenProps }

/** onFlowsPageChange 契约别名换算页码时的回落页大小(与 web / RN 宿主 PAGE_SIZE 一致) */
const FALLBACK_FLOWS_PAGE_SIZE = 20

/** 分 → 元文本,保留 2 位小数(展示格式化委托到唯一出口 @ihui/shared/utils 的 formatPrice,本处只兜非有限值) */
function fenToYuan(fen: number): string {
  return Number.isFinite(fen) ? formatPrice(fen) : '—'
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

  const cards: Array<{ label: string; value: number | null; tone: 'primary' | 'muted' }> = balance
    ? [
        { label: t('wallet.balance'), value: balance.balance, tone: 'primary' },
        { label: t('wallet.frozen'), value: balance.frozenBalance, tone: 'muted' },
        { label: t('wallet.totalRecharge'), value: balance.totalRecharge, tone: 'primary' },
        { label: t('wallet.totalWithdraw'), value: balance.totalWithdraw, tone: 'muted' },
      ]
    : []

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
        <Text style={styles.title}>{t('wallet.title')}</Text>
      </View>

      {error && cards.length > 0 ? <Text style={styles.errorText}>{error}</Text> : null}

      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={<RefreshControl refreshing={loading && !!balance} onRefresh={onRefresh} />}
      >
        {loading && !balance ? (
          <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
        ) : cards.length === 0 ? (
          // 2026-11-30 真机:余额区加载失败时,顶部红字与正中灰字各写一遍
          // 「加载失败」,且没有重试。无卡片时统一走标准错误态。
          <ErrorState
            message={error || t('wallet.loadFailed')}
            onRetry={onRefresh}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        ) : (
          cards.map((c) => (
            <View key={c.label} style={styles.card}>
              <Text style={styles.cardLabel}>{c.label}</Text>
              <Text style={[styles.cardValue, c.tone === 'muted' && styles.cardValueMuted]}>
                {c.value !== null && c.value !== undefined ? `¥ ${c.value.toFixed(2)}` : '—'}
              </Text>
            </View>
          ))
        )}

        {overview ? (
          <View style={styles.overviewSection}>
            <Text style={styles.overviewTitle}>{t('wallet.overviewTitle')}</Text>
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
                  <Text
                    style={[styles.overviewValue, row.primary ? styles.overviewValuePrimary : null]}
                  >
                    {fenToYuan(row.value)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {onAction && balance ? (
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.rechargeBtn}
              onPress={() => onAction('recharge')}
              activeOpacity={0.7}
            >
              <Text style={styles.rechargeBtnText}>{t('wallet.recharge')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.withdrawBtn}
              onPress={() => onAction('withdraw')}
              activeOpacity={0.7}
            >
              <Text style={styles.withdrawBtnText}>{t('wallet.withdraw')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.withdrawBtn}
              onPress={() => onAction('income')}
              activeOpacity={0.7}
            >
              <Text style={styles.withdrawBtnText}>{t('wallet.incomeDetail')}</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {flows ? (
          <View style={styles.flowsSection}>
            <Text style={styles.flowsTitle}>{t('wallet.flowsTitle')}</Text>

            {flowsLoginRequired ? (
              <View style={styles.flowState}>
                <Text style={styles.muted}>{flowsLoginText}</Text>
                {onLogin ? (
                  <TouchableOpacity
                    style={styles.loginBtn}
                    onPress={onLogin}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={t('wallet.goLogin')}
                  >
                    <Text style={styles.loginBtnText}>{t('wallet.goLogin')}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : flows.loading ? (
              <View style={styles.flowState}>
                <ActivityIndicator color={tk.text.secondary} />
                <Text style={styles.muted}>{t('wallet.loading')}</Text>
              </View>
            ) : flows.error ? (
              <View style={styles.flowState}>
                <Text style={styles.flowErrorText}>{flows.error}</Text>
                {retryFlows ? (
                  <TouchableOpacity
                    style={styles.retryBtn}
                    onPress={retryFlows}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={t('wallet.flowsRetry')}
                  >
                    <Text style={styles.retryText}>{t('wallet.flowsRetry')}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : flows.items.length === 0 ? (
              <View style={styles.flowState}>
                <Text style={styles.muted}>{t('wallet.flowsEmpty')}</Text>
              </View>
            ) : (
              flows.items.map((item) => <FlowRow key={item.id} item={item} t={t} styles={styles} />)
            )}

            {!flowsLoginRequired &&
            !flows.loading &&
            !flows.error &&
            flows.items.length > 0 &&
            flows.items.length < flows.total &&
            moreFlows ? (
              <TouchableOpacity
                style={[styles.moreBtn, flows.loadingMore && styles.moreBtnDisabled]}
                onPress={moreFlows}
                disabled={!!flows.loadingMore}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={t('wallet.flowsLoadMore')}
              >
                <Text style={styles.moreText}>
                  {flows.loadingMore ? t('wallet.loading') : t('wallet.flowsLoadMore')} (
                  {flows.items.length}/{flows.total})
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </View>
  )
}

interface FlowRowProps {
  item: WalletFlowItem
  t: WalletScreenProps['t']
  styles: ReturnType<typeof createStyles>
}

/** 窄屏卡片行:类型 + 金额(正负色) / 备注 / 时间 / 变动后余额 */
function FlowRow({ item, t, styles }: FlowRowProps) {
  const meta = resolveWalletFlowMeta(item.opType, item.quantity)
  const tone =
    meta.sign === 'positive'
      ? styles.flowIn
      : meta.sign === 'negative'
        ? styles.flowOut
        : styles.flowNeutral
  return (
    <View style={styles.flowRow}>
      <View style={styles.flowTop}>
        <Text style={styles.flowType}>{t('wallet.' + meta.labelKey)}</Text>
        <Text style={[styles.flowAmount, tone]}>
          {meta.isMoney ? (
            <>
              {meta.sign === 'positive' ? '+' : meta.sign === 'negative' ? '-' : ''}¥
              {fenToYuan(Math.abs(item.quantity))}
            </>
          ) : (
            <>{Math.abs(item.quantity)}</>
          )}
        </Text>
      </View>
      <Text style={styles.flowMeta} numberOfLines={1}>
        {item.remark && item.remark.length > 0 ? item.remark : t('wallet.flowRemarkEmpty')}
      </Text>
      <Text style={styles.flowMeta}>{item.createdAtText}</Text>
      <Text style={styles.flowMeta}>
        {t('wallet.flowBalance')}: ¥{fenToYuan(item.balanceAfter)}
      </Text>
    </View>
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

      ...glassHeaderStyle(tk),
    },
    title: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    body: { padding: rnSpacing['sm-loose'] },
    center: { alignItems: 'center', paddingVertical: rnSpacing['5xl'] },
    muted: { fontSize: rnType.body.size, color: tk.text.secondary },
    card: {
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
      marginBottom: rnSpacing.md,
    },
    cardLabel: { fontSize: rnType.body.size, color: tk.text.medium },
    cardValue: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    cardValueMuted: { color: tk.text.secondary },
    overviewSection: {
      marginBottom: rnSpacing.md,
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.card,
    },
    overviewTitle: {
      fontSize: rnType.body.size,
      fontWeight: '600',
      color: tk.text.primary,
      marginBottom: rnSpacing.sm,
    },
    overviewGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: rnSpacing.sm,
    },
    overviewCard: { width: '48%' },
    overviewLabel: { fontSize: rnType.caption.size, color: tk.text.medium },
    overviewValue: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.title.size,
      fontWeight: '600',
      color: tk.text.primary,
    },
    overviewValuePrimary: { color: tk.brandAccent.deep },
    actions: {
      flexDirection: 'row',
      gap: rnSpacing.md,
      marginTop: rnSpacing.sm,
    },
    rechargeBtn: {
      flex: 1,
      // 验收硬要求: 充值/提现并排同一视觉高度 50dp(44 的通用触控档会与提现按钮错位)
      height: 50,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rechargeBtnText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    withdrawBtn: {
      flex: 1,
      height: 50,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.light,
      alignItems: 'center',
      justifyContent: 'center',
    },
    withdrawBtnText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    flowsSection: { marginTop: rnSpacing['2xl'], gap: rnSpacing.sm },
    flowsTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    flowRow: {
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
      gap: rnSpacing['2xs'],
    },
    flowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    flowType: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    flowAmount: { fontSize: rnType.body.size, fontWeight: FONT_WEIGHTS.bold },
    flowIn: { color: tk.success.deepText },
    flowOut: { color: tk.danger.deepText },
    flowNeutral: { color: tk.text.secondary },
    flowMeta: { fontSize: rnType.label.size, color: tk.text.secondary },
    flowState: { alignItems: 'center', paddingVertical: rnSpacing.lg, gap: rnSpacing.sm },
    flowErrorText: { fontSize: rnType.label.size, color: tk.danger.deepText, textAlign: 'center' },
    // 流水分区重试原为一行白字,放在大块空区里不像按钮;落成与 ErrorState 同形的小胶囊。
    retryBtn: {
      height: rnControlHeight.compact,
      paddingHorizontal: rnSpacing['2xl'],
      borderRadius: rnControlHeight.compact / 2,
      backgroundColor: tk.text.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    retryText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.bg,
    },
    loginBtn: {
      height: rnControlHeight.medium,
      paddingHorizontal: rnSpacing['2xl'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    loginBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    moreBtn: {
      height: rnControlHeight.medium,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.medium,
      alignItems: 'center',
      justifyContent: 'center',
    },
    moreBtnDisabled: { opacity: 0.5 },
    moreText: { fontSize: rnType.label.size, color: tk.text.primary },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
