// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { Text, View } from 'react-native'
import { Button, Tappable } from '@ihui/ui-native'
import { useNewsAsk } from '@ihui/shared/hooks/use-news-ask'
import { getTokens } from '../theme/tokens'
import { createNewsAnswerCardStyles } from './news/news-answer-card-styles'

interface Props {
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
export function NewsAnswerCard({ query, colorScheme = 'light', onOpenArticle, onAsk }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsAnswerCardStyles(tk), [tk])
  const { data, isLoading, error, retry } = useNewsAsk(query)

  return (
    <View style={styles.card} accessibilityLabel="情报直答">
      <View style={styles.headRow}>
        <Text style={styles.badge}>情报直答</Text>
        <Text style={styles.hint}>站内资讯自动汇总 · 附原文</Text>
      </View>

      {isLoading ? (
        <Text style={styles.loading}>正在检索站内资讯…</Text>
      ) : error ? (
        <View style={styles.errorRow}>
          <Text style={styles.errorText}>情报直答暂时不可用，下方普通结果仍可查看。</Text>
          <Button variant="tertiary" size="mini" onPress={retry}>
            <Text style={styles.actionText}>重试</Text>
          </Button>
        </View>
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
                <Text style={styles.topicChip}>覆盖 {data.stats.sourceCount} 个信源</Text>
                {data.stats.topicCount > 0 ? (
                  <Text style={styles.topicChip}>{data.stats.topicCount} 个主题</Text>
                ) : null}
                {data.stats.avgScore !== null ? (
                  <Text style={styles.topicChip}>平均 AI 评分 {data.stats.avgScore}</Text>
                ) : null}
              </View>
              <View style={styles.bullets}>
                {data.bullets.map((bullet, index) => (
                  <Tappable
                    key={bullet.id}
                    accessibilityRole="button"
                    accessibilityLabel={`查看来源：${bullet.title}`}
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
                          bullet.aiScore !== null ? `AI 评分 ${bullet.aiScore}` : null,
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
              换个更短的公司名、模型名或事件关键词试试，例如「OpenAI」「Gemini」「智能体」。
            </Text>
          )}

          {data.followUps.length > 0 ? (
            <View style={styles.topicRow}>
              <Text style={styles.hint}>继续追问</Text>
              {data.followUps.map((followUp) => (
                <Tappable
                  key={followUp.query}
                  disabled={!onAsk}
                  accessibilityRole="button"
                  accessibilityLabel={`继续追问：${followUp.label}`}
                  onPress={() => onAsk?.(followUp.query)}
                  style={styles.followUpChip}
                >
                  <Text style={styles.followUpText}>{followUp.label}</Text>
                </Tappable>
              ))}
            </View>
          ) : null}

          <View style={styles.footerRow}>
            <Text style={styles.footnote}>仅引用站内已发布标题与摘要，请点来源核对原文</Text>
            <Button variant="tertiary" size="mini" onPress={retry}>
              <Text style={styles.actionText}>刷新直答</Text>
            </Button>
          </View>
        </>
      ) : null}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
