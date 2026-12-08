// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, type ReactNode } from 'react'
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { TextField } from '../../components/TextField'
import { AiWorldBrandImage } from './AiWorldBrandImage'
import { GlassPage } from '../../components/GlassPage'

/** AI 世界 Tab key(工具/应用/资讯/论文/项目/榜单/全球模型榜) */
export type AiWorldTab =
  'tools' | 'apps' | 'news' | 'papers' | 'projects' | 'rankings' | 'benchmark'

/** AI 世界条目(卡片流)— 由 wrapper 从 /api/ai-world DTO 映射 */
export interface AiWorldEntry {
  id: string
  kind: 'news' | 'paper' | 'project' | 'tool' | 'app'
  title: string
  summary: string | null
  coverImage: string | null
  source: string
  viewCount: number
  /** 应用/工具地域;论文/项目/资讯恒为 null */
  region?: 'cn' | 'global' | null
  /** 工具 GitHub Stars;其他类型为 null */
  stars?: number | null
}

/** 榜单条目 — 由 wrapper 从 /api/ai-world/rankings DTO 映射(votes 提前自 scores.votes) */
export interface AiWorldRankingItem {
  id: string
  rank: number
  modelName: string
  provider: string | null
  score: string | null
  votes: number | null
}

/** 条目分类 chip(feed.categories) */
export interface AiWorldCategoryOption {
  id: string
  name: string
  slug: string
}

/** 通用横向 chip(榜单 leaderboard / 分类) */
export interface AiWorldChipOption {
  key: string
  label: string
}

/** AiWorldScreen props(wrapper 注入数据+回调) */
export interface AiWorldScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  /** 首屏加载中(loading && !feed) */
  loading: boolean
  /** 条目 pane 下拉刷新中 */
  refreshing: boolean
  /** 搜索/分类过滤请求进行中 */
  filterLoading: boolean
  /** 主 feed 加载错误(非空显示整屏错误+重试) */
  error: string
  tab: AiWorldTab
  onSwitchTab: (tab: AiWorldTab) => void
  onBack: () => void
  /** 收藏/浏览历史入口(占位,接入路由后由 wrapper 注入) */
  onPressFavorites?: () => void
  onPressHistory?: () => void
  /** 条目 pane:搜索词(受控) */
  search: string
  onSearchChange: (v: string) => void
  filterActive: boolean
  onClearFilter: () => void
  categories: AiWorldCategoryOption[]
  activeCategorySlug: string | null
  onSelectCategory: (slug: string | null) => void
  items: AiWorldEntry[]
  onRefresh: () => void
  /** 点击条目进入详情;不传则卡片只读 */
  onPressItem?: (item: AiWorldEntry) => void
  /** 应用/工具地域筛选 */
  showRegion: boolean
  region: 'all' | 'cn' | 'global'
  onSelectRegion: (region: 'all' | 'cn' | 'global') => void
  /** 分页 */
  hasMore: boolean
  loadingMore: boolean
  onEndReached: () => void
  /** 全球模型榜:未注入 renderBenchmark 时原生壳只给入口,细节由 Web 承载 */
  onPressBenchmark: () => void
  /**
   * benchmark tab 的深水区(权威跑分表等)由平台注入:
   * Web 传 AuthoritativeBenchmark 整块,RN/小程序不传则回落到入口按钮。
   */
  renderBenchmark?: () => ReactNode
  /** Tab 行之上的平台增强区(Web 传热门应用卡;RN/小程序不传则不占位) */
  renderHeaderExtra?: () => ReactNode
  /** 榜单 pane */
  leaderboards: AiWorldChipOption[]
  activeLeaderboard: string
  onSelectLeaderboard: (key: string) => void
  rankCategories: AiWorldChipOption[]
  activeRankCategory: string
  onSelectRankCategory: (key: string) => void
  rankings: AiWorldRankingItem[]
  rankLoading: boolean
  rankError: string
  onRetryRankings: () => void
  /** 主 feed 重试 */
  onRetry: () => void
}

const TABS: readonly AiWorldTab[] = [
  'tools',
  'apps',
  'news',
  'papers',
  'projects',
  'rankings',
  'benchmark',
]

