// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { Text, View, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { WithdrawScreenProps } from '../../types'

import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { TextField } from '../../components/TextField'
import { resolveWithdrawSegments } from './view-model'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { cardSurface, Button, Tappable } from '@ihui/ui-native'
import { ErrorToast } from '../../components/ErrorToast'
import { FieldError } from '../../components/FieldError'
/** 提现共享屏 — props 注入式跨端组件(表单状态由 wrapper 管理) */
export type { WithdrawScreenProps }

/**
 * 提现余额可选注入 props(接入点):
 * 真实来源为 @ihui/api-client wallet.getBalance()(GET /api/wallet/balance)的 balance 字段,
 * 由 wrapper 拉取后通过 balance prop 传入。未注入时兜底展示 0.00。
 */
export interface WithdrawBalanceOptions {
  /** 可提现余额(元),由 wrapper 经 wallet.getBalance() 注入 */
  balance?: number
  /**
   * 已格式化的余额文本(可选,2026-12-06 增补)。
   * Web 用 formatCnyCents 出千分位(`1,234.56`),共享屏 toFixed(2) 没有千分位;
   * 给了就直接显示,不再重算,避免该页收编后金额样式降级。
   */
  balanceText?: string
}

export function WithdrawScreen({
  t,
  amount,
  bankCardId,
  loading,
  error,
  toastError,
  success,
  onAmountChange,
  onBankCardIdChange,
  onSubmit,
  onBack,
  colorScheme = 'light',
  balance,
  methods,
  method,
  onMethodChange,
  accountInfo,
  onAccountInfoChange,
  onFillAll,
  recordsLabel,
  onRecords,
  texts,
  submitting = false,
  bankCards,
  selectedBankCardId,
  onSelectBankCard,
  stats,
  statsTitle,
  balanceText,
}: WithdrawScreenProps & WithdrawBalanceOptions) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const tx = texts ?? {}
  const seg = resolveWithdrawSegments({
    methods,
    accountInfo,
    onAccountInfoChange,
    onFillAll,
    recordsLabel,
    onRecords,
  })
  const busy = loading || submitting

  return (
    <PageShell
      style={styles.container}
      title={tx.title ?? t('withdraw.title')}
      onBack={onBack}
      backLabel={tx.back ?? t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={tx.title ?? t('withdraw.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="withdraw-hero"
      />
      <View style={styles.body}>
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>
            {tx.availableBalance ?? t('withdraw.availableBalance')}
          </Text>
          <Text style={styles.balanceValue}>{balanceText ?? (balance ?? 0).toFixed(2)}</Text>
        </View>
        <View style={styles.card}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>{tx.amountLabel ?? t('wallet.withdrawAmount')}</Text>
            {seg.showFillAll ? (
              <Tappable accessibilityRole="button" onPress={onFillAll}>
                <Text style={styles.fillAll}>{tx.fillAll ?? '全部提现'}</Text>
              </Tappable>
            ) : null}
          </View>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={amount}
            onChangeText={onAmountChange}
            placeholder={tx.amountPlaceholder ?? t('withdraw.amountPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            keyboardType="decimal-pad"
          />

          {seg.showMethods && methods ? (
            <>
              <Text style={styles.label}>{tx.methodLabel ?? '提现方式'}</Text>
              <View style={styles.methodRow}>
                {methods.map((m) => (
                  <Tappable
                    accessibilityRole="button"
                    key={m.id}
                    style={[styles.methodItem, method === m.id && styles.methodItemActive]}
                    onPress={() => onMethodChange?.(m.id)}
                  >
                    <Text style={[styles.methodText, method === m.id && styles.methodTextActive]}>
                      {m.label}
                    </Text>
                  </Tappable>
                ))}
              </View>
            </>
          ) : null}

          {method === 'bank' && bankCards && bankCards.length > 0 && onSelectBankCard ? (
            <>
              <Text style={styles.label}>{tx.bankCardLabel ?? '选择银行卡'}</Text>
              <View style={styles.bankCardRow}>
                {bankCards.map((card) => {
                  const active = card.id === selectedBankCardId
                  return (
                    <Tappable
                      accessibilityRole="button"
                      key={card.id}
                      style={[styles.bankCardItem, active && styles.bankCardItemActive]}
                      onPress={() => onSelectBankCard(card.id)}
                    >
                      <Text style={[styles.bankCardText, active && styles.bankCardTextActive]}>
                        {card.isDefault ? `${card.label} · 默认` : card.label}
                      </Text>
                    </Tappable>
                  )
                })}
                {selectedBankCardId ? (
                  <Tappable
                    accessibilityRole="button"
                    style={styles.bankCardItem}
                    onPress={() => onSelectBankCard('')}
                  >
                    <Text style={styles.bankCardText}>手动输入</Text>
                  </Tappable>
                ) : null}
              </View>
            </>
          ) : null}

          {seg.showAccount && !(method === 'bank' && selectedBankCardId) ? (
            <>
              <Text style={styles.label}>{tx.accountLabel ?? '收款账户'}</Text>
              <TextField
                colorScheme={colorScheme}
                style={styles.input}
                value={accountInfo ?? ''}
                onChangeText={(text: string) => onAccountInfoChange?.(text)}
                placeholder={tx.accountPlaceholder ?? '请输入收款账户'}
                placeholderTextColor={tk.text.secondary}
              />
            </>
          ) : null}

          {!seg.showAccount && bankCardId !== undefined && onBankCardIdChange ? (
            <>
              <Text style={styles.label}>{tx.bankCardLabel ?? t('wallet.methodBank')}</Text>
              <TextField
                colorScheme={colorScheme}
                style={styles.input}
                value={bankCardId}
                onChangeText={onBankCardIdChange}
                placeholder={tx.bankCardPlaceholder ?? t('withdraw.bankCardPlaceholder')}
                placeholderTextColor={tk.text.secondary}
              />
            </>
          ) : null}

          {error ? <FieldError colorScheme={colorScheme} message={error} /> : null}
          {toastError ? <ErrorToast message={toastError} /> : null}
          {success ? <Text style={styles.successText}>{success}</Text> : null}
          <Button variant="default" style={styles.submitBtn} onPress={onSubmit} disabled={busy}>
            <Text style={styles.submitText}>
              {busy
                ? (tx.submitting ?? t('withdraw.submitting'))
                : (tx.submit ?? t('withdraw.submit'))}
            </Text>
          </Button>
          {tx.feeHint === '' ? null : (
            <Text style={styles.hint}>{tx.feeHint ?? t('withdraw.feeHint', { fee: '0' })}</Text>
          )}
          {seg.showRecords ? (
            <Tappable accessibilityRole="button" onPress={onRecords} style={styles.recordsRow}>
              <Text style={styles.recordsText}>{recordsLabel}</Text>
            </Tappable>
          ) : null}
        </View>

        {stats && stats.length > 0 ? (
          <View style={styles.statsWrap}>
            {statsTitle ? <Text style={styles.statsTitle}>{statsTitle}</Text> : null}
            <View style={styles.statsRow}>
              {stats.map((s) => (
                <View key={s.label} style={styles.statCard}>
                  <Text style={styles.statLabel}>{s.label}</Text>
                  <Text style={styles.statValue}>{s.value}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    balanceCard: {
      ...cardSurface(tk),
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing.md,
      marginBottom: rnSpacingFor.cardGap,
    },
    balanceLabel: { ...rnType.body, color: tk.text.secondary },
    balanceValue: {
      marginTop: rnSpacing.xs,
      ...rnType.display,
      color: tk.text.primary,
    },
    statsWrap: { marginTop: rnSpacing.lg },
    statsTitle: {
      marginBottom: rnSpacing.sm,
      ...rnType.title,
      color: tk.text.primary,
    },
    statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    statCard: {
      ...cardSurface(tk),
      flexGrow: 1,
      flexBasis: '30%',
      padding: rnSpacing.md,
    },
    statLabel: { ...rnType.label, color: tk.text.secondary },
    statValue: {
      marginTop: rnSpacing.xs,
      ...rnType.subtitle,
      color: tk.text.primary,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacing.lg,
    },
    label: { ...rnType.body, color: tk.text.secondary, marginTop: rnSpacing.sm },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
    },
    fillAll: { ...rnType.body, color: tk.brand.DEFAULT },
    methodRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.sm,
    },
    bankCardRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.sm,
    },
    bankCardItem: {
      paddingHorizontal: rnSpacing.md,
      // 控件高度唯一源:chip 档 regular=36;36 也是项目可点元素的下限,不再用 8*2 padding 撑到 38。
      height: rnControlHeight.regular,
      justifyContent: 'center',
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.muted,
    },
    bankCardItemActive: {
      borderColor: tk.stroke.selected,
      backgroundColor: tk.surface.card,
    },
    bankCardText: { ...rnType.caption, color: tk.text.secondary },
    bankCardTextActive: { color: tk.brand.DEFAULT, fontWeight: FONT_WEIGHTS.semibold },
    methodItem: {
      paddingHorizontal: rnSpacing.lg,
      // 与银行卡 chip 同档,避免两个按钮容器一个 38 一个 36。
      height: rnControlHeight.regular,
      justifyContent: 'center',
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.muted,
    },
    methodItemActive: { borderColor: tk.stroke.selected },
    methodText: { ...rnType.body, color: tk.text.secondary },
    methodTextActive: { color: tk.brand.DEFAULT, fontWeight: FONT_WEIGHTS.semibold },
    input: {
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      // 控件高度唯一源:touch=44(无障碍最小边);不再写 50 的第二份真相。
      minHeight: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.inputBg,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
    },
    successText: { ...rnType.body, color: tk.success.deepText, marginTop: rnSpacing.xs },
    submitBtn: {
      marginTop: rnSpacing.xl,
      // 主按钮统一走 touch=44;50 的旧值已收格。
    },
    submitText: { ...rnType.title, color: tk.brand.ctaForeground },
    hint: { ...rnType.caption, color: tk.text.medium, marginTop: rnSpacing.sm },
    recordsRow: { marginTop: rnSpacing.md, alignItems: 'center' },
    recordsText: { ...rnType.body, color: tk.brand.DEFAULT },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
