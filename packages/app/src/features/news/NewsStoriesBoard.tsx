// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-stories-board-rn-20261221

import { useMemo, useState, type ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button, OptionChip, Refreshable } from '@ihui/ui-native'
import { SearchInput } from '../../components/SearchInput'
import { useNewsStoriesArchive } from '@ihui/shared/hooks/use-news-stories-archive'
import { useNewsStoriesFilters, type NewsStoriesArchiveSort as ArchiveSort, type NewsStoriesStatusFilter as StatusFilter } from '@ihui/shared/hooks/use-news-stories-filters'
import {
  newsTopicLabel,
  normalizeNewsStoryStatus,
  type NewsStoryArchiveEntry,
} from '@ihui/shared/news'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { createNewsStoriesStyles } from './news-stories-styles'
import { EmptyState, ErrorState } from '../../components/ScreenStates'
import { NewsStoryDetailModal } from './NewsStoryDetailModal'

const STATUS_OPTIONS: StatusFilter[] = ['all', 'active', 'watching', 'settled']
const STATUS_LABELS: Record<StatusFilter, string> = {
  all: 'aiNews.newsStories.statusAll',
  active: 'aiNews.newsStories.statusActive',
  watching: 'aiNews.newsStories.statusWatching',
  settled: 'aiNews.newsStories.statusSettled',
}
const SORT_OPTIONS: { id: ArchiveSort; labelKey: string }[] = [
  { id: 'latest', labelKey: 'aiNews.newsStories.sortLatest' },
  { id: 'reports', labelKey: 'aiNews.newsStories.sortReports' },
  { id: 'sources', labelKey: 'aiNews.newsStories.sortSources' },
]

interface Props {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  header?: ReactNode
  onOpenArticle?: (id: string) => void
}

function storyStatusLabel(status: string, t: TFunction): string {
  if (status === 'active') return t('aiNews.newsStories.statusActive')
  if (status === 'watching') return t('aiNews.newsStories.statusWatching')
  if (status === 'settled') return t('aiNews.newsStories.statusSettled')
  return t('aiNews.newsStories.statusUnknown')
}

function topicText(slug: string, fallback: string): string {
  const label = newsTopicLabel(slug)
  return label !== slug ? label : fallback
}