/** 触控扩展热区(对齐原屏 hitSlop) */
const HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 }

/**
 * AiWorldScreen AI 世界(共享层)
 *
 * 2026-09-15 承接 mobile-rn AiWorldScreen 1:1 迁移(Web 对应路由 /ai-world*):
 * - 结构:顶栏(返回/标题/收藏+浏览历史入口)→ Tab(工具/应用/资讯/榜单)
 *   → 条目 pane(搜索框 + 分类 chips + FlatList 卡片流)
 *   | 榜单 pane(leaderboard chips + 分类 chips + 排行榜列表)
 * - 平台无关:API(fetchApi /api/ai-world*)、搜索防抖、导航由 wrapper 注入
 * - 样式:getTokens(colorScheme) 语义 token(零 hex)
 * - i18n:沿用 aiWorld.*(mobile-rn i18n 既有 key)
 */
export function AiWorldScreen({
  t,
  colorScheme = 'light',
  loading,
  refreshing,
  filterLoading,
  error,
  tab,
  onSwitchTab,
  onBack,
  onPressFavorites,
  onPressHistory,
  search,
  onSearchChange,
  filterActive,
  onClearFilter,
  categories,
  activeCategorySlug,
  onSelectCategory,
  items,
  onRefresh,
  onPressItem,
  showRegion,
  region,
  onSelectRegion,
  hasMore,
  loadingMore,
  onEndReached,
  onPressBenchmark,
  renderBenchmark,
  renderHeaderExtra,
  leaderboards,
  activeLeaderboard,
  onSelectLeaderboard,
  rankCategories,
  activeRankCategory,
  onSelectRankCategory,
  rankings,
  rankLoading,
  rankError,
  onRetryRankings,
  onRetry,
}: AiWorldScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
      </View>
    )
  }

  // 分类 chips:「全部」+ feed.categories(原屏在共享层内组装)
  const categoryChips: AiWorldCategoryOption[] = [
    { id: '__all__', name: t('aiWorld.categoryAll'), slug: '' },
    ...categories,
  ]

  return (
    <GlassPage
      style={styles.container}
      header={
        <GlassPage.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text numberOfLines={1}>{t('aiWorld.title')}</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={onPressFavorites}
              hitSlop={HIT_SLOP}
            >
              <Text style={styles.headerActionText}>{t('aiWorld.favorites')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={onPressHistory}
              hitSlop={HIT_SLOP}
            >
              <Text style={styles.headerActionText}>{t('aiWorld.history')}</Text>
            </TouchableOpacity>
          </View>
        </GlassPage.Header>
      }
    >
      {/* 顶栏:返回 + 标题 + 收藏/浏览历史入口 */}

      {renderHeaderExtra ? <View>{renderHeaderExtra()}</View> : null}

      {/* Tab:工具 / 应用 / 资讯 / 论文 / 项目 / 榜单 / 全球模型榜 */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabScroll}
        contentContainerStyle={styles.tabRow}
      >
        {TABS.map((key) => {
          const active = key === tab
          return (
            <TouchableOpacity
              accessibilityRole="button"
              key={key}
              style={[styles.tabChip, active ? styles.tabChipActive : null]}
              onPress={() => onSwitchTab(key)}
            >
              <Text style={active ? styles.tabTextActive : styles.tabText}>
                {t(`aiWorld.${key}`)}
              </Text>
            </TouchableOpacity>
          )
        })}
      </ScrollView>

      {error ? (
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      ) : tab === 'benchmark' ? (
        renderBenchmark ? (
          <View style={styles.pane}>{renderBenchmark()}</View>
        ) : (
          <View style={styles.pane}>
            <View style={styles.benchmarkCard}>
              <Text style={styles.benchmarkTitle}>{t('aiWorld.benchmark')}</Text>
              <Text style={styles.benchmarkDesc}>{t('aiWorld.benchmarkHint')}</Text>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.benchmarkAction}
                onPress={onPressBenchmark}
                activeOpacity={0.8}
              >
                <Text style={styles.benchmarkActionText}>{t('aiWorld.openBenchmark')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )
      ) : tab === 'rankings' ? (
        <View style={styles.pane}>
          {/* leaderboard 横向 chips */}
          <View style={styles.filterSection}>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipList}
              contentContainerStyle={styles.chipRow}
              data={leaderboards}
              keyExtractor={(item) => item.key}
              renderItem={({ item }) => (
                <Chip
                  label={item.label}
                  active={item.key === activeLeaderboard}
                  styles={styles}
                  onPress={() => onSelectLeaderboard(item.key)}
                />
              )}
            />
            {rankCategories.length > 0 ? (
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipListSpaced}
                contentContainerStyle={styles.chipRow}
                data={rankCategories}
                keyExtractor={(item) => item.key}
                renderItem={({ item }) => (
                  <Chip
                    label={item.label}
                    active={item.key === activeRankCategory}
                    styles={styles}
                    onPress={() => onSelectRankCategory(item.key)}
                  />
                )}
              />
            ) : null}
          </View>
          {rankError ? (
            <ErrorState
              message={rankError}
              onRetry={onRetryRankings}
              retryLabel={t('common.retry')}
              colorScheme={colorScheme}
            />
          ) : (
            <FlatList
              data={rankings}
              keyExtractor={(item) => item.id}
              refreshControl={
                <RefreshControl
                  refreshing={rankLoading}
                  onRefresh={onRetryRankings}
                  tintColor={colorScheme === 'dark' ? tk.text.secondary : tk.text.secondary}
                />
              }
              ListEmptyComponent={
                rankLoading ? null : (
                  <EmptyState title={t('aiWorld.rankEmpty')} colorScheme={colorScheme} />
                )
              }
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => <RankingRow item={item} t={t} styles={styles} />}
            />
          )}
        </View>
      ) : (
        <View style={styles.pane}>
          {/* 搜索 + 分类 chips(仅条目 Tab) */}
          <View style={styles.filterSection}>
            <View style={styles.searchRow}>
              <TextField
                colorScheme={colorScheme}
                style={styles.searchInput}
                value={search}
                onChangeText={onSearchChange}
                placeholder={t('aiWorld.searchPlaceholder')}
                placeholderTextColor={tk.text.secondary}
                returnKeyType="search"
              />
              {filterActive || filterLoading ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={onClearFilter}
                  hitSlop={HIT_SLOP}
                >
                  <Text style={styles.cancelText}>{t('common.cancel')}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            {categories.length > 0 ? (
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipListSpaced}
                contentContainerStyle={styles.chipRow}
                data={categoryChips}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <Chip
                    label={item.name}
                    active={item.slug === (activeCategorySlug ?? '')}
                    styles={styles}
                    onPress={() => onSelectCategory(item.slug || null)}
                  />
                )}
              />
            ) : null}
            {showRegion ? (
              <View style={[styles.chipRow, styles.regionRow]}>
                {(
                  [
                    ['all', t('aiWorld.regionAll')],
                    ['cn', t('aiWorld.regionCn')],
                    ['global', t('aiWorld.regionGlobal')],
                  ] as const
                ).map(([key, label]) => (
                  <Chip
                    key={key}
                    label={label}
                    active={region === key}
                    styles={styles}
                    onPress={() => onSelectRegion(key)}
                  />
                ))}
              </View>
            ) : null}
          </View>
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            onEndReached={hasMore ? onEndReached : undefined}
            onEndReachedThreshold={0.35}
            refreshControl={
              <RefreshControl
                refreshing={refreshing || filterLoading}
                onRefresh={onRefresh}
                tintColor={colorScheme === 'dark' ? tk.text.secondary : tk.text.secondary}
              />
            }
            ListEmptyComponent={
              filterLoading ? null : (
                <EmptyState
                  title={t('aiWorld.empty')}
                  desc={t('aiWorld.emptyHint')}
                  colorScheme={colorScheme}
                />
              )
            }
            ListFooterComponent={
              loadingMore ? <Text style={styles.loadMoreText}>{t('common.loading')}</Text> : null
            }
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => (
              <EntryCard
                item={item}
                t={t}
                styles={styles}
                onPress={onPressItem ? () => onPressItem(item) : undefined}
              />
            )}
          />
        </View>
      )}
    </GlassPage>
  )
}

