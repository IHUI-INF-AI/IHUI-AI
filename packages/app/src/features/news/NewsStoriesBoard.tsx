// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-stories-board-rn-20261221

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button, OptionChip, Refreshable } from '@ihui/ui-native'
import { SearchInput } from '../../components/SearchInput'
import { useNewsStoriesArchive } from '@ihui/shared/hooks/use-news-stories-archive'
import {
  NEWS_STORY_STATUS_LABELS,
  newsTopicLabel,
  normalizeNewsStoryStatus,
  type NewsStoryArchiveEntry,
} from '@ihui/shared/news'
import { getTokens } from '../../theme/tokens'
import { createNewsStoriesStyles } from './news-stories-styles'
import { NewsStoryDetailModal } from './NewsStoryDetailModal'

type StatusFilter = 'all' | 'active' | 'watching' | 'settled'
type ArchiveSort = 'latest' | 'reports' | 'sources'

const STATUS_OPTIONS: StatusFilter[] = ['all', 'active', 'watching', 'settled']
const STATUS_LABELS: Record<StatusFilter, string> = {
  all: '全部',
  active: NEWS_STORY_STATUS_LABELS.active,
  watching: NEWS_STORY_STATUS_LABELS.watching,
  settled: NEWS_STORY_STATUS_LABELS.settled,
}
const SORT_OPTIONS: { id: ArchiveSort; label: string }[] = [
  { id: 'latest', label: '最新' },
  { id: 'reports', label: '报道最多' },
  { id: 'sources', label: '来源最多' },
]

interface Props {
  colorScheme?: 'light' | 'dark'
  header?: ReactNode
  onOpenArticle?: (id: string) => void
}

function topicText(slug: string, fallback: string): string {
  const label = newsTopicLabel(slug)
  return label !== slug ? label : fallback
}

/** RN 版「AI 事件库」：与 Web 事件库共用 useNewsStoriesArchive，支持状态/主题/搜索/排序/分页与事件情报室弹层。 */
export function NewsStoriesBoard({ colorScheme = 'light', header, onOpenArticle }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsStoriesStyles(tk), [tk])
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<StatusFilter>('all')
  const [topic, setTopic] = useState('')
  const [sort, setSort] = useState<ArchiveSort>('latest')
  const [searchInput, setSearchInput] = useState('')
  const [q, setQ] = useState('')
  const [storyId, setStoryId] = useState<string | null>(null)

  useEffect(() => {
    const next = searchInput.trim()
    const timer = setTimeout(() => {
      if (next !== q) {
        setQ(next)
        setPage(1)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput, q])

  const archive = useNewsStoriesArchive({
    page,
    status,
    topic: topic || undefined,
    q: q || undefined,
    sort,
  })
  const data = archive.data
  const shownPage = data.page
  const pageCount = Math.max(1, data.pageCount)
  const statusCounts: Record<StatusFilter, number> = {
    all: data.meta.archivedTotal || data.total || data.entries.length,
    active: data.statusCounts.active,
    watching: data.statusCounts.watching,
    settled: data.statusCounts.settled,
  }
  const hasActiveFilter = status !== 'all' || Boolean(topic) || Boolean(q)
  const topicChips = useMemo(() => {
    const chips = data.topTopics.slice(0, 12)
    if (topic && !chips.some((item) => item.slug === topic)) {
      chips.push({ slug: topic, name: topic, count: 0 })
    }
    return chips
  }, [data.topTopics, topic])

  const changeStatus = (next: StatusFilter) => {
    setStatus(next)
    setPage(1)
  }
  const changeTopic = (next: string) => {
    setTopic((current) => (current === next ? '' : next))
    setPage(1)
  }
  const changeSort = (next: ArchiveSort) => {
    setSort(next)
    setPage(1)
  }
  const resetFilters = () => {
    setStatus('all')
    setTopic('')
    setSort('latest')
    setSearchInput('')
    setQ('')
    setPage(1)
  }

  const showInitialSkeleton = archive.isLoading && data.entries.length === 0

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<Refreshable refreshing={archive.isFetching && !showInitialSkeleton} onRefresh={archive.refresh} />}
      >
        {header}
        <View style={styles.hero}>
          <Text style={styles.title}>AI 事件库</Text>
          <Text style={styles.desc}>
            把分散报道按事件聚簇，一屏看清发酵态势、核心进展、一手信源与站内收录情况。
          </Text>
          <SearchInput
            colorScheme={colorScheme}
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder="搜索事件标题、摘要或主题"
            accessibilityLabel="搜索事件库"
          />
          <View style={styles.chipRow}>
            {STATUS_OPTIONS.map((item) => (
              <OptionChip
                key={item}
                selected={status === item}
                role="tab"
                variant="soft"
                label={`${STATUS_LABELS[item]} ${statusCounts[item]}`}
                onPress={() => changeStatus(item)}
              />
            ))}
            {hasActiveFilter ? (
              <Button variant="tertiary" size="mini" onPress={resetFilters}>
                <Text style={styles.actionText}>清空筛选</Text>
              </Button>
            ) : null}
          </View>
          <View style={styles.chipRow}>
            <Text style={styles.filterLabel}>排序</Text>
            {SORT_OPTIONS.map((item) => (
              <OptionChip
                key={item.id}
                selected={sort === item.id}
                role="tab"
                variant="soft"
                label={item.label}
                onPress={() => changeSort(item.id)}
              />
            ))}
          </View>
          {topicChips.length > 0 ? (
            <View style={styles.chipRow}>
              <Text style={styles.filterLabel}>热门主题</Text>
              {topicChips.map((item) => (
                <OptionChip
                  key={item.slug}
                  selected={topic === item.slug}
                  role="tab"
                  variant="soft"
                  label={`${topicText(item.slug, item.name)}${item.count > 0 ? ` ${item.count}` : ''}`}
                  onPress={() => changeTopic(item.slug)}
                />
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.pager}>
          <Text style={styles.metaLine}>
            已归档 {statusCounts.all} 个事件
            {data.meta.archivedTotal > 0 && data.total > 0 ? ` · 当前筛选命中 ${data.total}` : ''}
            {archive.isFetching && !showInitialSkeleton ? ' · 更新中…' : ''}
          </Text>
        </View>

        {showInitialSkeleton ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateText}>正在加载事件库…</Text>
          </View>
        ) : archive.error && data.entries.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateText}>{archive.error}</Text>
            <View style={styles.actionRow}>
              <Button variant="tertiary" size="mini" onPress={archive.refresh}>
                <Text style={styles.actionText}>重试</Text>
              </Button>
            </View>
          </View>
        ) : data.entries.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateText}>
              {hasActiveFilter ? '没有符合筛选条件的事件，换个条件试试。' : '事件库暂时为空，稍后再来看看。'}
            </Text>
            {hasActiveFilter ? (
              <View style={styles.actionRow}>
                <Button variant="tertiary" size="mini" onPress={resetFilters}>
                  <Text style={styles.actionText}>清空筛选</Text>
                </Button>
              </View>
            ) : null}
          </View>
        ) : (
          data.entries.map((entry) => (
            <StoryCard
              key={entry.publicId}
              entry={entry}
              styles={styles}
              onOpen={() => setStoryId(entry.publicId)}
            />
          ))
        )}

        {data.total > 0 ? (
          <View style={styles.pager}>
            <Text style={styles.metaLine}>
              第 {shownPage} / {pageCount} 页 · 共 {data.total} 条
            </Text>
            <View style={styles.actionRow}>
              <Button
                variant="secondary"
                size="mini"
                disabled={shownPage <= 1 || archive.isFetching}
                onPress={() => setPage(1)}
              >
                <Text style={styles.secondaryActionText}>首页</Text>
              </Button>
              <Button
                variant="secondary"
                size="mini"
                disabled={shownPage <= 1 || archive.isFetching}
                onPress={() => setPage(Math.max(1, shownPage - 1))}
              >
                <Text style={styles.secondaryActionText}>上一页</Text>
              </Button>
              <Button
                variant="secondary"
                size="mini"
                disabled={shownPage >= pageCount || archive.isFetching}
                onPress={() => setPage(Math.min(pageCount, shownPage + 1))}
              >
                <Text style={styles.secondaryActionText}>下一页</Text>
              </Button>
              <Button
                variant="secondary"
                size="mini"
                disabled={shownPage >= pageCount || archive.isFetching}
                onPress={() => setPage(pageCount)}
              >
                <Text style={styles.secondaryActionText}>尾页</Text>
              </Button>
            </View>
          </View>
        ) : null}
      </ScrollView>
      <NewsStoryDetailModal
        storyId={storyId}
        colorScheme={colorScheme}
        onClose={() => setStoryId(null)}
        onOpenArticle={onOpenArticle}
      />
    </>
  )
}

