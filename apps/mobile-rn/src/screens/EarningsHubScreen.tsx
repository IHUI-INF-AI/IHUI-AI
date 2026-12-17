// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * EarningsHubScreen — 挣钱中心（原生）。
 *
 * 与 Web `/earnings` 同源：GET /api/earnings/overview、/byok-trend、/referral、/funnel。
 * 四张概览卡 + BYOK 30 日趋势 + 引流渠道 + 转化漏斗；不内嵌 WebView。
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, EmptyState, PageShell, getTokens } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Button, ProgressBar } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface Overview {
  todayIncome: number
  todayIncomeTrend: number
  byokIncome: number
  byokIncomeTrend: number
  referralCount: number
  referralTrend: number
  conversionRate: number
  conversionTrend: number
}

interface ByokPoint {
  date: string
  amount: number
}

interface ReferralStat {
  channel: string
  count: number
}

interface FunnelStat {
  stage: string
  count: number
}

const CHANNEL_LABELS: Record<string, string> = {
  'free-model': '免费模型',
  publish: '发布引流',
  direct: '直接访问',
}

const STAGE_LABELS: Record<string, string> = {
  register: '注册',
  active: '活跃',
  byok: '配置 BYOK',
  vip: '付费订阅',
}

function money(value: number): string {
  return `¥${value.toLocaleString('zh-CN', { maximumFractionDigits: 2 })}`
}

function trend(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '持平'
  return `${value > 0 ? '+' : ''}${value.toFixed(1)}%`
}