// ── 私有子组件 ──

type AiWorldStyles = ReturnType<typeof createStyles>

/** 通用横向 chip(分类/榜单) */
function Chip({
  label,
  active,
  styles,
  onPress,
}: {
  label: string
  active: boolean
  styles: AiWorldStyles
  onPress: () => void
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      style={[styles.chip, active ? styles.chipActive : null]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Text style={active ? styles.chipTextActive : styles.chipText} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  )
}

/** 条目卡片:封面(64dp)+ 标题/摘要/浏览数+来源 */
function EntryCard({
  item,
  t,
  styles,
  onPress,
}: {
  item: AiWorldEntry
  t: TFunction
  styles: AiWorldStyles
  onPress?: () => void
}) {
  const formattedStars =
    item.stars !== null && item.stars !== undefined && Number.isFinite(item.stars)
      ? item.stars >= 1000
        ? `${(item.stars / 1000).toFixed(1)}K`
        : String(item.stars)
      : null
  const body = (
    <View style={styles.entryRow}>
      {item.coverImage ? (
        <AiWorldBrandImage uri={item.coverImage} style={styles.entryCover} resizeMode="contain" />
      ) : (
        <View style={[styles.entryCoverFallback, styles.entryCoverBg]}>
          <Text style={styles.coverFallbackText}>{t('aiWorld.kindLabel')}</Text>
        </View>
      )}
      <View style={styles.entryBody}>
        <Text style={styles.entryTitle} numberOfLines={1}>
          {item.title}
        </Text>
        {item.summary ? (
          <Text style={styles.entrySummary} numberOfLines={2}>
            {item.summary}
          </Text>
        ) : null}
        <View style={styles.entryMetaRow}>
          <Text style={styles.entryMeta}>
            {item.viewCount} {t('aiWorld.viewCount')}
          </Text>
          {item.source ? <Text style={styles.entryMeta}>@{item.source}</Text> : null}
          {formattedStars ? (
            <Text style={styles.entryMeta}>
              {t('aiWorld.stars')} {formattedStars}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  )

  if (!onPress) return <View style={styles.entryCard}>{body}</View>
  return (
    <TouchableOpacity
      style={styles.entryCard}
      onPress={onPress}
      activeOpacity={0.78}
      accessibilityRole="button"
      accessibilityLabel={item.title || t('aiWorld.kindLabel')}
    >
      {body}
    </TouchableOpacity>
  )
}

/** 榜单行:排名徽章(前 3 金色高亮)+ 模型/厂商 + 分数/票数 */
function RankingRow({
  item,
  t,
  styles,
}: {
  item: AiWorldRankingItem
  t: TFunction
  styles: AiWorldStyles
}) {
  const top3 = item.rank <= 3
  return (
    <View style={styles.rankCard}>
      <View style={[styles.rankBadge, top3 ? styles.rankBadgeTop3 : styles.rankBadgeNormal]}>
        <Text style={top3 ? styles.rankTextTop3 : styles.rankTextNormal}>{item.rank}</Text>
      </View>
      <View style={styles.rankBody}>
        <Text style={styles.rankModel} numberOfLines={1}>
          {item.modelName}
        </Text>
        {item.provider ? (
          <Text style={styles.rankProvider} numberOfLines={1}>
            {item.provider}
          </Text>
        ) : null}
      </View>
      <View style={styles.rankScoreCol}>
        {item.score ? <Text style={styles.rankScore}>{Number(item.score).toFixed(1)}</Text> : null}
        {item.votes !== null && Number.isFinite(item.votes) ? (
          <Text style={styles.rankVotes}>
            {item.votes.toLocaleString()} {t('aiWorld.votes')}
          </Text>
        ) : null}
      </View>
    </View>
  )
}

/**
 * 样式:对齐原屏 NativeWind 尺寸(xxx-2 → dp,py-1.5 → 6 等),全部颜色走
 * AppThemeTokens 语义 token,零 hex。
 */
function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    pane: {
      flex: 1,
    },
    /* 顶栏 */
    headerBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: rnSpacing.lg,
      paddingTop: rnSpacing.md,
      paddingBottom: rnSpacing.sm,
    },
    headerTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
      flexShrink: 1,
      marginHorizontal: rnSpacing.sm,
    },
    headerActions: {
      flexDirection: 'row',
      gap: rnSpacing.md,
    },
    headerActionText: {
      fontSize: rnType.body.size,
      color: tk.brand.DEFAULT,
    },
    /* Tab 行 */
    tabScroll: {
      flexGrow: 0,
      marginBottom: rnSpacing.sm,
    },
    tabRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.lg,
      paddingBottom: rnSpacing.xs,
    },
    tabChip: {
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
    },
    tabChipActive: {
      backgroundColor: tk.brand.cta,
    },
    tabText: {
      fontSize: rnType.body.size,
      color: tk.text.inverse,
    },
    tabTextActive: {
      fontSize: rnType.body.size,
      color: tk.brand.ctaForeground,
    },
    /* 过滤区(搜索/分类/榜单 chips) */
    filterSection: {
      paddingHorizontal: rnSpacing.lg,
      paddingBottom: rnSpacing.sm,
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
    },
    searchInput: {
      minHeight: rnControlHeight.regular,
      flex: 1,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      paddingHorizontal: rnSpacing.md,
      fontSize: rnType.body.size,
      color: tk.text.primary,
    },
    cancelText: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
    },
    chipList: {
      flexGrow: 0,
    },
    chipListSpaced: {
      flexGrow: 0,
      marginTop: rnSpacing.sm,
    },
    chipRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    regionRow: {
      marginTop: rnSpacing.sm,
    },
    chip: {
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
      backgroundColor: tk.surface.muted,
    },
    chipActive: {
      backgroundColor: tk.brand.cta,
    },
    chipText: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    chipTextActive: {
      fontSize: rnType.label.size,
      color: tk.brand.ctaForeground,
    },
    /* 列表 */
    listContent: {
      padding: rnSpacing.lg,
    },
    /* 条目卡片 */
    entryCard: {
      marginBottom: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.card,
      padding: rnSpacing.md,
    },
    entryRow: {
      flexDirection: 'row',
    },
    entryCover: {
      width: 64,
      height: 64,
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.muted,
    },
    entryCoverFallback: {
      width: 64,
      height: 64,
      borderRadius: rnRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    entryCoverBg: {
      backgroundColor: tk.surface.muted,
    },
    coverFallbackText: {
      fontSize: rnType.label.size,
      color: tk.text.medium,
    },
    entryBody: {
      marginLeft: rnSpacing.md,
      flex: 1,
    },
    entryTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    entrySummary: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    entryMetaRow: {
      marginTop: rnSpacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
    },
    entryMeta: {
      fontSize: rnType.label.size,
      color: tk.text.medium,
    },
    /* 榜单行 */
    rankCard: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: rnSpacing.sm,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.card,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
    },
    rankBadge: {
      width: 32,
      height: 32,
      borderRadius: rnRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rankBadgeTop3: {
      backgroundColor: tk.warning.amberLight,
    },
    rankBadgeNormal: {
      backgroundColor: tk.surface.muted,
    },
    rankTextTop3: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.warning.amberText,
    },
    rankTextNormal: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    rankBody: {
      marginLeft: rnSpacing.md,
      flex: 1,
    },
    rankModel: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    rankProvider: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.label.size,
      color: tk.text.medium,
    },
    rankScoreCol: {
      marginLeft: rnSpacing.sm,
      alignItems: 'flex-end',
    },
    rankScore: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.warning.amberText,
    },
    rankVotes: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    loadMoreText: {
      paddingVertical: rnSpacing.md,
      textAlign: 'center',
      fontSize: rnType.label.size,
      color: tk.text.medium,
    },
    benchmarkCard: {
      margin: rnSpacing.lg,
      padding: rnSpacing.lg,
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.card,
    },
    benchmarkTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    benchmarkDesc: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    benchmarkAction: {
      marginTop: rnSpacing.lg,
      alignSelf: 'flex-start',
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
    },
    benchmarkActionText: {
      fontSize: rnType.body.size,
      color: tk.brand.ctaForeground,
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
