// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-story-detail-modal-rn-20261221

import { useMemo } from 'react'
import { Modal, ScrollView, Text, View } from 'react-native'
import { Button } from '@ihui/ui-native'
import { useNewsStoryDetail } from '@ihui/shared/hooks/use-news-story-detail'
import {
  NEWS_STORY_STATUS_LABELS,
  normalizeNewsStoryStatus,
  type NewsStoryDetail,
} from '@ihui/shared/news'
import { getTokens } from '../../theme/tokens'
import { createNewsStoriesStyles } from './news-stories-styles'

interface Props {
  storyId: string | null
  colorScheme?: 'light' | 'dark'
  onClose: () => void
  onOpenArticle?: (id: string) => void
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

/** RN 原生「事件情报室」弹层：复用共享事件详情 Hook，展示核心进展、一手信源与报道时间线。 */
export function NewsStoryDetailModal({ storyId, colorScheme = 'light', onClose, onOpenArticle }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsStoriesStyles(tk), [tk])
  const { data, isLoading, error, refresh } = useNewsStoryDetail(storyId)

  return (
    <Modal visible={Boolean(storyId)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.actionRow}>
            <Text style={styles.sectionTitle}>事件情报室</Text>
            <Button variant="tertiary" size="mini" onPress={onClose}>
              <Text style={styles.actionText}>关闭</Text>
            </Button>
          </View>
          {isLoading && !data ? (
            <Text style={styles.stateText}>正在加载事件详情…</Text>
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
            <StoryDetailBody
              story={data}
              styles={styles}
              onOpenArticle={onOpenArticle}
              onClose={onClose}
            />
          ) : null}
        </View>
      </View>
    </Modal>
  )
}

function StoryDetailBody({
  story,
  styles,
  onOpenArticle,
  onClose,
}: {
  story: NewsStoryDetail
  styles: ReturnType<typeof createNewsStoriesStyles>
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
        <Text style={styles.metaLine}>来源 {story.sourceCount}</Text>
        <Text style={styles.metaLine}>报道 {story.reportCount}</Text>
        {story.latestAt ? <Text style={styles.metaLine}>最新 {formatTime(story.latestAt)}</Text> : null}
      </View>
      {narrative ? <Text style={styles.digest}>{narrative}</Text> : null}

      {developments.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>核心进展</Text>
          {developments.slice(0, 6).map((item) => (
            <View key={item.factId} style={styles.reportCard}>
              <Text style={styles.reportTitle}>{item.title}</Text>
              {item.representative?.summary ? (
                <Text style={styles.summary}>{item.representative.summary}</Text>
              ) : null}
              <Text style={styles.reportMeta}>
                {item.reportCount} 篇报道
                {item.representative?.sourceName ? ` · ${item.representative.sourceName}` : ''}
              </Text>
            </View>
          ))}
        </>
      ) : null}

      {officialReports.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>一手信源</Text>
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

      <Text style={styles.sectionTitle}>事件时间线</Text>
      {reports.length === 0 ? (
        <Text style={styles.stateText}>暂无报道时间线</Text>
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
                  <Text style={styles.actionText}>阅读原文</Text>
                </Button>
              </View>
            ) : null}
          </View>
        ))
      )}
    </ScrollView>
  )
}