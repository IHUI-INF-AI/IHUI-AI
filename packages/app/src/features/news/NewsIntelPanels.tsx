// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { rnSpacingFor, FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { badgeBox, badgeTextStyle, cardSurface, openExternal, Tappable } from '@ihui/ui-native'
import type { NewsArticleItem, NewsStoryContextView, TFunction } from '@ihui/types'
import { newsTopicLabel } from '@ihui/shared/news'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

function usePanelStyles(colorScheme: 'light' | 'dark' = 'light') {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  return { tk, styles }
}

/** 资讯详情 · AI 评分 / 推荐理由 / 原文入口(RN 与 Web 消费同一份情报字段) */
export function NewsArticleInsightPanel({
  article,
  t,
  colorScheme = 'light',
}: {
  article: NewsArticleItem
  t: TFunction
  colorScheme?: 'light' | 'dark'
}) {
  const { styles } = usePanelStyles(colorScheme)
  const hasIntel =
    typeof article.aiScore === 'number' ||
    Boolean(article.recommendReason) ||
    Boolean(article.sourceUrl) ||
    article.isSelected === true
  if (!hasIntel) return null

  return (
    <View style={styles.panel}>
      <View style={styles.badgeRow}>
        {article.isSelected ? (
          <View style={styles.selectedBadge}>
            <Text style={styles.selectedBadgeText}>{t('newsDesk.selected')}</Text>
          </View>
        ) : null}
        {typeof article.aiScore === 'number' ? (
          <View style={styles.scoreBadge}>
            <Text style={styles.scoreBadgeText}>
              {t('newsDesk.aiScore')} {article.aiScore}
            </Text>
          </View>
        ) : null}
        {article.sourceUrl ? (
          <Tappable
            onPress={() => {
              if (article.sourceUrl) void openExternal(article.sourceUrl)
            }}
            style={styles.originLink}
          >
            <Text style={styles.originLinkText}>{t('newsDesk.readOriginal')}</Text>
          </Tappable>
        ) : null}
      </View>
      {article.recommendReason ? (
        <View style={styles.reasonBox}>
          <Text style={styles.reasonLabel}>{t('newsDesk.recommendReason')}</Text>
          <Text style={styles.reasonText}>{article.recommendReason}</Text>
        </View>
      ) : null}
      {article.originalTitle && article.originalTitle !== article.title ? (
        <Text style={styles.originalTitle}>{article.originalTitle}</Text>
      ) : null}
      {article.topicTags && article.topicTags.length > 0 ? (
        <Text style={styles.topicText}>{article.topicTags.map((slug) => `#${newsTopicLabel(slug)}`).join('  ')}</Text>
      ) : null}
    </View>
  )
}

/** 资讯详情 · 事件脉络(多源报道聚合) */
export function NewsStoryTracePanel({
  story,
  t,
  onOpenArticle,
  colorScheme = 'light',
}: {
  story: NewsStoryContextView
  t: TFunction
  onOpenArticle?: (id: string) => void
  colorScheme?: 'light' | 'dark'
}) {
  const { styles } = usePanelStyles(colorScheme)
  if (!story.hot && story.coverage.length === 0) return null

  return (
    <View style={styles.traceCard}>
      <View style={styles.traceHeader}>
        <Text style={styles.traceTitle}>{t('newsDesk.hotBoard')}</Text>
        {story.hot ? (
          <Text style={styles.traceMeta}>
            {t('newsDesk.sources', { n: story.hot.sourceCount })} ·{' '}
            {t('newsDesk.participants', { n: story.hot.participantCount })}
          </Text>
        ) : null}
      </View>
      {story.coverage.map((item) => (
        <View key={item.id} style={styles.coverageItem}>
          <Tappable
            disabled={!onOpenArticle}
            onPress={() => onOpenArticle?.(item.id)}
            style={styles.coverageMain}
          >
            <Text style={styles.coverageTitle} numberOfLines={2}>
              {item.title}
            </Text>
            <Text style={styles.coverageMeta} numberOfLines={1}>
              {[item.sourceName, typeof item.aiScore === 'number' ? `AI ${item.aiScore}` : null]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </Tappable>
          {item.sourceUrl ? (
            <Tappable
              onPress={() => {
                if (item.sourceUrl) void openExternal(item.sourceUrl)
              }}
              style={styles.coverageLink}
            >
              <Text style={styles.originLinkText}>{t('newsDesk.readOriginal')}</Text>
            </Tappable>
          ) : null}
        </View>
      ))}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    panel: {
      ...cardSurface(tk),
      marginTop: rnSpacingFor.cardGap,
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    badgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    selectedBadge: {
      ...badgeBox,
      backgroundColor: tk.brandAccent.deep,
    },
    selectedBadgeText: {
      ...badgeTextStyle,
      color: tk.brandAccent.foreground,
    },
    scoreBadge: {
      ...badgeBox,
      backgroundColor: tk.surface.muted,
    },
    scoreBadgeText: {
      ...badgeTextStyle,
      color: tk.brandAccent.deep,
    },
    originLink: {
      marginLeft: 'auto',
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
    },
    originLinkText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brandAccent.deep,
    },
    reasonBox: {
      gap: rnSpacing.xs,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
    },
    reasonLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brandAccent.deep,
    },
    reasonText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    originalTitle: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    topicText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    traceCard: {
      ...cardSurface(tk),
      marginTop: rnSpacingFor.cardGap,
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    traceHeader: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.xs,
    },
    traceTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    traceMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    coverageItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
    },
    coverageMain: {
      flex: 1,
      gap: rnSpacing.xs,
    },
    coverageTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    coverageMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    coverageLink: {
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
