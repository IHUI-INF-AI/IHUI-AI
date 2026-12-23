// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { Text, View } from 'react-native'
import { Button, OptionChip, Tappable } from '@ihui/ui-native'
import { useNewsAsk } from '@ihui/shared/hooks/use-news-ask'
import type { TFunction } from '../types'
import { ErrorState } from '../components/ScreenStates'
import { getTokens } from '../theme/tokens'
import { createNewsAnswerCardStyles } from './news/news-answer-card-styles'

interface Props {
  t: TFunction
  /** 已生效搜索词(与 Web 共用同一份 useNewsAsk) */
  query: string
  colorScheme?: 'light' | 'dark'
  onOpenArticle?: (id: string) => void
  /** 点击延伸追问：以该问句重新检索（与 Web NewsAnswerCard 同语义） */
  onAsk?: (query: string) => void
}

/**
 * RN 版「情报直答」卡片(2026-12-20，2.0 增补覆盖统计与延伸追问):
 * 搜索态出现在资讯流头部;取数/综述/引用/追问全部来自共享 useNewsAsk → GET /news/ask,
 * 与 Web NewsAnswerCard 同一真相源,端内只负责原生呈现。
 */
export function NewsAnswerCard({ t, query, colorScheme = 'light', onOpenArticle, onAsk }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsAnswerCardStyles(tk), [tk])
  const { data, isLoading, error, retry } = useNewsAsk(query)

  return (
    <View style={styles.card} accessibilityLabel={t('newsDesk.answerTitle')}>
      <View style={styles.headRow}>
        <Text style={styles.badge}>{t('newsDesk.answerTitle')}</Text>
        <Text style={styles.hint}>{t('newsDesk.answerHint')}</Text>
      </View>

      {isLoading ? (
        <Text style={styles.loading}>{t('newsDesk.answerLoading')}</Text>
      ) : error ? (
        <ErrorState
          dense
          message={t('newsDesk.answerError')}
          onRetry={retry}
          colorScheme={colorScheme}
        />
      ) : data ? (
        <>
          <Text style={styles.headline}>{data.headline}</Text>
          {data.matchedTopics.length > 0 ? (
            <View style={styles.topicRow}>
              {data.matchedTopics.map((topic) => (
                <Text key={topic.slug} style={styles.topicChip}>
                  #{topic.label}
                </Text>
              ))}
            </View>
          ) : null}
          <Text style={styles.answer}>{data.answer}</Text>

          {data.bullets.length > 0 ? (
            <>
              <View style={styles.topicRow}>
                <Text style={styles.topicChip}>{t('newsDesk.answerSources', { count: data.stats.sourceCount })}</Text>
                {data.stats.topicCount > 0 ? (
                  <Text style={styles.topicChip}>{t('newsDesk.answerTopics', { count: data.stats.topicCount })}</Text>
                ) : null}
                {data.stats.avgScore !== null ? (
                  <Text style={styles.topicChip}>{t('newsDesk.answerAvgScore', { score: data.stats.avgScore })}</Text>
                ) : null}
              </View>
              <View style={styles.bullets}>
                {data.bullets.map((bullet, index) => (
                  <Tappable
                    key={bullet.id}
                    accessibilityRole="button"
                    accessibilityLabel={t('newsDesk.answerViewSource', { title: bullet.title })}
                    onPress={() => onOpenArticle?.(bullet.id)}
                    style={styles.bullet}
                  >
                    <Text style={styles.bulletIndex}>{index + 1}</Text>
                    <View style={styles.bulletBody}>
                      <Text style={styles.bulletTitle} numberOfLines={2}>
                        {bullet.title}
                      </Text>
                      {bullet.summary ? (
                        <Text style={styles.bulletSummary} numberOfLines={2}>
                          {bullet.summary}
                        </Text>
                      ) : null}
                      <Text style={styles.bulletMeta} numberOfLines={1}>
                        {[
                          bullet.sourceName,
                          bullet.aiScore !== null ? t('newsDesk.answerAiScore', { score: bullet.aiScore }) : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                  </Tappable>
                ))}
              </View>
            </>
          ) : (
            <Text style={styles.emptyHint}>
              {t('newsDesk.answerEmptyHint')}
            </Text>
          )}

          {data.followUps.length > 0 ? (
            <View style={styles.topicRow}>
              <Text style={styles.hint}>{t('newsDesk.answerFollowUp')}</Text>
              {data.followUps.map((followUp) => (
                <OptionChip
                  key={followUp.query}
                  disabled={!onAsk}
                  role="button"
                  selected={false}
                  variant="soft"
                  bordered={false}
                  inactiveSurface="muted"
                  accessibilityLabel={t('newsDesk.answerFollowUpAria', { label: followUp.label })}
                  onPress={() => onAsk?.(followUp.query)}
                  label={followUp.label}
                  textStyle={styles.followUpText}
                />
              ))}
            </View>
          ) : null}

          <View style={styles.footerRow}>
            <Text style={styles.footnote}>{t('newsDesk.answerFootnote')}</Text>
            <Button variant="tertiary" size="mini" onPress={retry}>
              <Text style={styles.actionText}>{t('newsDesk.answerRefresh')}</Text>
            </Button>
          </View>
        </>
      ) : null}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
