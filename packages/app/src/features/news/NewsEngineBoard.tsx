// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-engine-board-rn-20261221

import { useMemo, type ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button, openExternal, Refreshable } from '@ihui/ui-native'
import { useNewsEngine } from '@ihui/shared/hooks/use-news-engine'
import { newsEngineSourceTypeLabel } from '@ihui/shared/news'
import { getTokens } from '../../theme/tokens'
import { createNewsMonitorStyles } from './news-monitor-styles'

interface Props {
  colorScheme?: 'light' | 'dark'
  header?: ReactNode
}

function formatTime(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date)
  } catch {
    return ''
  }
}

/** RN 版「AI 信源雷达」：与 Web 共用 useNewsEngine，展示统计、热点聚簇、最新入库与信源清单。 */
export function NewsEngineBoard({ colorScheme = 'light', header }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsMonitorStyles(tk), [tk])
  const { data, isLoading, error, refresh } = useNewsEngine()

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<Refreshable refreshing={isLoading && !!data} onRefresh={refresh} />}
    >
      {header}
      <View style={styles.hero}>
        <Text style={styles.title}>AI 信源雷达</Text>
        <Text style={styles.desc}>
          只看自有信源直采：零付费直连、透明评分、事件聚簇与一手信号同屏可查。
        </Text>
        {data ? (
          <>
            <View style={styles.metricGrid}>
              <Metric value={`${data.stats.enabledSources}/${data.stats.sources}`} label="启用信源" styles={styles} />
              <Metric value={String(data.stats.items)} label="入库条目" styles={styles} />
              <Metric value={String(data.stats.selectedItems)} label="精选条目" styles={styles} />
              <Metric value={String(data.stats.clusters)} label="事件聚簇" styles={styles} />
            </View>
            <Text style={styles.metaLine}>
              最近抓取：{formatTime(data.stats.lastFetchedAt) || '暂无记录'}
              {data.stats.editorialItems > 0 ? ` · 精选池 ${data.stats.editorialItems} 条` : ''}
            </Text>
          </>
        ) : null}
      </View>

      {isLoading && !data ? (
        <View style={styles.stateCard}>
          <Text style={styles.stateText}>正在加载信源雷达…</Text>
        </View>
      ) : error && !data ? (
        <View style={styles.stateCard}>
          <Text style={styles.stateText}>{error}</Text>
          <View style={styles.actionRow}>
            <Button variant="tertiary" size="mini" onPress={refresh}>
              <Text style={styles.actionText}>重试</Text>
            </Button>
          </View>
        </View>
      ) : data ? (
        <>
          <Text style={styles.sectionTitle}>热点聚簇 · {data.clusters.length}</Text>
          {data.clusters.length === 0 ? (
            <View style={styles.stateCard}>
              <Text style={styles.stateText}>暂无聚簇事件，等下一轮采集后再看。</Text>
            </View>
          ) : (
            data.clusters.slice(0, 8).map((cluster) => (
              <View key={cluster.id} style={styles.card}>
                <View style={styles.cardHead}>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{cluster.heatLabel}</Text>
                  </View>
                  <Text style={styles.cardTitle}>{cluster.title}</Text>
                </View>
                {cluster.summary ? (
                  <Text style={styles.summary} numberOfLines={3}>
                    {cluster.summary}
                  </Text>
                ) : null}
                <Text style={styles.metaLine}>
                  热度 {Math.round(cluster.hotness)} · {cluster.sourceCount} 家来源 · {cluster.itemCount} 条报道
                  {typeof cluster.growthRate === 'number' ? ` · 涨速 ${cluster.growthRate > 0 ? '+' : ''}${cluster.growthRate}%` : ''}
                </Text>
                <Text style={styles.metaLine} numberOfLines={1}>
                  代表来源：{cluster.representativeSource}
                </Text>
                {cluster.representativeUrl ? (
                  <View style={styles.actionRow}>
                    <Button
                      variant="tertiary"
                      size="mini"
                      onPress={() => void openExternal(cluster.representativeUrl)}
                    >
                      <Text style={styles.actionText}>查看代表报道</Text>
                    </Button>
                  </View>
                ) : null}
              </View>
            ))
          )}

          <Text style={styles.sectionTitle}>最新入库 · {data.latest.length}</Text>
          {data.latest.length === 0 ? (
            <View style={styles.stateCard}>
              <Text style={styles.stateText}>暂无最新入库条目。</Text>
            </View>
          ) : (
            data.latest.slice(0, 10).map((item) => (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardHead}>
                  {item.selected ? (
                    <View style={[styles.badge, styles.badgeSuccess]}>
                      <Text style={[styles.badgeText, styles.badgeSuccessText]}>精选</Text>
                    </View>
                  ) : null}
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.score} 分</Text>
                  </View>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                </View>
                {item.summary ? (
                  <Text style={styles.summary} numberOfLines={3}>
                    {item.summary}
                  </Text>
                ) : null}
                {item.keywords.length > 0 ? (
                  <View style={styles.chipRow}>
                    {item.keywords.slice(0, 5).map((keyword) => (
                      <View key={keyword} style={styles.tag}>
                        <Text style={styles.tagText}>{keyword}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                <Text style={styles.metaLine}>
                  {item.sourceName} · {newsEngineSourceTypeLabel(item.sourceKind)}
                  {item.publishedAt ? ` · ${formatTime(item.publishedAt)}` : ''}
                </Text>
                {item.scoreReason ? (
                  <Text style={styles.metaLine} numberOfLines={2}>
                    评分说明：{item.scoreReason}
                  </Text>
                ) : null}
                {item.url ? (
                  <View style={styles.actionRow}>
                    <Button
                      variant="tertiary"
                      size="mini"
                      onPress={() => void openExternal(item.url)}
                    >
                      <Text style={styles.actionText}>读原文</Text>
                    </Button>
                  </View>
                ) : null}
              </View>
            ))
          )}

          <Text style={styles.sectionTitle}>信源清单 · {data.sources.length}</Text>
          {data.sources.map((source) => (
            <View key={source.id} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={[styles.badge, source.enabled ? styles.badgeSuccess : null]}>
                  <Text style={[styles.badgeText, source.enabled ? styles.badgeSuccessText : null]}>
                    {source.enabled ? '已启用' : '已停用'}
                  </Text>
                </View>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{source.tier}</Text>
                </View>
                <Text style={styles.cardTitle}>{source.name}</Text>
              </View>
              <Text style={styles.metaLine}>
                {newsEngineSourceTypeLabel(source.kind)} · 已入库 {source.itemCount} 条 · 最近状态{' '}
                {source.lastFetchStatus || '暂无'}
                {source.lastFetchAt ? ` · ${formatTime(source.lastFetchAt)}` : ''}
              </Text>
              {source.lastError ? (
                <Text style={[styles.metaLine, styles.badgeWarnText]} numberOfLines={3}>
                  最近错误：{source.lastError}
                </Text>
              ) : null}
              <View style={styles.actionRow}>
                {source.url ? (
                  <Button
                    variant="tertiary"
                    size="mini"
                    onPress={() => void openExternal(source.url)}
                  >
                    <Text style={styles.actionText}>打开信源</Text>
                  </Button>
                ) : null}
              </View>
            </View>
          ))}
        </>
      ) : null}
    </ScrollView>
  )
}

function Metric({
  value,
  label,
  styles,
}: {
  value: string
  label: string
  styles: ReturnType<typeof createNewsMonitorStyles>
}) {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  )
}