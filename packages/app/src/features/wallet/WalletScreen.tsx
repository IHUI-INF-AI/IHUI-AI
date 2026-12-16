// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { Wallet as WalletIcon } from 'lucide-react-native'
import { formatPrice } from '@ihui/shared/utils'
import { resolveWalletFlowMeta } from '@ihui/shared/utils/wallet-flow-meta'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { WalletBalance, WalletFlowItem, WalletOverview, WalletScreenProps } from '../../types'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnControlHeight,
  rnCssDark,
  rnCssLight,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { BrandHero } from '../../components/BrandHero'
import { SectionHeader } from '../../components/SectionHeader'
import { ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { TextField } from '../../components/TextField'

import { cardSurfaceRaised, Button, Loading, Tappable, Refreshable } from '@ihui/ui-native'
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
  convert,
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
        { label: t('wallet.balance'), value: balance.balance },
        { label: t('wallet.frozen'), value: balance.frozenBalance },
        { label: t('wallet.totalRecharge'), value: balance.totalRecharge },
        { label: t('wallet.totalWithdraw'), value: balance.totalWithdraw },
      ]
    : []
  const [primaryCard, ...secondaryCards] = cards

  return (
    <PageShell
      style={styles.container}
      title={t('wallet.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={<Refreshable refreshing={loading && !!balance} onRefresh={onRefresh} />}
      >
        {loading && !balance ? (
          <ScreenSkeleton variant="card" count={1} colorScheme={colorScheme} />
        ) : !primaryCard ? (
          <View style={styles.center}>
            <Text style={styles.muted}>{t('wallet.loadFailed')}</Text>
          </View>
        ) : (
          // 2026-12-17 品牌化:余额主卡改用共享 BrandHero(暖金纸感/墨色,亮暗同源),
          // 可用余额作为唯一主指标,其余三项收进下方次级指标条;大字号下数值自然换行。
          <>
            <BrandHero
              eyebrow="IHUI WALLET"
              title={t('wallet.title')}
              metric={{
                value:
                  primaryCard.value !== null && primaryCard.value !== undefined
                    ? `¥ ${primaryCard.value.toFixed(2)}`
                    : '—',
                label: primaryCard.label,
              }}
              icon={
                <WalletIcon
                  size={ICON_SIZES['2xl']}
                  color={colorScheme === 'dark' ? rnCssDark.masterGold : rnCssLight.masterGold}
                />
              }
              colorScheme={colorScheme}
              testID="wallet-hero"
              style={styles.heroCard}
            />
            <View style={styles.overviewSection}>
              <View style={styles.secondaryGrid}>
                {secondaryCards.map((c) => (
                  <View key={c.label} style={styles.secondaryCard}>
                    <Text style={styles.overviewLabel}>{c.label}</Text>
                    <Text style={styles.overviewValue}>
                      {c.value !== null && c.value !== undefined ? `¥ ${c.value.toFixed(2)}` : '—'}
                    </Text>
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

        {convert ? (
          <View style={styles.convertSection}>
            <View style={styles.convertHead}>
              <Text style={styles.convertTitle}>{t('wallet.convertTitle')}</Text>
              <Text style={styles.convertRule}>{t('wallet.convertRule')}</Text>
            </View>
            <View style={styles.convertRow}>
              <TextField
                colorScheme={colorScheme}
                style={styles.convertInput}
                value={convert.amount}
                onChangeText={convert.onAmountChange}
                keyboardType="number-pad"
                placeholder="100"
                accessibilityLabel={t('wallet.convertTitle')}
                editable={!convert.busy}
              />
              <Button
                variant="default"
                onPress={convert.onSubmit}
                disabled={convert.busy}
                accessibilityLabel={t('wallet.convertAction')}
              >
                <Text style={styles.convertBtnText}>
                  {convert.busy ? t('wallet.converting') : t('wallet.convertAction')}
                </Text>
              </Button>
            </View>
            <Text style={styles.convertHint}>{t('wallet.convertMinHint')}</Text>
            {convert.message ? <Text style={styles.convertMessage}>{convert.message}</Text> : null}
          </View>
        ) : null}

        {onAction && balance ? (
          <View style={styles.actions}>
            <Button
              variant="default"
              style={styles.rechargeBtn}
              onPress={() => onAction('recharge')}
            >
              <Text style={styles.rechargeBtnText}>{t('wallet.recharge')}</Text>
            </Button>
            <Button
              variant="secondary"
              size="md"
              accessibilityRole="button"
              style={styles.withdrawBtn}
              onPress={() => onAction('withdraw')}
            >
              <Text style={styles.withdrawBtnText}>{t('wallet.withdraw')}</Text>
            </Button>
            <Button
              variant="secondary"
              size="md"
              accessibilityRole="button"
              style={styles.withdrawBtn}
              onPress={() => onAction('income')}
            >
              <Text style={styles.withdrawBtnText}>{t('wallet.incomeDetail')}</Text>
            </Button>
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
              <View style={styles.flowState}>
                <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
                <Text style={styles.muted}>{t('wallet.loading')}</Text>
              </View>
            ) : flows.error ? (
              <View style={styles.flowState}>
                <Text style={styles.flowErrorText}>{flows.error}</Text>
                {retryFlows ? (
                  <Tappable
                    style={styles.retryBtn}
                    onPress={retryFlows}
                    accessibilityRole="button"
                    accessibilityLabel={t('wallet.flowsRetry')}
                  >
                    <Text style={styles.retryText}>{t('wallet.flowsRetry')}</Text>
                  </Tappable>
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
              <Button
                variant="outline"
                size="md"
                style={flows.loadingMore ? styles.moreBtnDisabled : undefined}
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
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    body: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    center: { alignItems: 'center', paddingVertical: rnSpacing['5xl'] },
    muted: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    heroCard: { marginBottom: rnSpacing.md },
    overviewSection: {
      ...cardSurfaceRaised(tk, 'subtle'),
      marginBottom: rnSpacing.md,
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
    overviewValuePrimary: { color: tk.brandAccent.deep },
    convertSection: {
      ...cardSurfaceRaised(tk, 'subtle'),
      marginBottom: rnSpacing.md,
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    convertHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    convertTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    convertRule: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    convertRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    convertInput: {
      flex: 1,
      minHeight: rnControlHeight.touch,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      borderRadius: rnRadius.lg,
      paddingHorizontal: rnSpacing.sm,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
    },
    convertBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    convertHint: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    convertMessage: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.brandAccent.deep,
    },
    actions: {
      flexDirection: 'row',
      gap: rnSpacing.md,
      marginTop: rnSpacing.sm,
    },
    rechargeBtn: {
      flex: 1,
      // 验收硬要求: 充值/提现并排同一视觉高度 50dp(44 的通用触控档会与提现按钮错位)
    },
    rechargeBtnText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    withdrawBtn: {
      flex: 1,
    },
    withdrawBtnText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    flowsSection: { marginTop: rnSpacing['2xl'], gap: rnSpacing.sm },
    flowRow: {
      ...cardSurfaceRaised(tk, 'subtle'),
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
    flowErrorText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.danger.deepText,
      textAlign: 'center',
    },
    retryBtn: { paddingHorizontal: rnSpacing.md, paddingVertical: rnSpacing.xs },
    retryText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    loginBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    moreBtnDisabled: { opacity: 0.5 },
    moreText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.primary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
