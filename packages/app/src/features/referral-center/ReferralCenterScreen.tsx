// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 推广中心为新投放屏,文案随佣金规则一同定稿(中文单语),i18n 键待与 referrer 体系合并时统一抽取 until 2027-05-31

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType, TYPE_TRACKING } from '@ihui/design-tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { InlineAiAsk } from '../../components/InlineAiAsk'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { cardSurface, Button } from '@ihui/ui-native'
import { formatPriceCny } from '@ihui/shared/utils/format'
/** 佣金明细行：金额一律按分，展示时换算。 */
export interface ReferralCommissionItem {
  id: string
  paidCents: number
  commissionCents: number
  status: string
  createdAt: string
}

/** 三档汇总。 */
export interface ReferralSummaryView {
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

export interface ReferralCenterScreenProps {
  data: ReferralCenterData | null
  loading: boolean
  error?: string
  onBack: () => void
  onRetry?: () => void
  onCopyCode?: () => void
  colorScheme?: 'light' | 'dark'
}

const STATUS_LABEL: Record<string, string> = {
  pending: '待结算',
  settled: '已结算',
  reversed: '已冲销',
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
      <PageShell title="推广中心" onBack={onBack} backLabel="返回" colorScheme={colorScheme}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title="推广中心"
          style={{ marginBottom: rnSpacing.sm }}
          testID="referral-center-hero"
        />
        <View style={styles.body}>
          {error ? (
            <ErrorState message={error} onRetry={onRetry} colorScheme={colorScheme} />
          ) : (
            <EmptyState title="暂时取不到推广数据，请稍后再试" colorScheme={colorScheme} dense />
          )}
        </View>
      </PageShell>
    )
  }

  const rows = data.commissions ?? []
  const summary = data.summary

  return (
    <PageShell title="推广中心" onBack={onBack} backLabel="返回" colorScheme={colorScheme}>
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title="推广中心"
        style={{ marginBottom: rnSpacing.sm }}
        testID="referral-center-hero"
      />
      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.body}>
          <View style={styles.card}>
            <Text style={styles.label}>我的推广码</Text>
            <View style={styles.codeRow}>
              <Text style={styles.code}>{data.code}</Text>
              {onCopyCode ? (
                <Button variant="outline" onPress={onCopyCode}>
                  <Text style={styles.copyText}>复制</Text>
                </Button>
              ) : null}
            </View>
            <Text style={styles.desc}>
              把推广码发给朋友，对方下单时填写即可建立推广关系。订阅抽成百分之十五、智汇值包百分之十、服务类百分之二十，只在对方的首笔付费订单上结算。
            </Text>
          </View>

          <View style={styles.statRow}>
            <View style={[styles.card, styles.statCard]}>
              <Text style={styles.statLabel}>待结算</Text>
              <Text style={styles.statValue}>{yuan(summary.pendingCents)}</Text>
              <Text style={styles.mutedSmall}>{summary.pendingCount} 笔</Text>
            </View>
            <View style={[styles.card, styles.statCard]}>
              <Text style={styles.statLabel}>已结算</Text>
              <Text style={[styles.statValue, styles.statPositive]}>
                {yuan(summary.settledCents)}
              </Text>
              <Text style={styles.mutedSmall}>{summary.settledCount} 笔</Text>
            </View>
            <View style={[styles.card, styles.statCard]}>
              <Text style={styles.statLabel}>已冲销</Text>
              <Text style={styles.muted}>{yuan(summary.reversedCents)}</Text>
              <Text style={styles.mutedSmall}>{summary.reversedCount} 笔</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>佣金明细</Text>
            {rows.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.empty}>还没有佣金记录，先把推广码发出去</Text>
                <InlineAiAsk
                  prompt="我的推广中心还没有佣金记录，帮我看下怎么把推广码发出去、第一笔分成怎么结算"
                  label="问 AI"
                  colorScheme={colorScheme}
                />
              </View>
            ) : (
              rows.map((row) => (
                <View key={row.id} style={styles.row}>
                  <View style={styles.rowLeft}>
                    <Text style={styles.rowTitle}>{yuan(row.paidCents)} 成交</Text>
                    <Text style={styles.mutedSmall}>
                      {row.createdAt.slice(0, 10)} · {STATUS_LABEL[row.status] ?? row.status}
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
    // empty-exempt: 空态文案下方挂 InlineAiAsk 内联问 AI 入口,需保留专属纵向节奏
    emptyBox: { alignItems: 'center', gap: rnSpacing.xs },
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
