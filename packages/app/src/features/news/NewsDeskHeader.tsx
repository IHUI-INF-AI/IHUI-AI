// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-desk-header-20261219

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { cardSurface, OptionChip, Tappable, type OptionChipPalette } from '@ihui/ui-native'
import type { TFunction } from '@ihui/types'
import { NEWS_TOPICS, newsTopicLabel, type NewsIntelligencePayload } from '@ihui/shared/news'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

export type NewsDeskView =
  | 'feed'
  | 'hot'
  | 'stories'
  | 'topics'
  | 'sources'
  | 'resets'
  | 'agent'
  | 'leaderboard'
  | 'daily'
  | 'freeTokens'
  | 'favorites'
  | 'subscriptions'

interface NewsDeskHeaderProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  intel: NewsIntelligencePayload
  view: NewsDeskView
  onChangeView: (view: NewsDeskView) => void
  sort: 'latest' | 'score'
  onToggleSort: () => void
  topic: string | null
  onSelectTopic: (slug: string | null) => void
  /** 只看未读（与 Web 资讯流共用 useNewsFeed 的同一状态；不传时隐藏筛选项） */
  onlyUnread?: boolean
  onToggleOnlyUnread?: () => void
  unreadCount?: number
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

/** RN 资讯情报台头版:统计、视图切换、排序/主题筛选(与 Web /news 同口径;频道切换由 NewsChannelBar 承担) */
export function NewsDeskHeader({
  t,
  colorScheme = 'light',
  intel,
  view,
  onChangeView,
  sort,
  onToggleSort,
  topic,
  onSelectTopic,
  onlyUnread = false,
  onToggleOnlyUnread,
  unreadCount = 0,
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
  const views: NewsDeskView[] = [
    'feed',
    'hot',
    'stories',
    'topics',
    'sources',
    'resets',
    'agent',
    'leaderboard',
    'daily',
    'freeTokens',
    'favorites',
    'subscriptions',
  ]
  const viewLabel: Record<NewsDeskView, string> = {
    feed: t('newsDesk.viewFeed'),
    hot: t('newsDesk.viewHot'),
    stories: t('aiNews.newsDeskNav.stories'),
    topics: t('aiNews.newsDeskNav.topics'),
    sources: t('aiNews.newsDeskNav.sources'),
    resets: t('aiNews.newsDeskNav.reset'),
    agent: t('aiNews.newsDeskNav.agent'),
    leaderboard: t('aiNews.newsDeskNav.leaderboard'),
    daily: t('newsDesk.viewDaily'),
    freeTokens: t('aiNews.newsDeskNav.freeTokens'),
    favorites: t('newsDesk.viewFavorites'),
    subscriptions: t('aiNews.newsDeskNav.subscriptions'),
  }
  const tabPalette: OptionChipPalette = {
    activeBg: tk.surface.muted,
    activeBorder: 'transparent',
    activeText: tk.text.primary,
    activeWeight: FONT_WEIGHTS.semibold,
    inactiveBg: 'transparent',
    inactiveBorder: 'transparent',
    inactiveText: tk.text.secondary,
    inactiveWeight: FONT_WEIGHTS.regular,
  }
  const accentChipPalette: OptionChipPalette = {
    activeBg: tk.brandAccent.deep,
    activeBorder: 'transparent',
    activeText: tk.brandAccent.foreground,
    activeWeight: FONT_WEIGHTS.semibold,
    inactiveBg: tk.surface.muted,
    inactiveBorder: 'transparent',
    inactiveText: tk.text.secondary,
    inactiveWeight: FONT_WEIGHTS.regular,
  }
  const mutedChipPalette: OptionChipPalette = {
    activeBg: tk.surface.muted,
    activeBorder: 'transparent',
    activeText: tk.text.primary,
    activeWeight: FONT_WEIGHTS.semibold,
    inactiveBg: tk.surface.muted,
    inactiveBorder: 'transparent',
    inactiveText: tk.text.secondary,
    inactiveWeight: FONT_WEIGHTS.regular,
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
          <Tappable onPress={() => onChangeView('daily')} style={styles.dailyCard}>
            <Text style={styles.dailyTitle}>
              {t('newsDesk.viewDaily')} · {daily.period}
            </Text>
            <Text style={styles.dailySummary} numberOfLines={2}>
              {daily.summary || daily.title || t('newsDesk.reportEmpty')}
            </Text>
            <Text style={styles.dailyMore}>{t('newsDesk.readMoreDaily')}</Text>
          </Tappable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
      >
        {views.map((item) => {
          const active = view === item
          return (
            <OptionChip
              key={item}
              selected={active}
              role="tab"
              variant="soft"
              bordered={false}
              onPress={() => onChangeView(item)}
              label={viewLabel[item]}
              style={styles.viewTabChip}
              palette={tabPalette}
            />
          )
        })}
      </ScrollView>

      {view === 'feed' ? (
        <>
          <View style={styles.filters}>
            <OptionChip
              selected={false}
              role="button"
              variant="soft"
              bordered={false}
              onPress={onToggleSort}
              label={sort === 'score' ? t('newsDesk.sortScore') : t('newsDesk.sortLatest')}
              palette={mutedChipPalette}
            />
            {onToggleOnlyUnread ? (
              <OptionChip
                selected={onlyUnread}
                role="button"
                variant="soft"
                bordered={false}
                onPress={onToggleOnlyUnread}
                label={
                  unreadCount > 0
                    ? `${t('newsDesk.onlyUnread')} ${unreadCount}`
                    : t('newsDesk.onlyUnread')
                }
                palette={accentChipPalette}
              />
            ) : null}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.topicRow}
          >
            <OptionChip
              selected={!topic}
              role="radio"
              variant="soft"
              bordered={false}
              onPress={() => onSelectTopic(null)}
              label={t('newsDesk.allTopics')}
              palette={accentChipPalette}
            />
            {NEWS_TOPICS.map((item) => {
              const active = topic === item.slug
              return (
                <OptionChip
                  key={item.slug}
                  selected={active}
                  role="radio"
                  variant="soft"
                  bordered={false}
                  onPress={() => onSelectTopic(active ? null : item.slug)}
                  label={newsTopicLabel(item.slug)}
                  palette={accentChipPalette}
                />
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
      paddingVertical: rnSpacing['2xs'],
      // 整行容器透明无底色(与 Web NewsFeedToolbar 同一口径):只有选中项自身带状态底
    },
    viewTabChip: {
      alignSelf: 'stretch',
      justifyContent: 'center',
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.xs,
    },
    filters: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    topicRow: {
      flexDirection: 'row',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
