// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-engine-board-rn-20261221

import { useMemo, type ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button, openExternal, Refreshable } from '@ihui/ui-native'
import { useNewsEngine } from '@ihui/shared/hooks/use-news-engine'
import { newsEngineSourceTypeLabel } from '@ihui/shared/news'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { createNewsMonitorStyles } from './news-monitor-styles'
import { NewsMonitorMetric } from './NewsMonitorMetric'
import { formatNewsTime as formatTime } from './news-format'
import { EmptyState, ErrorState } from '../../components/ScreenStates'

interface Props {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  header?: ReactNode
}

/** RN 版「AI 信源雷达」：与 Web 共用 useNewsEngine，展示统计、热点聚簇、最新入库与信源清单。 */
export function NewsEngineBoard({ t, colorScheme = 'light', header }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsMonitorStyles(tk), [tk])
  const { data, isLoading, error, refresh } = useNewsEngine()
  const sourceTypeLabel = (kind: Parameters<typeof newsEngineSourceTypeLabel>[0]) => {
    const key = `aiNews.newsEngine.sourceTypes.${kind}.label`
    const value = t(key)
    return value === key ? newsEngineSourceTypeLabel(kind) : value
  }

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<Refreshable refreshing={isLoading && !!data} onRefresh={refresh} />}
    >
      {header}
      <View style={styles.hero}>
        <Text style={styles.title}>{t('aiNews.newsEngine.rnTitle')}</Text>
        <Text style={styles.desc}>
          {t('aiNews.newsEngine.rnDesc')}
        </Text>
        {data ? (
          <>
            <View style={styles.metricGrid}>
              <NewsMonitorMetric value={`${data.stats.enabledSources}/${data.stats.sources}`} label={t('aiNews.newsEngine.rnEnabledSources')} styles={styles} />
              <NewsMonitorMetric value={String(data.stats.items)} label={t('aiNews.newsEngine.rnItems')} styles={styles} />
              <NewsMonitorMetric value={String(data.stats.selectedItems)} label={t('aiNews.newsEngine.rnSelectedItems')} styles={styles} />
              <NewsMonitorMetric value={String(data.stats.clusters)} label={t('aiNews.newsEngine.statsClusters')} styles={styles} />
            </View>
            <Text style={styles.metaLine}>
              {t('aiNews.newsEngine.rnLastFetched', {
                time: formatTime(data.stats.lastFetchedAt) || t('aiNews.newsEngine.rnNoRecord'),
              })}
              {data.stats.editorialItems > 0
                ? t('aiNews.newsEngine.rnEditorialPool', { count: data.stats.editorialItems })
                : ''}
            </Text>
          </>
        ) : null}
      </View>

      {isLoading && !data ? (
        <EmptyState dense title={t('aiNews.newsEngine.rnLoading')} colorScheme={colorScheme} />
      ) : error && !data ? (
        <ErrorState
          dense
          message={error}
          onRetry={refresh}
          retryLabel={t('aiNews.newsEngine.reload')}
          colorScheme={colorScheme}
        />
      ) : data ? (
        <>
          <Text style={styles.sectionTitle}>
            {t('aiNews.newsEngine.rnClusterSectionTitle', { count: data.clusters.length })}
          </Text>
          {data.clusters.length === 0 ? (
            <EmptyState dense title={t('aiNews.newsEngine.rnClusterEmpty')} colorScheme={colorScheme} />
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
                  {t('aiNews.newsEngine.rnClusterMeta', {
                    hotness: Math.round(cluster.hotness),
                    sources: cluster.sourceCount,
                    items: cluster.itemCount,
                  })}
                  {typeof cluster.growthRate === 'number'
                    ? t('aiNews.newsEngine.rnClusterGrowth', {
                        rate: `${cluster.growthRate > 0 ? '+' : ''}${cluster.growthRate}`,
                      })
                    : ''}
                </Text>
                <Text style={styles.metaLine} numberOfLines={1}>
                  {t('aiNews.newsEngine.rnRepSource', { source: cluster.representativeSource })}
                </Text>
                {cluster.representativeUrl ? (
                  <View style={styles.actionRow}>
                    <Button
                      variant="tertiary"
                      size="mini"
                      onPress={() => void openExternal(cluster.representativeUrl)}
                    >
                      <Text style={styles.actionText}>{t('aiNews.newsEngine.clusterReadRep')}</Text>
                    </Button>
                  </View>
                ) : null}
              </View>
            ))
          )}

          <Text style={styles.sectionTitle}>
            {t('aiNews.newsEngine.latestTitle')} · {data.latest.length}
          </Text>
          {data.latest.length === 0 ? (
            <EmptyState dense title={t('aiNews.newsEngine.rnLatestEmpty')} colorScheme={colorScheme} />
          ) : (
            data.latest.slice(0, 10).map((item) => (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardHead}>
                  {item.selected ? (
                    <View style={[styles.badge, styles.badgeSuccess]}>
                      <Text style={[styles.badgeText, styles.badgeSuccessText]}>
                        {t('aiNews.newsEngine.latestSelected')}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                    {t('aiNews.newsEngine.clusterScore', { score: item.score })}
                  </Text>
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
                  {item.sourceName} · {sourceTypeLabel(item.sourceKind)}
                  {item.publishedAt ? ` · ${formatTime(item.publishedAt)}` : ''}
                </Text>
                {item.scoreReason ? (
                  <Text style={styles.metaLine} numberOfLines={2}>
                    {t('aiNews.newsEngine.rnScoreReason', { reason: item.scoreReason })}
                  </Text>
                ) : null}
                {item.url ? (
                  <View style={styles.actionRow}>
                    <Button
                      variant="tertiary"
                      size="mini"
                      onPress={() => void openExternal(item.url)}
                    >
                      <Text style={styles.actionText}>{t('aiNews.newsEngine.rnReadArticle')}</Text>
                    </Button>
                  </View>
                ) : null}
              </View>
            ))
          )}

          <Text style={styles.sectionTitle}>
            {t('aiNews.newsEngine.rnSourcesSectionTitle', { count: data.sources.length })}
          </Text>
          {data.sources.map((source) => (
            <View key={source.id} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={[styles.badge, source.enabled ? styles.badgeSuccess : null]}>
                  <Text style={[styles.badgeText, source.enabled ? styles.badgeSuccessText : null]}>
                    {source.enabled
                      ? t('aiNews.newsEngine.rnSourceEnabled')
                      : t('aiNews.newsEngine.rnSourceDisabled')}
                  </Text>
                </View>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{source.tier}</Text>
                </View>
                <Text style={styles.cardTitle}>{source.name}</Text>
              </View>
              <Text style={styles.metaLine}>
                {sourceTypeLabel(source.kind)} ·{' '}
                {t('aiNews.newsEngine.rnSourceMeta', {
                  count: source.itemCount,
                  status: source.lastFetchStatus || t('aiNews.newsEngine.rnNone'),
                })}
                {source.lastFetchAt ? ` · ${formatTime(source.lastFetchAt)}` : ''}
              </Text>
              {source.lastError ? (
                <Text style={[styles.metaLine, styles.badgeWarnText]} numberOfLines={3}>
                  {t('aiNews.newsEngine.sourceFailure', { error: source.lastError })}
                </Text>
              ) : null}
              <View style={styles.actionRow}>
                {source.url ? (
                  <Button
                    variant="tertiary"
                    size="mini"
                    onPress={() => void openExternal(source.url)}
                  >
                    <Text style={styles.actionText}>{t('aiNews.newsEngine.rnOpenSource')}</Text>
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
