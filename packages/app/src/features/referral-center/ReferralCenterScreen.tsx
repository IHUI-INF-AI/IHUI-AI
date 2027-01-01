// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType, TYPE_TRACKING } from '@ihui/design-tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { InlineAiAsk } from '../../components/InlineAiAsk'
import { PageShell } from '../../components/PageShell'

import { cardSurface, Button } from '@ihui/ui-native'
import { formatPriceCny } from '@ihui/shared/utils/format'
import type { TFunction } from '../../types'
/** 佣金明细行：金额一律按分，展示时换算。 */
interface ReferralCommissionItem {
  id: string
  paidCents: number
  commissionCents: number
  status: string
  createdAt: string
}

/** 三档汇总。 */
interface ReferralSummaryView {
  pendingCents: number
  settledCents: number
  reversedCents: number
  pendingCount: number
  settledCount: number
  reversedCount: number
}

/** 推广中心整体数据，由 wrapper 从 GET /api/vip/referral/me 取回后注入。 */
export interface ReferralCenterData {
  code: string
  summary: ReferralSummaryView
  commissions: ReferralCommissionItem[]
}

interface ReferralCenterScreenProps {
  t: TFunction
  data: ReferralCenterData | null
  loading: boolean
  error?: string
  onBack: () => void
  onRetry?: () => void
  onCopyCode?: () => void
  colorScheme?: 'light' | 'dark'
}

const STATUS_LABEL_KEYS: Record<string, string> = {
  pending: 'referralCenter.pending',
  settled: 'referralCenter.settled',
  reversed: 'referralCenter.reversed',
}

function statusLabel(status: string, t: TFunction): string {
  const key = STATUS_LABEL_KEYS[status]
  return key ? t(key) : status
}

/** 分转元展示(符号与非法值兜底走共享出口)。 */
const yuan = formatPriceCny

/**
 * 推广中心共享屏 — 平台无关
 *
 * 平台特定（取数、导航、剪贴板）由 wrapper 通过 props 注入；
 * 数据形状与 @ihui/api-client 的 ReferralOverview 一致，避免三端各定一套。
 */
export function ReferralCenterScreen({
  t,
  data,
  loading,
  error,
  onBack,
  onRetry,
  onCopyCode,
  colorScheme = 'light',
}: ReferralCenterScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      </View>
    )
  }

  if (!data) {
    return (
      <PageShell
        title={t('referralCenter.title')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        <View style={styles.body}>
          {error ? (
            <ErrorState message={error} onRetry={onRetry} colorScheme={colorScheme} />
          ) : (
            <EmptyState title={t('referralCenter.emptyData')} colorScheme={colorScheme} dense />
          )}
        </View>
      </PageShell>
    )
  }

  const rows = data.commissions ?? []
  const summary = data.summary

  return (
    <PageShell
      title={t('referralCenter.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.body}>
          <View style={styles.card}>
            <Text style={styles.label}>{t('referralCenter.myCode')}</Text>
            <View style={styles.codeRow}>
              <Text style={styles.code}>{data.code}</Text>
              {onCopyCode ? (
                <Button variant="outline" onPress={onCopyCode}>
                  <Text style={styles.copyText}>{t('referralCenter.copy')}</Text>
                </Button>
              ) : null}
            </View>
            <Text style={styles.desc}>{t('referralCenter.ruleDesc')}</Text>
          </View>

          <View style={styles.statRow}>
            <View style={[styles.card, styles.statCard]}>
              <Text style={styles.statLabel}>{t('referralCenter.pending')}</Text>
              <Text style={styles.statValue}>{yuan(summary.pendingCents)}</Text>
              <Text style={styles.mutedSmall}>
                {t('referralCenter.countUnit', { count: summary.pendingCount })}
              </Text>
            </View>
            <View style={[styles.card, styles.statCard]}>
              <Text style={styles.statLabel}>{t('referralCenter.settled')}</Text>
              <Text style={[styles.statValue, styles.statPositive]}>
                {yuan(summary.settledCents)}
              </Text>
              <Text style={styles.mutedSmall}>
                {t('referralCenter.countUnit', { count: summary.settledCount })}
              </Text>
            </View>
            <View style={[styles.card, styles.statCard]}>
              <Text style={styles.statLabel}>{t('referralCenter.reversed')}</Text>
              <Text style={styles.muted}>{yuan(summary.reversedCents)}</Text>
              <Text style={styles.mutedSmall}>
                {t('referralCenter.countUnit', { count: summary.reversedCount })}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>{t('referralCenter.commissionDetails')}</Text>
            {rows.length === 0 ? (
              <EmptyState
                bare
                title={t('referralCenter.emptyCommissions')}
                colorScheme={colorScheme}
                barePadding="none"
              >
                <InlineAiAsk
                  prompt={t('referralCenter.aiPrompt')}
                  label={t('referralCenter.aiLabel')}
                  colorScheme={colorScheme}
                />
              </EmptyState>
            ) : (
              rows.map((row) => (
                <View key={row.id} style={styles.row}>
                  <View style={styles.rowLeft}>
                    <Text style={styles.rowTitle}>
                      {t('referralCenter.deal', { amount: yuan(row.paidCents) })}
                    </Text>
                    <Text style={styles.mutedSmall}>
                      {row.createdAt.slice(0, 10)} · {statusLabel(row.status, t)}
                    </Text>
                  </View>
                  <Text style={styles.rowAmount}>+{yuan(row.commissionCents)}</Text>
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1 },
    // 页根容器:水平留白由 PageFrame.gutter 统一给,这里只管上下
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacingFor.cardGap,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing.xs,
    },
    label: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    desc: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    muted: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    mutedSmall: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    empty: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      textAlign: 'center',
      paddingVertical: rnSpacing.lg,
    },
    codeRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    code: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
      fontWeight: FONT_WEIGHTS.bold,
      letterSpacing: TYPE_TRACKING.code,
    },
    copyText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    statRow: { flexDirection: 'row', gap: rnSpacing.sm },
    statCard: { flex: 1 },
    statLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    statValue: {
      fontSize: rnType.body.size,
      color: tk.text.primary,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    statPositive: { color: tk.success.deepText },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: rnSpacing.xs,
    },
    rowLeft: { gap: rnSpacing['2xs'] },
    rowTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    rowAmount: {
      fontSize: rnType.body.size,
      color: tk.text.primary,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
