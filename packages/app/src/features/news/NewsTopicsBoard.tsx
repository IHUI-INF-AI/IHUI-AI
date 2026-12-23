// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-topics-board-rn-20261221

import { useMemo, useState, type ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button, OptionChip, Refreshable } from '@ihui/ui-native'
import { SearchInput } from '../../components/SearchInput'
import { useNewsTrends } from '@ihui/shared/hooks/use-news-trends'
import {
  NEWS_TOPIC_GROUPS,
  NEWS_TOPIC_RANGE_OPTIONS,
  NEWS_TOPIC_SORT_OPTIONS,
  buildNewsTopicOverview,
  newsTopicLabel,
  type NewsTopicChronicleDays,
  type NewsTopicSort,
  type NewsTrendCatalogTopic,
  type NewsTrendRange,
} from '@ihui/shared/news'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { createNewsTopicsStyles } from './news-topics-styles'
import { EmptyState, ErrorState } from '../../components/ScreenStates'
import { formatNewsTime as formatTime } from './news-format'
import { NewsTopicChronicleModal } from './NewsTopicChronicleModal'

interface Props {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  header?: ReactNode
  onOpenArticle?: (id: string) => void
  onSelectTopic?: (slug: string) => void
}

/** RN 版「AI 主题总览」：与 Web 主题页共用 useNewsTrends + buildNewsTopicOverview，支持分组/周期/排序/搜索与大事记。 */
export function NewsTopicsBoard({ t, colorScheme = 'light', header, onOpenArticle, onSelectTopic }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsTopicsStyles(tk), [tk])
  const [groupFilter, setGroupFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [rangeDays, setRangeDays] = useState<NewsTrendRange>(30)
  const [sort, setSort] = useState<NewsTopicSort>('hot')
  const [chronicleTopic, setChronicleTopic] = useState<{ slug: string; label: string } | null>(null)
  const { data, isLoading, error, refresh } = useNewsTrends(rangeDays)

  const groups = useMemo(
    () =>
      buildNewsTopicOverview({
        data,
        rangeDays,
        groupFilter,
        keyword: query,
        sort,
        labelFor: (slug, fallback) => {
          const label = newsTopicLabel(slug)
          return label !== slug ? label : fallback
        },
      }),
    [data, rangeDays, groupFilter, query, sort],
  )
  const activeCount = data.topicCatalog.filter((topic) => topic.count > 0).length
  const warmingCount = data.topicCatalog.filter((topic) => (topic.momentum?.delta ?? 0) > 0).length
  const showInitialSkeleton = isLoading && activeCount === 0
  const SORT_LABEL_KEYS: Record<string, string> = {
    hot: 'sortHot',
    rising: 'sortRising',
    latest: 'sortLatest',
  }
  const GROUP_META_KEYS: Record<string, { label: string; desc: string }> = {
    companies: { label: 'groupCompanies', desc: 'groupCompaniesDesc' },
    directions: { label: 'groupDirections', desc: 'groupDirectionsDesc' },
    formats: { label: 'groupFormats', desc: 'groupFormatsDesc' },
  }
  const groupLabel = (group: { id: string; label: string }) => {
    const meta = GROUP_META_KEYS[group.id]
    return meta ? t(`aiNews.subscriptionTopics.${meta.label}`) : group.label
  }
  const groupDesc = (group: { id: string; description: string }) => {
    const meta = GROUP_META_KEYS[group.id]
    return meta ? t(`aiNews.subscriptionTopics.${meta.desc}`) : group.description
  }

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<Refreshable refreshing={isLoading && !showInitialSkeleton} onRefresh={refresh} />}
      >
        {header}
        <View style={styles.hero}>
          <Text style={styles.title}>{t('aiNews.newsTopics.rnTitle')}</Text>
          <Text style={styles.desc}>
            {t('aiNews.newsTopics.rnDesc', {
              count: data.topicCatalog.length,
              days: rangeDays,
            })}
          </Text>
          <SearchInput
            colorScheme={colorScheme}
            value={query}
            onChangeText={setQuery}
            placeholder={t('aiNews.newsTopics.searchPlaceholder')}
            accessibilityLabel={t('aiNews.newsTopics.searchAria')}
          />
          <View style={styles.chipRow}>
            <Text style={styles.filterLabel}>{t('aiNews.newsTopics.groupAria')}</Text>
            <OptionChip
              selected={groupFilter === 'all'}
              role="tab"
              variant="soft"
              label={t('aiNews.newsTopics.all')}
              onPress={() => setGroupFilter('all')}
            />
            {NEWS_TOPIC_GROUPS.map((group) => (
              <OptionChip
                key={group.id}
                selected={groupFilter === group.id}
                role="tab"
                variant="soft"
                label={groupLabel(group)}
                onPress={() => setGroupFilter(group.id)}
              />
            ))}
          </View>
          <View style={styles.chipRow}>
            <Text style={styles.filterLabel}>{t('aiNews.newsTopics.rnRangeLabel')}</Text>
            {NEWS_TOPIC_RANGE_OPTIONS.map((days) => (
              <OptionChip
                key={days}
                selected={rangeDays === days}
                role="tab"
                variant="soft"
                label={t('aiNews.newsTopics.rangeDays', { days })}
                onPress={() => setRangeDays(days)}
              />
            ))}
            <Text style={styles.filterLabel}>{t('aiNews.newsTopics.rnSortLabel')}</Text>
            {NEWS_TOPIC_SORT_OPTIONS.map((option) => (
              <OptionChip
                key={option.value}
                selected={sort === option.value}
                role="tab"
                variant="soft"
                label={SORT_LABEL_KEYS[option.value] ? t(`aiNews.newsTopics.${SORT_LABEL_KEYS[option.value]}`) : option.label}
                onPress={() => setSort(option.value)}
              />
            ))}
          </View>
          <Text style={styles.metaLine}>
            {t('aiNews.newsTopics.rnMeta', {
              days: rangeDays,
              total: data.total,
              active: activeCount,
              totalTopics: data.topicCatalog.length,
              warming: warmingCount,
            })}
            {data.changePercent !== null
              ? t('aiNews.newsTopics.rnMetaChange', {
                  change: `${data.changePercent > 0 ? '+' : ''}${data.changePercent}%`,
                })
              : ''}
          </Text>
        </View>

        {showInitialSkeleton ? (
          <EmptyState dense title={t('aiNews.newsTopics.rnLoading')} colorScheme={colorScheme} />
        ) : error && activeCount === 0 ? (
          <ErrorState
            dense
            message={error}
            onRetry={refresh}
            retryLabel={t('aiNews.newsTopics.reload')}
            colorScheme={colorScheme}
          />
        ) : groups.length === 0 ? (
          <EmptyState
            dense
            title={t('aiNews.newsTopics.empty', { query: query.trim() })}
            actionLabel={t('aiNews.newsTopics.clearSearch')}
            onAction={() => setQuery('')}
            colorScheme={colorScheme}
          />
        ) : (
          groups.map((group) => (
            <View key={group.id} style={styles.groupHead}>
              <Text style={styles.groupTitle}>
                {groupLabel(group)} · {group.topics.length}
              </Text>
              <Text style={styles.groupDesc}>{groupDesc(group)}</Text>
              {group.topics.map((topic) => (
                <TopicCard
                  key={topic.slug}
                  t={t}
                  topic={topic}
                  styles={styles}
                  onChronicle={() => setChronicleTopic({ slug: topic.slug, label: topic.label })}
                  onSelect={onSelectTopic ? () => onSelectTopic(topic.slug) : undefined}
                />
              ))}
            </View>
          ))
        )}

        <Text style={styles.metaLine}>
          {t('aiNews.newsTopics.rnFootnote')}
        </Text>
      </ScrollView>
      <NewsTopicChronicleModal
        t={t}
        topic={chronicleTopic}
        days={rangeDays as NewsTopicChronicleDays}
        colorScheme={colorScheme}
        onClose={() => setChronicleTopic(null)}
        onOpenArticle={onOpenArticle}
      />
    </>
  )
}