export function EarningsHubScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [overview, setOverview] = useState<Overview | null>(null)
  const [trendPoints, setTrendPoints] = useState<ByokPoint[]>([])
  const [referral, setReferral] = useState<ReferralStat[]>([])
  const [funnel, setFunnel] = useState<FunnelStat[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [o, b, r, f] = await Promise.all([
        fetchApi<Overview>('/api/earnings/overview'),
        fetchApi<ByokPoint[]>('/api/earnings/byok-trend?days=30'),
        fetchApi<ReferralStat[]>('/api/earnings/referral'),
        fetchApi<FunnelStat[]>('/api/earnings/funnel'),
      ])
      if (!o.success) throw new Error(o.error || '收益概览加载失败')
      setOverview(o.data ?? null)
      setTrendPoints(b.success && Array.isArray(b.data) ? b.data : [])
      setReferral(r.success && Array.isArray(r.data) ? r.data : [])
      setFunnel(f.success && Array.isArray(f.data) ? f.data : [])
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const maxTrend = Math.max(...trendPoints.map((p) => p.amount), 1)
  const maxFunnel = Math.max(...funnel.map((p) => p.count), 1)
  const totalReferral = referral.reduce((sum, item) => sum + item.count, 0)

  const cards = overview
    ? [
        {
          label: '今日收入',
          value: money(overview.todayIncome),
          hint: trend(overview.todayIncomeTrend),
        },
        {
          label: 'BYOK 抽成',
          value: money(overview.byokIncome),
          hint: trend(overview.byokIncomeTrend),
        },
        {
          label: '今日引流',
          value: `${overview.referralCount} 人`,
          hint: trend(overview.referralTrend),
        },
        {
          label: '付费转化率',
          value: `${overview.conversionRate}%`,
          hint: trend(overview.conversionTrend),
        },
      ]
    : []

  return (
    <PageShell
      title="挣钱中心"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView contentContainerStyle={styles.body}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title="挣钱中心"
          style={{ marginBottom: rnSpacing.sm }}
        />
        {loading ? (
          <Text style={[styles.hint, { color: tk.text.secondary }]}>加载中…</Text>
        ) : error ? (
          <Button variant="ghost" size="sm" onPress={() => void load()}>
            {error}，点此重试
          </Button>
        ) : (
          <>
            <View style={styles.grid}>
              {cards.map((card) => (
                <View
                  key={card.label}
                  style={[
                    styles.metric,
                    {
                      borderWidth: STROKE_WIDTH.base,
                      backgroundColor: tk.surface.card,
                      borderColor: tk.stroke.default,
                    },
                  ]}
                >
                  <Text style={[styles.metricLabel, { color: tk.text.secondary }]}>
                    {card.label}
                  </Text>
                  <Text style={[styles.metricValue, { color: tk.text.primary }]}>{card.value}</Text>
                  <Text style={[styles.metricHint, { color: tk.text.secondary }]}>{card.hint}</Text>
                </View>
              ))}
            </View>

            <View
              style={[
                styles.card,
                {
                  borderWidth: STROKE_WIDTH.base,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.stroke.default,
                },
              ]}
            >
              <Text style={[styles.cardTitle, { color: tk.text.primary }]}>
                BYOK 抽成趋势（近 30 天）
              </Text>
              {trendPoints.length === 0 ? (
                <EmptyState
                  bare
                  title="暂无数据"
                  bareSize="caption"
                  bareTone="secondary"
                  barePadding="none"
                  colorScheme={resolvedTheme}
                />
              ) : (
                <View style={styles.chart}>
                  {trendPoints.map((point) => (
                    <View key={point.date} style={styles.barColumn}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            backgroundColor: tk.brand.DEFAULT,
                            height: Math.max(4, Math.round((point.amount / maxTrend) * 88)),
                          },
                        ]}
                      />
                    </View>
                  ))}
                </View>
              )}
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                峰值 {money(maxTrend)}；柱高按每日金额占峰值比例绘制
              </Text>
            </View>

            <View
              style={[
                styles.card,
                {
                  borderWidth: STROKE_WIDTH.base,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.stroke.default,
                },
              ]}
            >
              <Text style={[styles.cardTitle, { color: tk.text.primary }]}>
                引流渠道（共 {totalReferral} 人）
              </Text>
              {referral.length === 0 ? (
                <EmptyState
                  bare
                  title="暂无数据"
                  bareSize="caption"
                  bareTone="secondary"
                  barePadding="none"
                  colorScheme={resolvedTheme}
                />
              ) : (
                referral.map((item) => (
                  <View key={item.channel} style={styles.row}>
                    <Text style={[styles.rowLabel, { color: tk.text.secondary }]}>
                      {CHANNEL_LABELS[item.channel] ?? item.channel}
                    </Text>
                    <Text style={[styles.rowValue, { color: tk.text.primary }]}>
                      {item.count} 人
                    </Text>
                  </View>
                ))
              )}
            </View>

            <View
              style={[
                styles.card,
                {
                  borderWidth: STROKE_WIDTH.base,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.stroke.default,
                },
              ]}
            >
              <Text style={[styles.cardTitle, { color: tk.text.primary }]}>转化漏斗</Text>
              {funnel.length === 0 ? (
                <Text style={[styles.meta, { color: tk.text.secondary }]}>暂无数据</Text>
              ) : (
                funnel.map((item) => (
                  <View key={item.stage} style={styles.funnelRow}>
                    <Text style={[styles.rowLabel, { color: tk.text.secondary }]}>
                      {STAGE_LABELS[item.stage] ?? item.stage}
                    </Text>
                    <ProgressBar
                      value={maxFunnel > 0 ? (item.count / maxFunnel) * 100 : 0}
                      minVisible={4}
                      height={8}
                      radius={rnRadiusFor.tiny}
                      fillColor={tk.brand.DEFAULT}
                      style={styles.funnelTrack}
                    />
                    <Text style={[styles.funnelCount, { color: tk.text.primary }]}>
                      {item.count}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.md,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  hint: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingVertical: rnSpacing.xl,
    textAlign: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
  metric: {
    borderRadius: rnRadiusFor.card,
    gap: rnSpacing.xs,
    padding: rnSpacing.md,
    width: '48%',
  },
  metricLabel: { fontSize: rnType.caption.size },
  metricValue: {
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  metricHint: { fontSize: rnType.caption.size },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing.sm, padding: rnSpacing.md },
  cardTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  meta: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight },
  chart: { alignItems: 'flex-end', flexDirection: 'row', gap: rnSpacing['2xs'], height: 96 },
  barColumn: { flex: 1, justifyContent: 'flex-end' },
  barFill: { borderRadius: rnRadiusFor.tiny, width: '100%' },
  row: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  rowLabel: { fontSize: rnType.bodySm.size },
  rowValue: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  funnelRow: { alignItems: 'center', flexDirection: 'row', gap: rnSpacing.sm },
  funnelTrack: { flex: 1 },
  funnelCount: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    minWidth: 44,
    textAlign: 'right',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
