// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { Tappable } from '@ihui/ui-native'
import { useNewsTrends } from '@ihui/shared/hooks/use-news-trends'
import { NEWS_TREND_RANGES, type NewsTrendRange } from '@ihui/shared/news'
import { getTokens } from '../../theme/tokens'
import { createNewsTrendPanelStyles } from './news-trend-panel-styles'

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
  const styles = useMemo(() => createNewsTrendPanelStyles(tk), [tk])
  const [days, setDays] = useState<NewsTrendRange>(7)
  const { data, isLoading, error } = useNewsTrends(days)

  if (error) return null
  if (isLoading && data.total === 0) {
    return (
      <View style={styles.card} accessibilityLabel={`${days} 日情报脉搏`}>
        <Text style={styles.title}>{days} 日情报脉搏</Text>
        <Text style={styles.muted}>正在汇总近 {days} 日趋势…</Text>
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
        ? `${days} 日前期暂无对比数据`
        : `较前 ${days} 日持平`
      : change === 0
        ? `较前 ${days} 日持平`
        : `较前 ${days} 日 ${change > 0 ? '+' : ''}${change}%`
  const sourcesText = data.topSources
    .slice(0, 3)
    .map((source) => `${source.name} ${source.count}`)
    .join(' · ')
  const labelStep = days === 7 ? 1 : days === 14 ? 2 : 5

  return (
    <View style={styles.card} accessibilityLabel={`${days} 日情报脉搏`}>
      <View style={styles.headRow}>
        <Text style={styles.title}>{days} 日情报脉搏</Text>
        <View style={styles.rangeRow} accessibilityRole="tablist">
          {NEWS_TREND_RANGES.map((range) => {
            const active = days === range
            return (
              <Tappable
                key={range}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${range} 日趋势`}
                onPress={() => setDays(range)}
                style={styles.rangeChip}
              >
                <Text style={[styles.rangeText, active ? styles.rangeTextActive : null]}>
                  {range} 日
                </Text>
              </Tappable>
            )
          })}
        </View>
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
        近 {days} 日入库 {data.total} 条 · {data.activeSources} 个活跃信源
        {data.avgScore !== null ? ` · 平均 AI 评分 ${data.avgScore}` : ''}
      </Text>

      <View style={styles.chart}>
        {data.daily.map((day, index) => {
          const height = day.total > 0 ? Math.max(8, (day.total / maxDayTotal) * 100) : 4
          const showCount = days <= 7 || day.total === maxDayTotal
          const showLabel = index % labelStep === 0 || index === data.daily.length - 1
          return (
            <View
              key={day.date}
              style={styles.dayCol}
              accessibilityLabel={`${day.date} 入库 ${day.total} 条`}
            >
              <Text style={styles.dayCount}>
                {showCount && day.total > 0 ? day.total : '\u00a0'}
              </Text>
              <View style={styles.barTrack}>
                <View
                  style={[styles.barFill, { height }, day.total === 0 ? styles.barFillEmpty : null]}
                />
              </View>
              <Text style={[styles.dayLabel, showLabel ? null : styles.dayLabelHidden]}>
                {day.label}
              </Text>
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

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
