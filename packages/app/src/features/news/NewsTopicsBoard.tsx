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
import { getTokens } from '../../theme/tokens'
import { createNewsTopicsStyles } from './news-topics-styles'
import { NewsTopicChronicleModal } from './NewsTopicChronicleModal'

interface Props {
  colorScheme?: 'light' | 'dark'
  header?: ReactNode
  onOpenArticle?: (id: string) => void
  onSelectTopic?: (slug: string) => void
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

/** RN 版「AI 主题总览」：与 Web 主题页共用 useNewsTrends + buildNewsTopicOverview，支持分组/周期/排序/搜索与大事记。 */
export function NewsTopicsBoard({ colorScheme = 'light', header, onOpenArticle, onSelectTopic }: Props) {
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

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<Refreshable refreshing={isLoading && !showInitialSkeleton} onRefresh={refresh} />}
      >
        {header}
        <View style={styles.hero}>
          <Text style={styles.title}>AI 主题总览</Text>
          <Text style={styles.desc}>
            {data.topicCatalog.length} 个主题 · 近 {rangeDays} 天 · 按主题看热度、动能与最新一条资讯。
          </Text>
          <SearchInput
            colorScheme={colorScheme}
            value={query}
            onChangeText={setQuery}
            placeholder="搜索主题名称、关键词或 slug"
            accessibilityLabel="搜索主题"
          />
          <View style={styles.chipRow}>
            <Text style={styles.filterLabel}>分组</Text>
            <OptionChip
              selected={groupFilter === 'all'}
              role="tab"
              variant="soft"
              label="全部"
              onPress={() => setGroupFilter('all')}
            />
            {NEWS_TOPIC_GROUPS.map((group) => (
              <OptionChip
                key={group.id}
                selected={groupFilter === group.id}
                role="tab"
                variant="soft"
                label={group.label}
                onPress={() => setGroupFilter(group.id)}
              />
            ))}
          </View>
          <View style={styles.chipRow}>
            <Text style={styles.filterLabel}>周期</Text>
            {NEWS_TOPIC_RANGE_OPTIONS.map((days) => (
              <OptionChip
                key={days}
                selected={rangeDays === days}
                role="tab"
                variant="soft"
                label={`近 ${days} 天`}
                onPress={() => setRangeDays(days)}
              />
            ))}
            <Text style={styles.filterLabel}>排序</Text>
            {NEWS_TOPIC_SORT_OPTIONS.map((option) => (
              <OptionChip
                key={option.value}
                selected={sort === option.value}
                role="tab"
                variant="soft"
                label={option.label}
                onPress={() => setSort(option.value)}
              />
            ))}
          </View>
          <Text style={styles.metaLine}>
            近 {rangeDays} 天共 {data.total} 条 · 活跃主题 {activeCount}/{data.topicCatalog.length} · 升温主题{' '}
            {warmingCount}
            {data.changePercent !== null
              ? ` · 环比 ${data.changePercent > 0 ? '+' : ''}${data.changePercent}%`
              : ''}
          </Text>
        </View>

        {showInitialSkeleton ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateText}>正在加载主题情报…</Text>
          </View>
        ) : error && activeCount === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateText}>{error}</Text>
            <View style={styles.actionRow}>
              <Button variant="tertiary" size="mini" onPress={refresh}>
                <Text style={styles.actionText}>重试</Text>
              </Button>
            </View>
          </View>
        ) : groups.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateText}>没有找到与“{query.trim()}”匹配的主题。</Text>
            <View style={styles.actionRow}>
              <Button variant="tertiary" size="mini" onPress={() => setQuery('')}>
                <Text style={styles.actionText}>清空搜索</Text>
              </Button>
            </View>
          </View>
        ) : (
          groups.map((group) => (
            <View key={group.id} style={styles.groupHead}>
              <Text style={styles.groupTitle}>
                {group.label} · {group.topics.length}
              </Text>
              <Text style={styles.groupDesc}>{group.description}</Text>
              {group.topics.map((topic) => (
                <TopicCard
                  key={topic.slug}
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
          统计按北京时间自然日分桶；动量 = 近 3 日资讯量对比前 3 日，样本不足 6 天时自动缩小窗口。
        </Text>
      </ScrollView>
      <NewsTopicChronicleModal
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
  topic,
  styles,
  onChronicle,
  onSelect,
}: {
  topic: NewsTrendCatalogTopic
  styles: ReturnType<typeof createNewsTopicsStyles>
  onChronicle: () => void
  onSelect?: () => void
}) {
  const momentum = topic.momentum
  const momentumText =
    momentum && (momentum.delta !== 0 || momentum.recentCount > 0)
      ? `近 ${momentum.recentDays} 日 ${momentum.recentCount} 条 · 前 ${momentum.recentDays} 日 ${momentum.priorCount} 条 · ${
          momentum.delta > 0 ? '+' : ''
        }${momentum.delta}${momentum.changePercent !== null ? ` (${momentum.changePercent > 0 ? '+' : ''}${momentum.changePercent}%)` : ''}`
      : '近 3 日暂无新增'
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
            {topic.latest.sourceName || '未知来源'} · {formatTime(topic.latest.publishedAt)}
          </Text>
        </View>
      ) : null}
      <View style={styles.actionRow}>
        <Button variant="secondary" size="mini" onPress={onChronicle}>
          <Text style={styles.secondaryActionText}>主题大事记</Text>
        </Button>
        {onSelect ? (
          <Button variant="tertiary" size="mini" onPress={onSelect}>
            <Text style={styles.actionText}>看该主题资讯</Text>
          </Button>
        ) : null}
      </View>
    </View>
  )
}