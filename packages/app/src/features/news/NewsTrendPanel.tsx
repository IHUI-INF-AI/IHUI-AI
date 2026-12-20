// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { cardSurface, Tappable } from '@ihui/ui-native'
import { useNewsTrends } from '@ihui/shared/hooks/use-news-trends'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

interface Props {
  colorScheme?: 'light' | 'dark'
  /** 点击升温主题直接筛选资讯流（与 Web NewsTrendCard 同口径） */
  onSelectTopic?: (slug: string) => void
}

/**
 * RN 版「7 日情报脉搏」（2026-12-20）：
 * 与 Web NewsTrendCard 共用 useNewsTrends → GET /news/trends，只负责原生呈现。
 */
export function NewsTrendPanel({ colorScheme = 'light', onSelectTopic }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const { data, isLoading, error } = useNewsTrends(7)

  if (error) return null
  if (isLoading && data.total === 0) {
    return (
      <View style={styles.card} accessibilityLabel="7 日情报脉搏">
        <Text style={styles.title}>7 日情报脉搏</Text>
        <Text style={styles.muted}>正在汇总近 7 日趋势…</Text>
      </View>
    )
  }
  if (data.total === 0 && data.topTopics.length === 0) return null

  const maxDayTotal = Math.max(1, ...data.daily.map((day) => day.total))
  const hasBaseline = data.previousTotal > 0
  const change = data.changePercent
  const changeText =
    change === null
      ? data.previousTotal === 0
        ? '前期暂无对比数据'
        : '较前期持平'
      : change === 0
        ? '较前 7 日持平'
        : `较前 7 日 ${change > 0 ? '+' : ''}${change}%`
  const sourcesText = data.topSources
    .slice(0, 3)
    .map((source) => `${source.name} ${source.count}`)
    .join(' · ')

  return (
    <View style={styles.card} accessibilityLabel="7 日情报脉搏">
      <View style={styles.headRow}>
        <Text style={styles.title}>7 日情报脉搏</Text>
        <Text
          style={[
            styles.change,
            change !== null && change > 0
              ? styles.changeUp
              : change !== null && change < 0
                ? styles.changeDown
                : null,
          ]}
        >
          {changeText}
        </Text>
      </View>
      <Text style={styles.muted}>
        近 7 日入库 {data.total} 条 · {data.activeSources} 个活跃信源
        {data.avgScore !== null ? ` · 平均 AI 评分 ${data.avgScore}` : ''}
      </Text>

      <View style={styles.chart}>
        {data.daily.map((day) => {
          const height = day.total > 0 ? Math.max(8, (day.total / maxDayTotal) * 100) : 4
          return (
            <View
              key={day.date}
              style={styles.dayCol}
              accessibilityLabel={`${day.date} 入库 ${day.total} 条`}
            >
              <Text style={styles.dayCount}>{day.total > 0 ? day.total : '·'}</Text>
              <View style={styles.barTrack}>
                <View
                  style={[styles.barFill, { height }, day.total === 0 ? styles.barFillEmpty : null]}
                />
              </View>
              <Text style={styles.dayLabel}>{day.label}</Text>
            </View>
          )
        })}
      </View>

      {data.topTopics.length > 0 ? (
        <View style={styles.topics}>
          <Text style={styles.sectionLabel}>{hasBaseline ? '升温主题' : '热门主题'}</Text>
          <View style={styles.topicRow}>
            {data.topTopics.slice(0, 6).map((topic) => (
              <Tappable
                key={topic.slug}
                disabled={!onSelectTopic}
                accessibilityRole="button"
                accessibilityLabel={`筛选主题：${topic.label}`}
                onPress={() => onSelectTopic?.(topic.slug)}
                style={styles.topicChip}
              >
                <Text style={styles.topicText}>
                  {topic.label} {topic.count}
                  {hasBaseline && topic.delta > 0 ? ` ↑${topic.delta}` : ''}
                </Text>
              </Tappable>
            ))}
          </View>
        </View>
      ) : null}

      <Text style={styles.muted} numberOfLines={1}>
        {sourcesText ? `活跃信源：${sourcesText}` : '暂无信源数据'} · 精选 {data.selectedCount} 条
      </Text>
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    card: {
      ...cardSurface(tk),
      borderRadius: rnRadiusFor.card,
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    headRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    title: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    change: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.medium,
    },
    changeUp: {
      color: tk.success.DEFAULT,
    },
    changeDown: {
      color: tk.danger.DEFAULT,
    },
    muted: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    chart: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: rnSpacing.xs,
    },
    dayCol: {
      flex: 1,
      alignItems: 'center',
      gap: rnSpacing['2xs'],
    },
    dayCount: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.medium,
    },
    barTrack: {
      height: 48,
      width: '100%',
      alignItems: 'center',
      justifyContent: 'flex-end',
    },
    barFill: {
      width: '72%',
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.brandAccent.deep,
    },
    barFillEmpty: {
      backgroundColor: tk.surface.muted,
    },
    dayLabel: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.medium,
    },
    topics: {
      gap: rnSpacing.xs,
    },
    sectionLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.medium,
    },
    topicRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    topicChip: {
      borderRadius: rnRadiusFor.chip,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      backgroundColor: tk.surface.muted,
    },
    topicText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
