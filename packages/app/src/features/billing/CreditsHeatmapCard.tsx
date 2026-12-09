// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import {
  dayDetailView,
  heatmapBucket,
  heatmapBucketTone,
  HEATMAP_BUCKETS,
  HEATMAP_VIEW_MODES,
  type HeatmapBucket,
  type HeatmapViewMode,
} from '@ihui/shared/chat/element-pack'
import type { TFunction } from '../../types'
import { getTokens, type AppThemeMode, type AppThemeTokens } from '../../theme/tokens'

/**
 * 积分消耗热力图共享卡(对齐 web `apps/web/src/components/billing/credits-heatmap-card.tsx`)。
 *
 * 数据面由薄壳注入 `GET /api/credits/usage/daily?days=90` 折叠后的 dayCounts/sessionCounts;
 * 本组件不取数、无数据直接返回 null,不渲染空壳。桶级判定复用 `@ihui/shared/chat/element-pack`,
 * 端内只做语义色档 → 主题色的样式映射。
 */
export interface CreditsHeatmapCardProps {
  t: TFunction
  colorScheme: AppThemeMode
  /** dateKey → 当日消耗次数;缺省/空 ⇒ 整卡不渲染 */
  dayCounts?: Record<string, number>
  /** 会话标识 → 次数;缺省时会话视图显示空态 */
  sessionCounts?: Record<string, number>
}

export function CreditsHeatmapCard({
  t,
  colorScheme,
  dayCounts,
  sessionCounts,
}: CreditsHeatmapCardProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [mode, setMode] = useState<HeatmapViewMode>('heatmap')
  const [selectedDay, setSelectedDay] = useState<string | null>(null)

  const dayEntries = useMemo(
    () =>
      Object.entries(dayCounts ?? {}).filter(
        ([key, count]) => key.trim() !== '' && Number.isFinite(count),
      ),
    [dayCounts],
  )
  const sessionEntries = useMemo(
    () =>
      Object.entries(sessionCounts ?? {}).filter(
        ([key, count]) => key.trim() !== '' && Number.isFinite(count),
      ),
    [sessionCounts],
  )

  if (dayEntries.length === 0) return null

  const detail = selectedDay ? dayDetailView(selectedDay, dayCounts?.[selectedDay] ?? 0) : null
  const toneStyle = (bucket: HeatmapBucket) => {
    switch (heatmapBucketTone(bucket)) {
      case 'info':
        return { backgroundColor: tk.success.light, color: tk.success.deepText }
      case 'warning':
        return { backgroundColor: tk.warning.amberLight, color: tk.warning.amberText }
      case 'danger':
        return { backgroundColor: tk.danger.light, color: tk.danger.deepText }
      default:
        return { backgroundColor: tk.surface.muted, color: tk.text.secondary }
    }
  }

  return (
    <View
      style={styles.card}
      accessibilityRole="summary"
      accessibilityLabel={t('usage.creditsHeatmapTitle')}
    >
      <View style={styles.header}>
        <Text style={styles.title}>{t('usage.creditsHeatmapTitle')}</Text>
        <View style={styles.tabs}>
          {HEATMAP_VIEW_MODES.map((m) => {
            const active = mode === m
            return (
              <TouchableOpacity
                activeOpacity={0.6}
                key={m}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setMode(m)}
                style={[styles.tab, active && styles.tabActive]}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {t(
                    m === 'heatmap'
                      ? 'usage.creditsHeatmapTabHeatmap'
                      : 'usage.creditsHeatmapTabSessions',
                  )}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>
      </View>

      {mode === 'heatmap' ? (
        <>
          <View style={styles.grid}>
            {dayEntries.map(([key, count]) => {
              const bucket = heatmapBucket(count)
              const tone = toneStyle(bucket)
              const active = selectedDay === key
              return (
                <TouchableOpacity
                  activeOpacity={0.6}
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={t('usage.creditsHeatmapDay', { date: key, count })}
                  accessibilityState={{ selected: active }}
                  onPress={() => setSelectedDay((prev) => (prev === key ? null : key))}
                  style={[styles.tile, tone, active && styles.tileActive]}
                >
                  <Text style={[styles.tileText, { color: tone.color }]}>{count}</Text>
                </TouchableOpacity>
              )
            })}
          </View>

          <View style={styles.legend}>
            <Text style={styles.legendLabel}>{t('usage.creditsHeatmapLegendLabel')}</Text>
            {HEATMAP_BUCKETS.map((bucket) => {
              const tone = toneStyle(bucket)
              return (
                <View key={bucket} style={[styles.legendChip, tone]}>
                  <Text style={[styles.legendChipText, { color: tone.color }]}>
                    {t(
                      `usage.creditsHeatmapLegend${bucket[0]?.toUpperCase() ?? ''}${bucket.slice(1)}`,
                    )}
                  </Text>
                </View>
              )
            })}
          </View>

          {detail ? (
            <View style={styles.detail}>
              <Text style={styles.detailText}>
                {t('usage.creditsHeatmapDay', { date: detail.dateKey, count: detail.count })}
              </Text>
            </View>
          ) : null}
        </>
      ) : (
        <View style={styles.sessions}>
          {sessionEntries.length === 0 ? (
            <Text style={styles.muted}>{t('usage.creditsHeatmapSessionsEmpty')}</Text>
          ) : (
            sessionEntries.map(([key, count]) => (
              <View key={key} style={styles.sessionRow}>
                <Text style={styles.sessionName} numberOfLines={1}>
                  {key}
                </Text>
                <Text style={styles.sessionCount}>{count}</Text>
              </View>
            ))
          )}
        </View>
      )}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    card: {
      marginHorizontal: rnSpacing.md,
      marginBottom: rnSpacing.md,
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
      gap: rnSpacing.sm,
    },
    header: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    title: {
      flex: 1,
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    tabs: { flexDirection: 'row', gap: rnSpacing.xs },
    tab: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.DEFAULT,
      backgroundColor: 'transparent',
    },
    tabActive: { backgroundColor: tk.surface.muted },
    tabText: { fontSize: rnType.caption.size, color: tk.text.secondary },
    tabTextActive: { color: tk.text.primary, fontWeight: FONT_WEIGHTS.semibold },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
    tile: {
      width: rnSpacing['2xl'],
      height: rnSpacing['2xl'],
      borderRadius: rnRadius.DEFAULT,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tileActive: { borderWidth: 2, borderColor: tk.stroke.default },
    tileText: {
      fontSize: rnType.caption.size,
      fontVariant: ['tabular-nums'],
      fontWeight: FONT_WEIGHTS.medium,
    },
    legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: rnSpacing.xs },
    legendLabel: { fontSize: rnType.caption.size, color: tk.text.secondary },
    legendChip: {
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.DEFAULT,
    },
    legendChipText: { fontSize: rnType.caption.size },
    detail: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.DEFAULT,
      backgroundColor: tk.surface.muted,
    },
    detailText: { fontSize: rnType.caption.size, color: tk.text.primary },
    sessions: { gap: rnSpacing.xs },
    sessionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.DEFAULT,
      backgroundColor: tk.surface.muted,
    },
    sessionName: { flex: 1, fontSize: rnType.caption.size, color: tk.text.primary },
    sessionCount: {
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
      fontVariant: ['tabular-nums'],
    },
    muted: { fontSize: rnType.caption.size, color: tk.text.secondary },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
