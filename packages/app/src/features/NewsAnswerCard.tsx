// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Button, Tappable, buttonForeground, cardSurface } from '@ihui/ui-native'
import { useNewsAsk } from '@ihui/shared/hooks/use-news-ask'
import { getTokens, type AppThemeTokens } from '../theme/tokens'

interface Props {
  /** 已生效搜索词(与 Web 共用同一份 useNewsAsk) */
  query: string
  colorScheme?: 'light' | 'dark'
  onOpenArticle?: (id: string) => void
}

/**
 * RN 版「情报直答」卡片(2026-12-20):
 * 搜索态出现在资讯流头部;取数/综述/引用全部来自共享 useNewsAsk → GET /news/ask,
 * 与 Web NewsAnswerCard 同一真相源,端内只负责原生呈现。
 */
export function NewsAnswerCard({ query, colorScheme = 'light', onOpenArticle }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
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
          ) : (
            <Text style={styles.emptyHint}>
              换个更短的公司名、模型名或事件关键词试试，例如「OpenAI」「Gemini」「智能体」。
            </Text>
          )}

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

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    card: {
      ...cardSurface(tk),
      borderRadius: rnRadiusFor.card,
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    headRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    badge: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    hint: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    loading: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.medium,
    },
    errorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    errorText: {
      flexShrink: 1,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    headline: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    topicRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    topicChip: {
      borderRadius: rnRadiusFor.chip,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      backgroundColor: tk.surface.muted,
      overflow: 'hidden',
    },
    answer: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    bullets: {
      gap: rnSpacing.xs,
    },
    bullet: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
      borderRadius: rnRadiusFor.chip,
      padding: rnSpacing.sm,
      backgroundColor: tk.surface.muted,
    },
    bulletIndex: {
      minWidth: rnSpacing.lg,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
    bulletBody: {
      flex: 1,
      gap: rnSpacing['2xs'],
    },
    bulletTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    bulletSummary: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    bulletMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    emptyHint: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.medium,
      borderRadius: rnRadiusFor.chip,
      padding: rnSpacing.sm,
      backgroundColor: tk.surface.muted,
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    footnote: {
      flexShrink: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    actionText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: buttonForeground(tk, 'tertiary'),
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
