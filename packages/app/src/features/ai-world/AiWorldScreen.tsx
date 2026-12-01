// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import {
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'

import { FONT_WEIGHTS, ELEVATION_STEPS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { ChevronDown } from 'lucide-react-native'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { TextField } from '../../components/TextField'

/** AI 世界 Tab key(工具/应用/资讯/榜单) */
export type AiWorldTab = 'tools' | 'apps' | 'news' | 'rankings'

/** AI 世界条目(卡片流)— 由 wrapper 从 /api/ai-world DTO 映射 */
export interface AiWorldEntry {
  id: string
  kind: 'news' | 'paper' | 'project' | 'tool' | 'app'
  title: string
  summary: string | null
  coverImage: string | null
  source: string
  viewCount: number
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
  /** 点击条目卡片(详情页由 wrapper 注入路由) */
  onPressEntry?: (id: string) => void
  onRefresh: () => void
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
  /** 顶栏与状态栏间距（默认 6；小程序原生导航位传 0） */
  headerTopGap?: number
  /** 顶栏行高（默认 48；小程序原生导航位传 44） */
  headerHeight?: number
  /** 右侧留给微信胶囊的宽度（默认 0；小程序传入胶囊左边界到屏右的距离） */
  headerRightInset?: number
}

const TABS: readonly AiWorldTab[] = ['tools', 'apps', 'news', 'rankings']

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
  onPressEntry,
  onRefresh,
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
  headerTopGap = 6,
  headerHeight = 48,
  headerRightInset = 0,
}: AiWorldScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk, colorScheme), [tk, colorScheme])
  const [menuOpen, setMenuOpen] = useState(false)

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
    <View style={styles.container}>
      {menuOpen ? (
        <TouchableOpacity
          activeOpacity={1}
          style={styles.menuBackdrop}
          onPress={() => setMenuOpen(false)}
          accessibilityLabel={t('common.close')}
        />
      ) : null}
      {/* 顶栏:整条悬浮玻璃停靠条(NavChrome 同款:左右留边、圆角、描边、投影)。
          小程序端由 wrapper 传入原生导航位:顶距 0、行高 44、右侧让出胶囊;
          右侧入口收进一个下拉菜单,常驻按钮贴在胶囊左边。 */}
      <View style={[styles.headerShell, { marginTop: headerTopGap }]}>
        <View
          style={[
            styles.headerBar,
            { height: headerHeight, paddingRight: rnSpacing.lg + headerRightInset },
          ]}
        >
          <View style={styles.headerLeft}>
            <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          </View>
          <View style={styles.headerCenter} pointerEvents="box-none">
            <Text style={styles.headerTitle} numberOfLines={1}>
              {t('aiWorld.title')}
            </Text>
          </View>
          {headerRightInset > 0 ? (
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.headerMenuButton}
              onPress={() => setMenuOpen((open) => !open)}
              accessibilityRole="button"
              accessibilityLabel="更多"
            >
              <ChevronDown size={18} color={tk.text.primary} />
            </TouchableOpacity>
          ) : (
            <View style={styles.headerActions}>
              <TouchableOpacity onPress={onPressFavorites} hitSlop={HIT_SLOP}>
                <Text style={styles.headerActionText}>{t('aiWorld.favorites')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onPressHistory} hitSlop={HIT_SLOP}>
                <Text style={styles.headerActionText}>{t('aiWorld.history')}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
        {menuOpen && headerRightInset > 0 ? (
          <View
            style={[
              styles.menuPanel,
              { top: headerHeight + 6, right: rnSpacing.lg + headerRightInset },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.menuItem}
              onPress={() => {
                setMenuOpen(false)
                onPressFavorites?.()
              }}
            >
              <Text style={styles.menuItemText}>{t('aiWorld.favorites')}</Text>
            </TouchableOpacity>
            <View style={styles.menuDivider} />
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.menuItem}
              onPress={() => {
                setMenuOpen(false)
                onPressHistory?.()
              }}
            >
              <Text style={styles.menuItemText}>{t('aiWorld.history')}</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      {/* Tab:工具 / 应用 / 资讯 / 榜单 —— 主视图切换走白卡描边气泡,与分类 chips 区分层级 */}
      <View style={styles.tabRow}>
        {TABS.map((key) => {
          const active = key === tab
          return (
            <TouchableOpacity
              key={key}
              style={[styles.tabChip, active ? styles.tabChipActive : null]}
              activeOpacity={0.85}
              onPress={() => onSwitchTab(key)}
            >
              <Text style={active ? styles.tabTextActive : styles.tabText}>
                {t(`aiWorld.${key}`)}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      {error ? (
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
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
                <TouchableOpacity onPress={onClearFilter} hitSlop={HIT_SLOP}>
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
          </View>
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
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
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => (
              <EntryCard item={item} t={t} styles={styles} onPress={onPressEntry} />
            )}
          />
        </View>
      )}
    </View>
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
  onPress?: (id: string) => void
}) {
  // 远程封面 404 / 空图时 <Image> 只剩一块和卡片同色的空方块,看起来就是整列表破图。
  // 失败后退回首字占位(首字母大写),既保留"这是个条目"的可读性,也不伪造图片。
  const [coverFailed, setCoverFailed] = useState(false)
  const initial = item.title.trim().charAt(0).toUpperCase() || '?'
  return (
    <TouchableOpacity
      style={styles.entryCard}
      onPress={onPress ? () => onPress(item.id) : undefined}
      activeOpacity={0.85}
      disabled={!onPress}
    >
      <View style={styles.entryRow}>
        <View style={[styles.entryCoverFallback, styles.entryCoverBg]}>
          <Text style={styles.coverInitial}>{initial}</Text>
          {item.coverImage && !coverFailed ? (
            <Image
              source={{ uri: item.coverImage }}
              style={[styles.entryCover, styles.entryCoverImage]}
              onError={() => setCoverFailed(true)}
            />
          ) : null}
        </View>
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
          </View>
        </View>
      </View>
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
function createStyles(tk: AppThemeTokens, colorScheme: 'light' | 'dark') {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
      position: 'relative',
    },
    pane: {
      flex: 1,
    },
    /* 顶栏:悬浮玻璃停靠条(与底栏/其他路由 NavChrome 同一套玻璃面语汇) */
    headerShell: {
      marginHorizontal: 10,
      marginTop: 6,
      marginBottom: rnSpacing.sm,
      borderRadius: rnRadius.lg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.border.light,
      backgroundColor: colorScheme === 'light' ? 'rgba(255,255,255,0.72)' : tk.glass.bg,
      ...ELEVATION_STEPS.lg,
      shadowRadius: 10,
      elevation: 10,
      position: 'relative',
      zIndex: 6,
    },
    headerBar: {
      height: 48,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing.lg,
      position: 'relative',
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    headerCenter: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      maxWidth: 200,
      textAlign: 'center',
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      marginLeft: 'auto',
    },
    headerActionText: {
      fontSize: rnType.body.size,
      color: tk.brand.DEFAULT,
    },
    menuBackdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 5,
      backgroundColor: 'transparent',
    },
    headerMenuWrap: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      justifyContent: 'center',
      zIndex: 2,
    },
    headerMenuButton: {
      height: 32,
      minWidth: 40,
      marginLeft: 'auto',
      paddingHorizontal: 8,
      borderRadius: rnRadius.lg,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 2,
    },
    menuPanel: {
      position: 'absolute',
      minWidth: 140,
      paddingVertical: 4,
      borderRadius: rnRadius.lg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
      ...ELEVATION_STEPS.lg,
      shadowRadius: 12,
      elevation: 12,
      zIndex: 10,
    },
    menuItem: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
    },
    menuItemText: {
      fontSize: rnType.body.size,
      color: tk.text.primary,
    },
    menuDivider: {
      height: StyleSheet.hairlineWidth,
      marginHorizontal: rnSpacing.sm,
      backgroundColor: tk.border.light,
    },
    /* Tab 行:主视图切换的白卡描边气泡 */
    tabRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.lg,
      paddingBottom: rnSpacing.sm,
    },
    tabChip: {
      height: rnControlHeight.regular,
      paddingHorizontal: rnSpacing['md-loose'],
      justifyContent: 'center',
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.surface.muted,
      backgroundColor: tk.surface.muted,
    },
    tabChipActive: {
      borderColor: tk.stroke.default,
      backgroundColor: tk.brand.cta,
    },
    tabText: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
    },
    tabTextActive: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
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
      height: rnControlHeight.regular,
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
    entryCoverImage: {
      position: 'absolute',
      top: 0,
      left: 0,
      backgroundColor: 'transparent',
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
    coverInitial: {
      fontSize: rnType.display.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.DEFAULT,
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
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