function TopicCard({
  t,
  topic,
  styles,
  onChronicle,
  onSelect,
}: {
  t: TFunction
  topic: NewsTrendCatalogTopic
  styles: ReturnType<typeof createNewsTopicsStyles>
  onChronicle: () => void
  onSelect?: () => void
}) {
  const momentum = topic.momentum
  const momentumText =
    momentum && (momentum.delta !== 0 || momentum.recentCount > 0)
      ? t('aiNews.newsTopics.rnMomentum', {
          days: momentum.recentDays,
          recent: momentum.recentCount,
          prior: momentum.priorCount,
          delta: `${momentum.delta > 0 ? '+' : ''}${momentum.delta}`,
          pct:
            momentum.changePercent !== null
              ? ` (${momentum.changePercent > 0 ? '+' : ''}${momentum.changePercent}%)`
              : '',
        })
      : t('aiNews.newsTopics.rnMomentumEmpty')
  const rising = (momentum?.delta ?? 0) > 0
  const falling = (momentum?.delta ?? 0) < 0
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>{topic.label}</Text>
        <Text style={styles.count}>{topic.count}</Text>
      </View>
      <Text
        style={[
          styles.metaLine,
          rising ? styles.momentumUp : falling ? styles.momentumDown : null,
        ]}
      >
        {momentumText}
      </Text>
      {topic.latest ? (
        <View style={styles.latestBox}>
          <Text style={styles.latestTitle} numberOfLines={2}>
            {topic.latest.title}
          </Text>
          <Text style={styles.latestMeta}>
            {topic.latest.sourceName || t('aiNews.newsTopics.rnUnknownSource')} · {formatTime(topic.latest.publishedAt)}
          </Text>
        </View>
      ) : null}
      <View style={styles.actionRow}>
        <Button variant="secondary" size="mini" onPress={onChronicle}>
          <Text style={styles.secondaryActionText}>{t('aiNews.newsTopics.rnChronicle')}</Text>
        </Button>
        {onSelect ? (
          <Button variant="tertiary" size="mini" onPress={onSelect}>
            <Text style={styles.actionText}>{t('aiNews.newsTopics.viewTopic')}</Text>
          </Button>
        ) : null}
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
