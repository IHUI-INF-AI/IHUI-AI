// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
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
import { SegmentedTabs } from '../../components/common/SegmentedTabs'
import { getTokens, type AppThemeMode, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState } from '../../components/ScreenStates'

import { cardSurfaceRaised, Tappable } from '@ihui/ui-native'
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

  // 无真实消耗就不占位:后端会把「最近 90 天」每天都填成 0 返回,长度非 0 不等于有数据。
  // 只判 length 会把满屏「0」方块画出来(2026-12-11 真机实测:订单页顶部 9×10 共 90 个 0)。
  const hasAnyUsage =
    dayEntries.some(([, count]) => count > 0) || sessionEntries.some(([, count]) => count > 0)
  if (!hasAnyUsage) return null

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
        {/* 热点图/会话两种视图切换走全仓唯一分段页签 */}
        <SegmentedTabs
          testID="credits-heatmap-tab-switch"
          colorScheme={colorScheme}
          value={mode}
          onChange={(id) => setMode(id as (typeof HEATMAP_VIEW_MODES)[number])}
          items={HEATMAP_VIEW_MODES.map((m) => ({
            id: m,
            label: t(
              m === 'heatmap'
                ? 'usage.creditsHeatmapTabHeatmap'
                : 'usage.creditsHeatmapTabSessions',
            ),
          }))}
        />
      </View>

      {mode === 'heatmap' ? (
        <>
          <View style={styles.grid}>
            {dayEntries.map(([key, count]) => {
              const bucket = heatmapBucket(count)
              const tone = toneStyle(bucket)
              const active = selectedDay === key
              return (
                <Tappable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={t('usage.creditsHeatmapDay', { date: key, count })}
                  accessibilityState={{ selected: active }}
                  onPress={() => setSelectedDay((prev) => (prev === key ? null : key))}
                  style={[styles.tile, tone, active && styles.tileActive]}
                >
                  <Text style={[styles.tileText, { color: tone.color }]}>{count}</Text>
                </Tappable>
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
            <EmptyState
              bare
              title={t('usage.creditsHeatmapSessionsEmpty')}
              colorScheme={colorScheme}
              barePadding="sm"
            />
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
      ...cardSurfaceRaised(tk),
      // 水平留白由页面骨架 PageFrame 统一给(pagePadX),卡片自身不再垫 marginHorizontal,
      // 否则「订单页」热力图会比搜索框/订单卡窄一圈(2026-12-16 李总真机反馈)。
      marginBottom: rnSpacing.md,
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing.sm,
    },
    // 2026-12-16 真机 v381:原横向行(title flex:1 + SegmentedTabs)里分段页签在 RN 上撑满整行,
    // 标题被挤成 0 宽 ⇒ 卡片只见「会话|热力」不见「积分消耗热力图」。改为列向:标题独占一行、
    // 页签整行在标题下方(对齐 Web 是同行的,窄屏只能分层,否则标题永远看不见)。
    header: { gap: rnSpacing.sm },
    title: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
    tile: {
      width: rnSpacing['2xl'],
      height: rnSpacing['2xl'],
      borderRadius: rnRadiusFor.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tileActive: { borderWidth: STROKE_WIDTH.emphasis, borderColor: tk.stroke.default },
    tileText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontVariant: ['tabular-nums'],
      fontWeight: FONT_WEIGHTS.medium,
    },
    legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: rnSpacing.xs },
    legendLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    legendChip: {
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
    },
    legendChipText: { fontSize: rnType.caption.size },
    detail: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
    },
    detailText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.primary,
    },
    sessions: { gap: rnSpacing.xs },
    sessionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
    },
    sessionName: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.primary,
    },
    sessionCount: {
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
      fontVariant: ['tabular-nums'],
    },
    muted: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
