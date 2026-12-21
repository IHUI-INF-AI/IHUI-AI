// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: story-inline-coverage-rn-20261222

import { useMemo } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { useNewsStoryDetail } from '@ihui/shared/hooks/use-news-story-detail'
import type { TFunction } from '@ihui/types'
import { Tappable } from '@ihui/ui-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

interface Props {
  storyId: string
  excludeArticleId?: string
  colorScheme?: 'light' | 'dark'
  t: TFunction
  onPressArticle?: (articleId: string) => void
}

function tr(t: TFunction, key: string, vars: Record<string, string | number>, fallback: string) {
  const out = t(key, vars)
  return !out || out === key ? fallback : out
}

function formatCoverageTime(value?: string | null): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d)
  } catch {
    return ''
  }
}

/**
 * RN 资讯卡片内联展开「多条进展 + 其他信源报道」。
 * 与 Web `StoryInlineCoverage` 共用同一份 `useNewsStoryDetail` 取数与归一；
 * 报道行通过宿主注入的 `onPressArticle` 跳新闻详情，不离开共享列表。
 */
export function StoryInlineCoverage({
  storyId,
  excludeArticleId,
  colorScheme = 'light',
  t,
  onPressArticle,
}: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const { data, isLoading, error, refresh } = useNewsStoryDetail(storyId)

  if (isLoading) {
    return (
      <View style={styles.panel} accessibilityRole="progressbar">
        <ActivityIndicator size="small" color={tk.brandAccent.deep} />
        <Text style={styles.muted}>
          {tr(t, 'common.loading', {}, '加载中…')}
        </Text>
      </View>
    )
  }

  if (error || !data) {
    return (
      <View style={styles.panelError}>
        <Text style={styles.muted}>
          {error || tr(t, 'common.loadFailed', {}, '加载失败')}
        </Text>
        <Tappable onPress={refresh} accessibilityRole="button" style={styles.retry}>
          <Text style={styles.retryText}>{tr(t, 'common.retry', {}, '重试')}</Text>
        </Tappable>
      </View>
    )
  }

  const developments = data.developments ?? []
  const coverage = data.coverage
    .filter((row) => row.id !== excludeArticleId)
    .slice(0, 5)

  return (
    <View style={styles.panelBody}>
      {developments.length > 0 ? (
        <View>
          <Text style={styles.sectionTitle}>
            {tr(t, 'newsFeedUi.storyDevelopment', { count: developments.length }, `${developments.length} 条进展`)}
          </Text>
          {developments.slice(0, 4).map((row) => (
            <View key={row.factId} style={styles.row}>
              <View style={styles.dotPrimary} />
              <Text style={styles.rowText} numberOfLines={2}>
                {row.title}
              </Text>
              <Text style={styles.time}>{formatCoverageTime(row.firstReportAt)}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {coverage.length > 0 ? (
        <View>
          <Text style={styles.sectionTitle}>
            {tr(t, 'newsFeedUi.storyOtherCoverage', { count: coverage.length }, `另外 ${coverage.length} 家也报道了`)}
          </Text>
          {coverage.map((row) => (
            <Tappable
              key={row.id}
              onPress={onPressArticle ? () => onPressArticle(row.id) : undefined}
              accessibilityRole={onPressArticle ? 'button' : undefined}
              style={styles.row}
            >
              <View style={styles.dotMuted} />
              <Text style={styles.rowText} numberOfLines={2}>
                <Text style={styles.sourceName}>{row.sourceName || '—'}</Text>
                {' · '}
                {row.title}
              </Text>
              <Text style={styles.time}>{formatCoverageTime(row.publishedAt)}</Text>
            </Tappable>
          ))}
        </View>
      ) : null}

      {developments.length === 0 && coverage.length === 0 ? (
        <Text style={styles.muted}>
          {tr(t, 'newsFeedUi.storyChronicle', {}, '事件脉络')}
        </Text>
      ) : null}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    panel: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.muted,
    },
    panelError: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.muted,
    },
    panelBody: {
      gap: rnSpacing.sm,
      marginTop: rnSpacing.sm,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.muted,
    },
    sectionTitle: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
      marginBottom: rnSpacing.xs,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    dotPrimary: {
      width: rnSpacing.xs,
      height: rnSpacing.xs,
      marginTop: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.brandAccent.deep,
    },
    dotMuted: {
      width: rnSpacing.xs,
      height: rnSpacing.xs,
      marginTop: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.text.tertiary,
    },
    rowText: {
      flex: 1,
      minWidth: 0,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    sourceName: {
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    time: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.tertiary,
      fontVariant: ['tabular-nums'],
    },
    muted: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    retry: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.card,
    },
    retryText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brandAccent.deep,
    },
  })
}