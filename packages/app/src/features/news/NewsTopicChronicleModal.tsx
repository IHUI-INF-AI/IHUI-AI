// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-topic-chronicle-modal-rn-20261221

import { useMemo } from 'react'
import { Modal, ScrollView, Text, View } from 'react-native'
import { Button } from '@ihui/ui-native'
import { useNewsTopicChronicle } from '@ihui/shared/hooks/use-news-topic-chronicle'
import type { NewsTopicChronicleDays } from '@ihui/shared/news'
import { getTokens } from '../../theme/tokens'
import { createNewsTopicsStyles } from './news-topics-styles'

interface Props {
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
  topic,
  days,
  colorScheme = 'light',
  onClose,
  onOpenArticle,
}: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsTopicsStyles(tk), [tk])
  const { data, isLoading, error, refresh } = useNewsTopicChronicle(topic?.slug, days, topic?.label)

  return (
    <Modal visible={Boolean(topic)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.actionRow}>
            <Text style={styles.sectionTitle}>{topic?.label || '主题大事记'} · 近 {days} 天</Text>
            <Button variant="tertiary" size="mini" onPress={onClose}>
              <Text style={styles.actionText}>关闭</Text>
            </Button>
          </View>
          {isLoading && data.events.length === 0 ? (
            <Text style={styles.stateText}>正在加载主题大事记…</Text>
          ) : error && data.events.length === 0 ? (
            <View style={styles.stateCard}>
              <Text style={styles.stateText}>{error}</Text>
              <View style={styles.actionRow}>
                <Button variant="tertiary" size="mini" onPress={refresh}>
                  <Text style={styles.actionText}>重试</Text>
                </Button>
              </View>
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.sheetContent}>
              <Text style={styles.metaLine}>
                近 {days} 天共 {data.stats.totalArticles} 篇资讯 · {data.stats.totalEvents} 件大事 ·{' '}
                {data.stats.majorEvents} 件要闻 · 活跃 {data.stats.activeDays} 天
              </Text>
              {data.events.length === 0 ? (
                <Text style={styles.stateText}>这段时间暂无该主题的大事记。</Text>
              ) : (
                data.events.map((event) => (
                  <View key={event.key} style={styles.eventCard}>
                    <View style={styles.chipRow}>
                      {event.important ? (
                        <View style={styles.latestBox}>
                          <Text style={styles.latestMeta}>要闻</Text>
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
                      {event.sourceCount > 1 ? ` 等 ${event.sourceCount} 家` : ''}
                      {event.articleCount > 1 ? ` · ${event.articleCount} 篇报道` : ''}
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
                          <Text style={styles.actionText}>阅读详情</Text>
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
    </Modal>
  )
}