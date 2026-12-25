// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-story-detail-modal-rn-20261221

import { formatNewsTime as formatTime } from './news-format'
import { useMemo } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { AppModal, Button, DIALOG_HEIGHT_RATIOS, useDialogMaxHeightStyle } from '@ihui/ui-native'
import { useNewsStoryDetail } from '@ihui/shared/hooks/use-news-story-detail'
import { normalizeNewsStoryStatus, type NewsStoryDetail } from '@ihui/shared/news'
import { getTokens } from '../../theme/tokens'
import { createNewsStoriesStyles } from './news-stories-styles'
import { EmptyState, ErrorState } from '../../components/ScreenStates'
import type { TFunction } from '../../types'

interface Props {
  t: TFunction
  storyId: string | null
  colorScheme?: 'light' | 'dark'
  onClose: () => void
  onOpenArticle?: (id: string) => void
}

function storyStatusText(status: ReturnType<typeof normalizeNewsStoryStatus>, t: TFunction) {
  if (status === 'active') return t('aiNews.newsStories.statusActive')
  if (status === 'watching') return t('aiNews.newsStories.statusWatching')
  if (status === 'settled') return t('aiNews.newsStories.statusSettled')
  return t('aiNews.newsStories.statusUnknown')
}

/** RN 原生「事件情报室」弹层：复用共享事件详情 Hook，展示核心进展、一手信源与报道时间线。 */
export function NewsStoryDetailModal({
  t,
  storyId,
  colorScheme = 'light',
  onClose,
  onOpenArticle,
}: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsStoriesStyles(tk), [tk])
  const sheetMaxStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull)
  const { data, isLoading, error, refresh } = useNewsStoryDetail(storyId)

  return (
    <AppModal visible={Boolean(storyId)} variant="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, sheetMaxStyle]}>
          <View style={styles.actionRow}>
            <Text style={styles.sectionTitle}>{t('aiNews.newsStories.detailTitle')}</Text>
            <Button variant="tertiary" size="mini" onPress={onClose}>
              <Text style={styles.actionText}>{t('common.close')}</Text>
            </Button>
          </View>
          {isLoading && !data ? (
            <EmptyState
              dense
              title={t('aiNews.newsStories.detailLoading')}
              colorScheme={colorScheme}
            />
          ) : error && !data ? (
            <ErrorState
              dense
              message={error}
              onRetry={refresh}
              retryLabel={t('common.retry')}
              colorScheme={colorScheme}
            />
          ) : data ? (
            <StoryDetailBody
              t={t}
              story={data}
              styles={styles}
              colorScheme={colorScheme}
              onOpenArticle={onOpenArticle}
              onClose={onClose}
            />
          ) : null}
        </View>
      </View>
    </AppModal>
  )
}

function StoryDetailBody({
  t,
  story,
  styles,
  colorScheme,
  onOpenArticle,
  onClose,
}: {
  t: TFunction
  story: NewsStoryDetail
  styles: ReturnType<typeof createNewsStoriesStyles>
  colorScheme: 'light' | 'dark'
  onOpenArticle?: (id: string) => void
  onClose: () => void
}) {
  const status = normalizeNewsStoryStatus(story.status)
  const narrative = story.digest || story.summary || story.excerpt || story.latest
  const reports = story.reports.slice(0, 12)
  const developments = story.developments ?? []
  const officialReports = story.officialReports ?? []
  return (
    <ScrollView contentContainerStyle={styles.sheetContent}>
      <Text style={styles.title}>{story.title}</Text>
      <View style={styles.chipRow}>
        <View
          style={[
            styles.statusBadge,
            status === 'active'
              ? styles.statusActive
              : status === 'watching'
                ? styles.statusWatching
                : null,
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
            {storyStatusText(status, t)}
          </Text>
        </View>
        <Text style={styles.metaLine}>
          {t('aiNews.newsStories.detailSourceCount', { count: story.sourceCount })}
        </Text>
        <Text style={styles.metaLine}>
          {t('aiNews.newsStories.detailReportCount', { count: story.reportCount })}
        </Text>
        {story.latestAt ? (
          <Text style={styles.metaLine}>
            {t('aiNews.newsStories.detailLatest', { time: formatTime(story.latestAt) })}
          </Text>
        ) : null}
      </View>
      {narrative ? <Text style={styles.digest}>{narrative}</Text> : null}

      {developments.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>{t('aiNews.newsStories.detailCoreDevelopments')}</Text>
          {developments.slice(0, 6).map((item) => (
            <View key={item.factId} style={styles.reportCard}>
              <Text style={styles.reportTitle}>{item.title}</Text>
              {item.representative?.summary ? (
                <Text style={styles.summary}>{item.representative.summary}</Text>
              ) : null}
              <Text style={styles.reportMeta}>
                {t('aiNews.newsStories.reportCount', { count: item.reportCount })}
                {item.representative?.sourceName ? ` · ${item.representative.sourceName}` : ''}
              </Text>
            </View>
          ))}
        </>
      ) : null}

      {officialReports.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>{t('aiNews.newsStories.detailOfficialSources')}</Text>
          {officialReports.slice(0, 5).map((item) => (
            <View key={item.id} style={styles.reportCard}>
              <Text style={styles.reportTitle}>{item.title}</Text>
              <Text style={styles.reportMeta}>
                {item.sourceName}
                {item.publishedAt ? ` · ${formatTime(item.publishedAt)}` : ''}
              </Text>
            </View>
          ))}
        </>
      ) : null}

      <Text style={styles.sectionTitle}>{t('aiNews.newsStories.detailTimeline')}</Text>
      {reports.length === 0 ? (
        <EmptyState
          dense
          title={t('aiNews.newsStories.detailTimelineEmpty')}
          colorScheme={colorScheme}
        />
      ) : (
        reports.map((item) => (
          <View key={item.id} style={styles.reportCard}>
            <Text style={styles.reportTitle}>{item.title}</Text>
            {item.summary ? (
              <Text style={styles.summary} numberOfLines={3}>
                {item.summary}
              </Text>
            ) : null}
            <Text style={styles.reportMeta}>
              {item.sourceName}
              {item.publishedAt ? ` · ${formatTime(item.publishedAt)}` : ''}
            </Text>
            {item.articleId && onOpenArticle ? (
              <View style={styles.actionRow}>
                <Button
                  variant="tertiary"
                  size="mini"
                  onPress={() => {
                    onClose()
                    onOpenArticle(item.articleId as string)
                  }}
                >
                  <Text style={styles.actionText}>
                    {t('aiNews.newsStories.detailReadOriginal')}
                  </Text>
                </Button>
              </View>
            ) : null}
          </View>
        ))
      )}
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