/** RN 版「AI 事件库」：与 Web 事件库共用 useNewsStoriesArchive，支持状态/主题/搜索/排序/分页与事件情报室弹层。 */
export function NewsStoriesBoard({ t, colorScheme = 'light', header, onOpenArticle }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsStoriesStyles(tk), [tk])
  const {
    page,
    setPage,
    status,
    topic,
    sort,
    searchInput,
    setSearchInput,
    q,
    changeStatus,
    changeTopic,
    changeSort,
    resetFilters,
  } = useNewsStoriesFilters()
  const [storyId, setStoryId] = useState<string | null>(null)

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
          <Text style={styles.title}>{t('aiNews.newsStories.title')}</Text>
          <Text style={styles.desc}>
            {t('aiNews.newsStories.subtitle')}
          </Text>
          <SearchInput
            colorScheme={colorScheme}
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder={t('aiNews.newsStories.searchPlaceholder')}
            accessibilityLabel={t('aiNews.newsStories.searchAria')}
          />
          <View style={styles.chipRow}>
            {STATUS_OPTIONS.map((item) => (
              <OptionChip
                key={item}
                selected={status === item}
                role="tab"
                variant="soft"
                label={`${t(STATUS_LABELS[item])} ${statusCounts[item]}`}
                onPress={() => changeStatus(item)}
              />
            ))}
            {hasActiveFilter ? (
              <Button variant="tertiary" size="mini" onPress={resetFilters}>
                <Text style={styles.actionText}>{t('aiNews.newsStories.clearFilters')}</Text>
              </Button>
            ) : null}
          </View>
          <View style={styles.chipRow}>
            <Text style={styles.filterLabel}>{t('aiNews.newsStories.sortLabel')}</Text>
            {SORT_OPTIONS.map((item) => (
              <OptionChip
                key={item.id}
                selected={sort === item.id}
                role="tab"
                variant="soft"
                label={t(item.labelKey)}
                onPress={() => changeSort(item.id)}
              />
            ))}
          </View>
          {topicChips.length > 0 ? (
            <View style={styles.chipRow}>
              <Text style={styles.filterLabel}>{t('aiNews.newsStories.hotTopics')}</Text>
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
            {t('aiNews.newsStories.archiveCount', { count: statusCounts.all })}
            {data.meta.archivedTotal > 0 && data.total > 0
              ? t('aiNews.newsStories.filterHits', { count: data.total })
              : ''}
            {archive.isFetching && !showInitialSkeleton ? t('aiNews.newsStories.updating') : ''}
          </Text>
        </View>

        {showInitialSkeleton ? (
          <EmptyState dense title={t('aiNews.newsStories.loadingAria')} colorScheme={colorScheme} />
        ) : archive.error && data.entries.length === 0 ? (
          <ErrorState
            dense
            message={archive.error}
            onRetry={archive.refresh}
            retryLabel={t('aiNews.newsStories.retry')}
            colorScheme={colorScheme}
          />
        ) : data.entries.length === 0 ? (
          <EmptyState
            dense
            title={hasActiveFilter ? t('aiNews.newsStories.emptyFilteredMessage') : t('aiNews.newsStories.emptyNoneMessage')}
            actionLabel={hasActiveFilter ? t('aiNews.newsStories.clearFilters') : undefined}
            onAction={hasActiveFilter ? resetFilters : undefined}
            colorScheme={colorScheme}
          />
        ) : (
          data.entries.map((entry) => (
            <StoryCard
              key={entry.publicId}
              entry={entry}
              styles={styles}
              t={t}
              onOpen={() => setStoryId(entry.publicId)}
            />
          ))
        )}

        {data.total > 0 ? (
          <View style={styles.pager}>
            <Text style={styles.metaLine}>
              {t('aiNews.newsStories.pageInfoShort', { page: shownPage, pages: pageCount, total: data.total })}
            </Text>
            <View style={styles.actionRow}>
              <Button
                variant="secondary"
                size="mini"
                disabled={shownPage <= 1 || archive.isFetching}
                onPress={() => setPage(1)}
              >
                <Text style={styles.secondaryActionText}>{t('aiNews.newsStories.first')}</Text>
              </Button>
              <Button
                variant="secondary"
                size="mini"
                disabled={shownPage <= 1 || archive.isFetching}
                onPress={() => setPage(Math.max(1, shownPage - 1))}
              >
                <Text style={styles.secondaryActionText}>{t('aiNews.newsStories.prev')}</Text>
              </Button>
              <Button
                variant="secondary"
                size="mini"
                disabled={shownPage >= pageCount || archive.isFetching}
                onPress={() => setPage(Math.min(pageCount, shownPage + 1))}
              >
                <Text style={styles.secondaryActionText}>{t('aiNews.newsStories.next')}</Text>
              </Button>
              <Button
                variant="secondary"
                size="mini"
                disabled={shownPage >= pageCount || archive.isFetching}
                onPress={() => setPage(pageCount)}
              >
                <Text style={styles.secondaryActionText}>{t('aiNews.newsStories.last')}</Text>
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
  t,
  onOpen,
}: {
  entry: NewsStoryArchiveEntry
  styles: ReturnType<typeof createNewsStoriesStyles>
  t: TFunction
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
            {storyStatusLabel(status, t)}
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
        <Text style={styles.metaLine}>{t('aiNews.newsStories.sourceCount', { count: entry.sourceCount })}</Text>
        <Text style={styles.metaLine}>{t('aiNews.newsStories.reportCount', { count: entry.reportCount })}</Text>
        {entry.coverageCount > 0 ? (
          <View style={styles.coverageBadge}>
            <Text style={styles.coverageText}>
              {t('aiNews.newsStories.coveredCount', { count: entry.coverageCount })}
              {typeof entry.maxAiScore === 'number' ? ` · AI ${Math.round(entry.maxAiScore)}` : ''}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.actionRow}>
        <Button variant="secondary" size="mini" onPress={onOpen}>
          <Text style={styles.secondaryActionText}>{t('newsFeedUi.storyViewChronicle')}</Text>
        </Button>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