function StoryCard({
  entry,
  styles,
  onOpen,
}: {
  entry: NewsStoryArchiveEntry
  styles: ReturnType<typeof createNewsStoriesStyles>
  onOpen: () => void
}) {
  const status = normalizeNewsStoryStatus(entry.status)
  const topics = entry.topics.slice(0, 4)
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View
          style={[
            styles.statusBadge,
            status === 'active' ? styles.statusActive : status === 'watching' ? styles.statusWatching : null,
          ]}
        >
          <Text
            style={[
              styles.statusText,
              status === 'active'
                ? styles.statusActiveText
                : status === 'watching'
                  ? styles.statusWatchingText
                  : null,
            ]}
          >
            {NEWS_STORY_STATUS_LABELS[status]}
          </Text>
        </View>
        <Text style={styles.cardTitle}>{entry.title}</Text>
      </View>
      {entry.summary ? (
        <Text style={styles.summary} numberOfLines={3}>
          {entry.summary}
        </Text>
      ) : null}
      {topics.length > 0 ? (
        <View style={styles.chipRow}>
          {topics.map((item) => (
            <View key={item.slug} style={styles.topicTag}>
              <Text style={styles.topicTagText}>{topicText(item.slug, item.name)}</Text>
            </View>
          ))}
          {entry.topics.length > topics.length ? (
            <Text style={styles.metaLine}>+{entry.topics.length - topics.length}</Text>
          ) : null}
        </View>
      ) : null}
      <View style={styles.chipRow}>
        <Text style={styles.metaLine}>来源 {entry.sourceCount}</Text>
        <Text style={styles.metaLine}>报道 {entry.reportCount}</Text>
        {entry.coverageCount > 0 ? (
          <View style={styles.coverageBadge}>
            <Text style={styles.coverageText}>
              已收录 {entry.coverageCount}
              {typeof entry.maxAiScore === 'number' ? ` · AI ${Math.round(entry.maxAiScore)}` : ''}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.actionRow}>
        <Button variant="secondary" size="mini" onPress={onOpen}>
          <Text style={styles.secondaryActionText}>查看事件脉络</Text>
        </Button>
      </View>
    </View>
  )
}