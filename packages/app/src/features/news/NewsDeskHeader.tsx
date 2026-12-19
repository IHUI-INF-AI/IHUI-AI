// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { cardSurface } from '@ihui/ui-native'
import type { TFunction } from '@ihui/types'
import { NEWS_TOPICS, newsTopicLabel, type NewsIntelligencePayload } from '@ihui/shared/news'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

export type NewsDeskView = 'feed' | 'hot' | 'daily' | 'favorites'

export interface NewsDeskHeaderProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  intel: NewsIntelligencePayload
  view: NewsDeskView
  onChangeView: (view: NewsDeskView) => void
  onlySelected: boolean
  onToggleSelected: () => void
  sort: 'latest' | 'score'
  onToggleSort: () => void
  topic: string | null
  onSelectTopic: (slug: string | null) => void
}

function formatUpdatedAt(value: string): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  try {
    return new Intl.DateTimeFormat('zh-CN', {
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

/** RN 资讯情报台头版:统计、视图切换、精选/排序/主题筛选(与 Web /news 同口径) */
export function NewsDeskHeader({
  t,
  colorScheme = 'light',
  intel,
  view,
  onChangeView,
  onlySelected,
  onToggleSelected,
  sort,
  onToggleSort,
  topic,
  onSelectTopic,
}: NewsDeskHeaderProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const stats = intel.stats
  const updated = formatUpdatedAt(intel.updatedAt)
  const daily = intel.reports.daily
  const statItems: { key: string; label: string; value: string }[] = [
    { key: 'articles', label: t('newsDesk.statsArticles'), value: String(stats.totalArticles) },
    { key: 'sources', label: t('newsDesk.statsSources'), value: String(stats.totalSources) },
    { key: 'selected', label: t('newsDesk.statsSelected'), value: String(stats.selectedCount) },
    { key: 'hot', label: t('newsDesk.statsHot'), value: String(stats.hotTopics) },
    {
      key: 'score',
      label: t('newsDesk.statsMaxScore'),
      value: stats.maxAiScore === null ? '—' : String(stats.maxAiScore),
    },
  ]
  const views: NewsDeskView[] = ['feed', 'hot', 'daily', 'favorites']
  const viewLabel: Record<NewsDeskView, string> = {
    feed: t('newsDesk.viewFeed'),
    hot: t('newsDesk.viewHot'),
    daily: t('newsDesk.viewDaily'),
    favorites: t('newsDesk.viewFavorites'),
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <Text style={styles.heroTitle}>{t('newsDesk.heading')}</Text>
          {updated ? (
            <Text style={styles.heroUpdated}>{t('newsDesk.updatedAt', { time: updated })}</Text>
          ) : null}
        </View>
        <View style={styles.statsRow}>
          {statItems.map((item) => (
            <View key={item.key} style={styles.statCard}>
              <Text style={styles.statValue}>{item.value}</Text>
              <Text style={styles.statLabel}>{item.label}</Text>
            </View>
          ))}
        </View>
        {daily ? (
          <Pressable onPress={() => onChangeView('daily')} style={styles.dailyCard}>
            <Text style={styles.dailyTitle}>
              {t('newsDesk.viewDaily')} · {daily.period}
            </Text>
            <Text style={styles.dailySummary} numberOfLines={2}>
              {daily.summary || daily.title || t('newsDesk.reportEmpty')}
            </Text>
            <Text style={styles.dailyMore}>{t('newsDesk.readMoreDaily')}</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.tabs}>
        {views.map((item) => {
          const active = view === item
          return (
            <Pressable
              key={item}
              onPress={() => onChangeView(item)}
              style={[styles.tab, active ? styles.tabActive : null]}
            >
              <Text style={[styles.tabText, active ? styles.tabTextActive : null]}>
                {viewLabel[item]}
              </Text>
            </Pressable>
          )
        })}
      </View>

      {view === 'feed' ? (
        <>
          <View style={styles.filters}>
            <Pressable
              onPress={onToggleSelected}
              style={[styles.filterChip, onlySelected ? styles.filterChipActive : null]}
            >
              <Text
                style={[styles.filterText, onlySelected ? styles.filterTextActive : null]}
              >
                {t('newsDesk.onlySelected')}
              </Text>
            </Pressable>
            <Pressable onPress={onToggleSort} style={styles.filterChip}>
              <Text style={styles.filterText}>
                {sort === 'score' ? t('newsDesk.sortScore') : t('newsDesk.sortLatest')}
              </Text>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.topicRow}
          >
            <Pressable
              onPress={() => onSelectTopic(null)}
              style={[styles.topicChip, !topic ? styles.topicChipActive : null]}
            >
              <Text style={[styles.topicText, !topic ? styles.topicTextActive : null]}>
                {t('newsDesk.allTopics')}
              </Text>
            </Pressable>
            {NEWS_TOPICS.map((item) => {
              const active = topic === item.slug
              return (
                <Pressable
                  key={item.slug}
                  onPress={() => onSelectTopic(active ? null : item.slug)}
                  style={[styles.topicChip, active ? styles.topicChipActive : null]}
                >
                  <Text style={[styles.topicText, active ? styles.topicTextActive : null]}>
                    {newsTopicLabel(item.slug)}
                  </Text>
                </Pressable>
              )
            })}
          </ScrollView>
        </>
      ) : null}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    wrap: {
      gap: rnSpacing.sm,
      paddingBottom: rnSpacing.md,
    },
    hero: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    heroTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    heroTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    heroUpdated: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    statsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    statCard: {
      flexGrow: 1,
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
    },
    statValue: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    statLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    dailyCard: {
      gap: rnSpacing.xs,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
    },
    dailyTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brandAccent.deep,
    },
    dailySummary: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    dailyMore: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brandAccent.deep,
    },
    tabs: {
      flexDirection: 'row',
      gap: rnSpacing.xs,
      // 整行容器透明无底色(与 Web NewsFeedToolbar 同一口径):只有选中项自身带状态底
    },
    tab: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
    },
    tabActive: {
      backgroundColor: tk.surface.muted,
    },
    tabText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    tabTextActive: {
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    filters: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    filterChip: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
    },
    filterChipActive: {
      backgroundColor: tk.brandAccent.deep,
    },
    filterText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    filterTextActive: {
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brandAccent.foreground,
    },
    topicRow: {
      flexDirection: 'row',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
    },
    topicChip: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
    },
    topicChipActive: {
      backgroundColor: tk.brandAccent.deep,
    },
    topicText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    topicTextActive: {
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brandAccent.foreground,
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
