// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, type ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { rnSpacingFor, FONT_WEIGHTS, rnSpacing, rnType } from '@ihui/design-tokens'
import { Button, buttonForeground, cardSurface, openExternal } from '@ihui/ui-native'
import type { TFunction } from '@ihui/types'
import type { NewsHotTopic } from '@ihui/shared/news'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState } from '../../components/ScreenStates'

export function NewsHotBoard({
  t,
  colorScheme = 'light',
  topics,
  onOpenArticle,
  header,
}: {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  topics: readonly NewsHotTopic[]
  onOpenArticle?: (id: string) => void
  header?: ReactNode
}) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  return (
    <ScrollView contentContainerStyle={styles.content}>
      {header}
      <Text style={styles.heading}>{t('newsDesk.hotBoard')}</Text>
      {topics.length === 0 ? (
        <EmptyState bare title={t('newsDesk.hotEmpty')} colorScheme={colorScheme} barePadding="xl" />
      ) : (
        topics.map((item) => (
          <View key={item.id} style={styles.card}>
            <View style={styles.titleRow}>
              <Text style={styles.rank}>{item.rank}</Text>
              <Text style={styles.title}>{item.title}</Text>
            </View>
            {item.summary || item.articleSummary ? (
              <Text style={styles.summary} numberOfLines={4}>
                {item.summary || item.articleSummary}
              </Text>
            ) : null}
            <View style={styles.metaRow}>
              <Text style={styles.meta}>{t('newsDesk.sources', { n: item.sourceCount })}</Text>
              <Text style={styles.meta}>
                {t('newsDesk.participants', { n: item.participantCount })}
              </Text>
              <Text style={styles.meta}>{t('newsDesk.signals', { n: item.signalCount })}</Text>
            </View>
            {item.sourceNames.length > 0 ? (
              <Text style={styles.sources} numberOfLines={2}>
                {item.sourceNames.join(' · ')}
              </Text>
            ) : null}
            <View style={styles.actions}>
              {item.articleId && onOpenArticle ? (
                <Button
                  variant="tertiary"
                  size="mini"
                  onPress={() => onOpenArticle(item.articleId as string)}
                >
                  <Text style={styles.actionText}>{t('newsDesk.readDetail')}</Text>
                </Button>
              ) : null}
              {item.originalUrl ? (
                <Button
                  variant="tertiary"
                  size="mini"
                  onPress={() => void openExternal(item.originalUrl as string)}
                >
                  <Text style={styles.actionText}>{t('newsDesk.readOriginal')}</Text>
                </Button>
              ) : null}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    content: {
      gap: rnSpacingFor.cardGap,
      paddingTop: rnSpacing.sm,
      paddingBottom: rnSpacing['3xl'],
    },
    heading: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    empty: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
    },
    rank: {
      minWidth: rnSpacing.xl,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brandAccent.deep,
    },
    title: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    summary: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    metaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
    },
    meta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    sources: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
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
