// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-topic-chronicle-modal-rn-20261221

import { useMemo } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { AppModal, Button, DIALOG_HEIGHT_RATIOS, useDialogMaxHeightStyle } from '@ihui/ui-native'
import { useNewsTopicChronicle } from '@ihui/shared/hooks/use-news-topic-chronicle'
import type { NewsTopicChronicleDays } from '@ihui/shared/news'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { createNewsTopicsStyles } from './news-topics-styles'
import { EmptyState, ErrorState } from '../../components/ScreenStates'

interface Props {
  t: TFunction
  topic: { slug: string; label: string } | null
  days: NewsTopicChronicleDays
  colorScheme?: 'light' | 'dark'
  onClose: () => void
  onOpenArticle?: (id: string) => void
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date)
  } catch {
    return value
  }
}

/** RN 原生「主题大事记」弹层：复用共享主题大事记 Hook，展示关键事件、热度与来源规模。 */
export function NewsTopicChronicleModal({
  t,
  topic,
  days,
  colorScheme = 'light',
  onClose,
  onOpenArticle,
}: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsTopicsStyles(tk), [tk])
  const sheetMaxStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull)
  const { data, isLoading, error, refresh } = useNewsTopicChronicle(topic?.slug, days, topic?.label)

  return (
    <AppModal visible={Boolean(topic)} variant="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, sheetMaxStyle]}>
          <View style={styles.actionRow}>
            <Text style={styles.sectionTitle}>
              {t('aiNews.newsTopics.rnChronicleTitle', {
                label: topic?.label || t('aiNews.newsTopics.rnChronicle'),
                days,
              })}
            </Text>
            <Button variant="tertiary" size="mini" onPress={onClose}>
              <Text style={styles.actionText}>{t('aiNews.newsTopics.rnClose')}</Text>
            </Button>
          </View>
          {isLoading && data.events.length === 0 ? (
            <EmptyState
              dense
              title={t('aiNews.newsTopics.rnChronicleLoading')}
              colorScheme={colorScheme}
            />
          ) : error && data.events.length === 0 ? (
            <ErrorState
              dense
              message={error}
              onRetry={refresh}
              retryLabel={t('common.retry')}
              colorScheme={colorScheme}
            />
          ) : (
            <ScrollView contentContainerStyle={styles.sheetContent}>
              <Text style={styles.metaLine}>
                {t('aiNews.newsTopics.rnChronicleStats', {
                  days,
                  articles: data.stats.totalArticles,
                  events: data.stats.totalEvents,
                  major: data.stats.majorEvents,
                  active: data.stats.activeDays,
                })}
              </Text>
              {data.events.length === 0 ? (
                <EmptyState
                  dense
                  title={t('aiNews.newsTopics.rnChronicleEmpty')}
                  colorScheme={colorScheme}
                />
              ) : (
                data.events.map((event) => (
                  <View key={event.key} style={styles.eventCard}>
                    <View style={styles.chipRow}>
                      {event.important ? (
                        <View style={styles.latestBox}>
                          <Text style={styles.latestMeta}>{t('aiNews.newsTopics.rnMajor')}</Text>
                        </View>
                      ) : null}
                      <Text style={styles.latestMeta}>{formatDate(event.publishedAt)}</Text>
                    </View>
                    <Text style={styles.eventTitle}>{event.title}</Text>
                    {event.summary ? (
                      <Text style={styles.latestTitle} numberOfLines={4}>
                        {event.summary}
                      </Text>
                    ) : null}
                    <Text style={styles.eventMeta}>
                      {event.sourceName}
                      {event.sourceCount > 1
                        ? t('aiNews.newsTopics.rnSourceMore', { count: event.sourceCount })
                        : ''}
                      {event.articleCount > 1
                        ? t('aiNews.newsTopics.rnReportsMore', { count: event.articleCount })
                        : ''}
                    </Text>
                    {event.articleId && onOpenArticle ? (
                      <View style={styles.actionRow}>
                        <Button
                          variant="tertiary"
                          size="mini"
                          onPress={() => {
                            onClose()
                            onOpenArticle(event.articleId)
                          }}
                        >
                          <Text style={styles.actionText}>
                            {t('aiNews.newsTopics.rnReadDetail')}
                          </Text>
                        </Button>
                      </View>
                    ) : null}
                  </View>
                ))
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </AppModal>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
