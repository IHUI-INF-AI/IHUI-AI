// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { padNumber } from '@ihui/shared/utils/pad'
import { useMemo, useState } from 'react'
import { Bookmark, ChevronDown, ChevronUp } from 'lucide-react-native'
import {
  FlatList,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { ArticleListItem, ArticleListScreenProps } from '../../types'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { scrollJumpInsetPx } from '@ihui/shared/ui/scroll-jump-spec'
import { CategoryMenu } from '../../components/category/CategoryMenu'
import {
  ScreenSkeleton,
  EmptyState,
  ErrorState,
  PressableCard,
} from '../../components/ScreenStates'
import { ScrollJumpButton } from '../../components/ScrollJumpButton'
import { SearchInput } from '../../components/SearchInput'
import { assertRequiredPort } from '../../host/ports'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { NewsCover } from '../news/NewsCover'
import { StoryInlineCoverage } from '../news/StoryInlineCoverage'

import {
  badgeTextStyle,
  badgeBox,
  Button,
  cardSurface,
  Loading,
  Refreshable,
  ShareButton,
  Tappable,
} from '@ihui/ui-native'
import { createDateFormatter } from '@ihui/shared/utils/date-format'
/** 文章列表/Props 类型 re-export(单一来源 @ihui/types) */
export type { ArticleListItem, ArticleListScreenProps }

/** 骨架屏卡片数量(模拟首屏可见区域的文章卡片数) */
const SKELETON_COUNT = 5

/**
 * `formatToParts` 结果按 **年/月/日** 重排成 `YYYY/MM/DD`。
 *
 * 为什么不直接 `format()`:Hermes(Android) 会把 `zh-CN` 的短日期排成 `11/22/2026`(2026-11-23 实机
 * 实测,见 `docs/engineering/mobile-page-audit-2026-11-23.md`),同仓种的屏因此与 web/小程序对不上。
 * 取 parts 重排后三端同为 `2026/11/22`。缺任一段返回 null,由调用方回退。
 */
export function assembleArticleDate(
  parts: readonly { type: string; value: string }[],
): string | null {
  const year = parts.find((p) => p.type === 'year')?.value
  const month = parts.find((p) => p.type === 'month')?.value
  const day = parts.find((p) => p.type === 'day')?.value
  if (!year || !month || !day) return null
  return `${year}/${padNumber(Number(month))}/${padNumber(Number(day))}`
}

/**
 * ISO → `YYYY/MM/DD`(空值/非法值给 `-`)。
 *
 * formatter 选项与 `@ihui/shared` 的 `getFormatters().dateOnlyFormatter` **逐项同档**
 * (timeZone `Asia/Shanghai` + year/month/day 均 2-digit 以上精度),不另立一套时间口径;
 * `formatToParts` 在旧引擎上缺失时回退其原样输出。
 */
function formatArticleDate(value?: string | null): string {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '-'
  try {
    const parts = createDateFormatter('zh-CN', 'yearMonthDay', {
      timeZone: 'Asia/Shanghai',
    }).formatToParts(d)
    const assembled = assembleArticleDate(parts)
    if (assembled) return assembled
  } catch {
    // formatToParts 不可用:落到下面共享 formatter 原样输出
  }
  return createDateFormatter('zh-CN', 'yearMonthDay', { timeZone: 'Asia/Shanghai' }).format(d)
}

/** 资讯多源文案兜底:语言包尚未热加载时仍回中文,与 Web NewsList 同口径 */
function feedText(
  t: ArticleListScreenProps['t'],
  key: string,
  vars: Record<string, string | number>,
  fallback: string,
): string {
  const out = (t as (k: string, values?: Record<string, string | number>) => string)(key, vars)
  return !out || out === key ? fallback : out
}

/**
 * 文章列表共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header(返回 + 标题)+ 加载态(骨架屏)+ 错误态(重试)
 * + 文章卡片列表(title + author + views + publishedAt)
 * + 下拉刷新 + 空态(引导文字 + 刷新按钮)。
 * 平台特定(导航 / API 调用)由 wrapper 通过 props 注入。
 *
 * 2026-09-23 修复:
 * - P1:首次加载改为骨架屏(共享 ScreenSkeleton),保持 header 框架可见,不再全灰屏
 * - P2:空状态使用共享 EmptyState(引导文字 + 刷新按钮)
 * - P3:错误状态使用共享 ErrorState(错误文字 + 重试按钮),框架保持可见
 */
export function ArticleListScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  onPressItem,
  onPressArticleId,
  onBack,
  onEndReached,
  loadingMore = false,
  onRetry,
  colorScheme = 'light',
  onToast,
  keyword = '',
  searchPlaceholder,
  onKeywordChange,
  onSearch,
  categories,
  selectedCategory,
  onSelectCategory,
  pinnedItem = null,
  readIds,
  hideHeader = false,
  onListRef,
  showBackTop = false,
  onBackToTop,
  contentBottomPadding = 12,
  contentTopPadding = 0,
  noMore = false,
  listHeader,
  onShareItem,
  favoriteIds,
  onToggleFavorite,
  emptyTitle,
  emptyDesc,
  hideEmptyAction = false,
}: ArticleListScreenProps) {
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  /** 首次加载(无数据时的 loading 态)→ 骨架屏 */
  const showSkeleton = loading && items.length === 0
  /** 错误态(无数据时的 error)→ 居中错误提示 + 重试 */
  const showError = !loading && error.length > 0 && items.length === 0

  /** 已读集合(显式 props 注入,屏内不碰任何平台存储) */
  const readSet = useMemo(() => new Set(readIds ?? []), [readIds])
  /** 收藏集合(显式 props 注入,与 Web 同一份 useNewsFavorites 口径) */
  const favoriteSet = useMemo(() => new Set(favoriteIds ?? []), [favoriteIds])
  /** 置顶条目:列表里剔除同 id,避免置顶重复出现 */
  const pinned = pinnedItem && pinnedItem.id ? pinnedItem : null
  const listData = useMemo(
    () => (pinned ? items.filter((i) => i.id !== pinned.id) : items),
    [items, pinned],
  )
  const [showTopBtn, setShowTopBtn] = useState(false)
  /** 当前内联展开多源报道的事件 id(同一时刻只展开一条,与 Web 同体验) */
  const [expandedStoryId, setExpandedStoryId] = useState<string | null>(null)
  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setShowTopBtn(e.nativeEvent.contentOffset.y > 200)
  }
  const renderFavoriteButton = (item: ArticleListItem) => {
    if (!onToggleFavorite) return null
    const favorited = favoriteSet.has(item.id)
    const label = favorited ? t('newsDesk.favoriteCancel') : t('newsDesk.favoriteAdd')
    return (
      <Button
        variant="icon-muted"
        size="icon-xs"
        hitSlop={6}
        onPress={() => onToggleFavorite(item)}
        accessibilityRole="button"
        accessibilityLabel={`${label}：${item.title}`}
        accessibilityState={{ selected: favorited }}
        testID={`article-favorite-${item.id}`}
      >
        <Bookmark
          size={ICON_SIZES.md}
          color={favorited ? tk.brandAccent.deep : tk.text.medium}
          fill={favorited ? tk.brandAccent.deep : 'none'}
          strokeWidth={2}
        />
      </Button>
    )
  }

  /** 每条资讯各自的分享按钮(置顶卡与普通卡共用);未注入回调时不渲染,保持通用列表形态 */
  const renderShareButton = (item: ArticleListItem) =>
    onShareItem ? (
      <ShareButton
        variant="icon-muted"
        size="icon-xs"
        iconSize={ICON_SIZES.md}
        hitSlop={6}
        onPress={() => onShareItem(item)}
        accessibilityRole="button"
        accessibilityLabel={`${t('share.title')}：${item.title}`}
        testID={`article-share-${item.id}`}
      />
    ) : null

  return (
    <PageShell
      style={styles.container}
      onBack={onBack}
      backLabel={t('common.back')}
      title={t('articleList.title')}
      actions={
        categories && categories.length > 0 && onSelectCategory ? (
          <CategoryMenu
            items={categories}
            selectedId={selectedCategory ?? null}
            onSelect={onSelectCategory}
            colorScheme={colorScheme}
          />
        ) : null
      }
      colorScheme={colorScheme}
      hideHeader={hideHeader}
    >
      {/* hideHeader = 宿主自带悬浮顶栏(如资讯 Tab),品牌主卡不渲染:
          否则卡身会被绝对定位的顶栏整块压住、只露一截金色下边框(同 FeedbackScreen 口径)。 */}
      {!hideHeader ? (
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('articleList.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="article-list-hero"
        />
      ) : null}
      {/* header 始终渲染 — 保持页面框架可见(修复 P1 全灰屏连导航消失);宿主已有导航栏时隐藏 */}

      {/**
       * 2026-12-10 真机 i5 定谳：contentTopPadding 原来只加在 FlatList 的 contentContainerStyle，
       * 排在列表**之前**的搜索栏与分类栏完全没避让悬浮顶栏 —— 「全部 ∨」半截穿出玻璃条下沿
       * (y≈170-228 跨过顶栏底边 188)，顶部还留出一大片空白带。
       * 避让上移到统一容器：谁在最上面谁吃 paddingTop，列表不再重复留白。
       */}
      <View style={{ flex: 1, paddingTop: contentTopPadding }}>
        {/* 搜索栏:显式 props 控制,不传 onKeywordChange 则整段不存在 */}
        {onKeywordChange ? (
          <View style={styles.searchWrap}>
            <SearchInput
              value={keyword}
              onChangeText={onKeywordChange}
              onSubmit={onSearch}
              placeholder={searchPlaceholder}
              colorScheme={colorScheme}
            />
          </View>
        ) : null}

        {/* 内容区:根据状态条件渲染,header 框架始终可见 */}
        {showSkeleton ? (
          /* P1 修复:骨架屏替代纯文字"加载中...",模拟文章卡片占位 */
          <ScreenSkeleton variant="card" count={SKELETON_COUNT} colorScheme={colorScheme} />
        ) : showError ? (
          /* P3 修复:错误态居中显示图标 + 错误文字 + 重试按钮 */
          <ErrorState
            message={error}
            onRetry={onRetry}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        ) : (
          <FlatList<ArticleListItem>
            data={listData}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[styles.listBody, { paddingBottom: contentBottomPadding }]}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
            onEndReached={onEndReached}
            onEndReachedThreshold={0.4}
            onScroll={handleScroll}
            scrollEventThrottle={16}
            ref={(ref: unknown) => onListRef?.(ref)}
            ListHeaderComponent={
              listHeader || pinned ? (
                <View>
                  {listHeader}
                  {pinned ? (
                    <PressableCard
                      style={styles.pinnedCard}
                      onPress={() => onPressItem(pinned)}
                      colorScheme={colorScheme}
                    >
                      <View style={styles.cardTop}>
                        <View style={styles.cardTopBody}>
                          <View style={styles.pinnedBadge}>
                            <Text style={styles.pinnedBadgeText}>{t('news.pinned')}</Text>
                          </View>
                          <Text style={styles.pinnedTitle} numberOfLines={2}>
                            {pinned.title}
                          </Text>
                          {pinned.summary ? (
                            <Text style={styles.summary} numberOfLines={2}>
                              {pinned.summary}
                            </Text>
                          ) : null}
                        </View>
                        {pinned.cover ? (
                          <NewsCover
                            uri={pinned.cover}
                            fallbackUri={pinned.coverFallback}
                            style={styles.cardCover}
                            accessibilityLabel={pinned.title}
                            testID={`article-cover-${pinned.id}`}
                          />
                        ) : null}
                      </View>
                      <View style={styles.metaRow}>
                        <Text style={styles.author}>{pinned.author}</Text>
                        <View style={styles.metaTrailing}>
                          <Text style={styles.meta}>
                            {t('articleList.views')} {pinned.views} ·{' '}
                            {formatArticleDate(pinned.publishedAt)}
                          </Text>
                          {renderFavoriteButton(pinned)}
                          {renderShareButton(pinned)}
                        </View>
                      </View>
                    </PressableCard>
                  ) : null}
                </View>
              ) : null
            }
            ListFooterComponent={
              loadingMore ? (
                <View style={styles.footer}>
                  <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} />
                  <Text style={styles.footerText}>{t('common.loading')}</Text>
                </View>
              ) : noMore && listData.length > 0 ? (
                <View style={styles.footer}>
                  <Text style={styles.footerText}>{t('common.noMore')}</Text>
                </View>
              ) : null
            }
            ListEmptyComponent={
              /* P2 修复:空状态添加引导文字 + 刷新按钮 */
              <EmptyState
                title={emptyTitle ?? t('articleList.empty')}
                desc={emptyDesc}
                actionLabel={hideEmptyAction ? undefined : t('common.retry')}
                onAction={hideEmptyAction ? undefined : onRefresh}
                colorScheme={colorScheme}
              />
            }
            renderItem={({ item }) => {
              const isRead = readSet.has(item.id)
              const storyId = item.storyPublicId ?? null
              const developmentCount = item.storyDevelopmentCount ?? 0
              const articleCount = item.storyArticleCount ?? 0
              const sourceCount = item.storySourceCount ?? 0
              const hasStory =
                Boolean(storyId) &&
                (developmentCount > 0 || sourceCount > 1 || articleCount > 1)
              const isStoryExpanded = Boolean(storyId) && expandedStoryId === storyId
              const developmentChip = developmentCount
                ? feedText(
                    t,
                    'newsFeedUi.storyDevelopment',
                    { count: developmentCount },
                    `${developmentCount} 条进展`,
                  )
                : ''
              const coverageChip =
                sourceCount > 1 || articleCount > 1
                  ? feedText(
                      t,
                      'newsDialog.event.coverageValue',
                      {
                        sources: Math.max(sourceCount, 1),
                        items: Math.max(articleCount, sourceCount),
                      },
                      `${Math.max(sourceCount, 1)} 家 · ${Math.max(articleCount, sourceCount)} 篇`,
                    )
                  : ''
              return (
                <PressableCard
                  style={[styles.card, isRead ? styles.cardRead : null]}
                  onPress={() => onPressItem(item)}
                  colorScheme={colorScheme}
                >
                  <View style={styles.cardTop}>
                    <View style={styles.cardTopBody}>
                      {item.isSelected || typeof item.aiScore === 'number' ? (
                        <View style={styles.intelRow}>
                          {item.isSelected ? (
                            <View style={styles.selectedBadge}>
                              <Text style={styles.selectedBadgeText}>{t('newsDesk.selected')}</Text>
                            </View>
                          ) : null}
                          {typeof item.aiScore === 'number' ? (
                            <View style={styles.scoreBadge}>
                              <Text style={styles.scoreBadgeText}>
                                {t('newsDesk.aiScore')} {item.aiScore}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      ) : null}
                      <View style={styles.titleRow}>
                        <Text
                          style={[styles.cardTitle, isRead ? styles.cardTitleRead : null]}
                          numberOfLines={2}
                        >
                          {item.title}
                        </Text>
                      </View>
                      {item.summary ? (
                        <Text style={styles.summary} numberOfLines={2}>
                          {item.summary}
                        </Text>
                      ) : null}
                    </View>
                    {item.cover ? (
                      <NewsCover
                        uri={item.cover}
                        fallbackUri={item.coverFallback}
                        style={styles.cardCover}
                        accessibilityLabel={item.title}
                        testID={`article-cover-${item.id}`}
                      />
                    ) : null}
                  </View>
                  {item.recommendReason ? (
                    <View style={styles.reasonRow}>
                      <Text style={styles.reasonLabel}>{t('newsDesk.recommendReason')}</Text>
                      <Text style={styles.reasonText} numberOfLines={3}>
                        {item.recommendReason}
                      </Text>
                    </View>
                  ) : null}
                  {item.category ? (
                    <View style={styles.categoryBadge}>
                      <Text style={styles.categoryBadgeText}>{item.category}</Text>
                    </View>
                  ) : null}
                  {hasStory ? (
                    <View style={styles.storyRow}>
                      {developmentChip ? (
                        <View style={styles.storyChip}>
                          <Text style={styles.storyChipText}>{developmentChip}</Text>
                        </View>
                      ) : null}
                      {coverageChip ? (
                        <View style={styles.storyChip}>
                          <Text style={styles.storyChipText}>{coverageChip}</Text>
                        </View>
                      ) : null}
                      <Tappable
                        onPress={() =>
                          setExpandedStoryId(isStoryExpanded ? null : storyId)
                        }
                        accessibilityRole="button"
                        accessibilityState={{ expanded: isStoryExpanded }}
                        style={styles.storyToggle}
                        testID={`article-story-toggle-${item.id}`}
                      >
                        <Text style={styles.storyToggleText}>
                          {feedText(
                            t,
                            isStoryExpanded
                              ? 'aiNewsFeed.collapseCoverage'
                              : 'aiNewsFeed.expandCoverage',
                            {},
                            isStoryExpanded ? '收起多源报道' : '展开多源报道',
                          )}
                        </Text>
                        {isStoryExpanded ? (
                          <ChevronUp size={ICON_SIZES.sm} color={tk.brandAccent.deep} />
                        ) : (
                          <ChevronDown size={ICON_SIZES.sm} color={tk.brandAccent.deep} />
                        )}
                      </Tappable>
                    </View>
                  ) : null}
                  <View style={styles.metaRow}>
                    <Text style={styles.author}>{item.author}</Text>
                    <View style={styles.metaTrailing}>
                      <Text style={styles.meta}>
                        {t('articleList.views')} {item.views} ·{' '}
                        {formatArticleDate(item.publishedAt)}
                      </Text>
                      {renderFavoriteButton(item)}
                      {renderShareButton(item)}
                    </View>
                  </View>
                  {item.source ? <Text style={styles.sourceText}>{item.source}</Text> : null}
                  {isStoryExpanded && storyId ? (
                    <StoryInlineCoverage
                      storyId={storyId}
                      excludeArticleId={item.id}
                      colorScheme={colorScheme}
                      t={t}
                      onPressArticle={onPressArticleId}
                    />
                  ) : null}
                </PressableCard>
              )
            }}
          />
        )}
      </View>

      {/* 返回顶部:外观/几何由共享 ScrollJumpButton 单一源给出 */}
      {showBackTop && onBackToTop && showTopBtn ? (
        <ScrollJumpButton
          direction="top"
          onPress={onBackToTop}
          label={t('common.backToTop') === 'common.backToTop' ? '返回顶部' : t('common.backToTop')}
          colorScheme={colorScheme}
          style={{ position: 'absolute', right: scrollJumpInsetPx(), bottom: scrollJumpInsetPx() }}
        />
      ) : null}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      flex: 1,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    listBody: {
      // 水平留白由 PageFrame 统一给(pagePadX):这里的列表不是 PageShell 的直接子节点(外包
      // 避让 View 走兜底分支),再写一份 pagePadX 会叠成 32dp(2026-12-16 真机资讯卡片实测)。
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    separator: { height: rnSpacingFor.cardGap },
    searchWrap: {
      // 同理由 PageFrame 给水平留白,这里只留与列表的纵向间距
      paddingBottom: rnSpacing.sm,
    },
    pinnedCard: {
      ...cardSurface(tk),
      borderColor: tk.line.selected,
      padding: rnSpacing['md-loose'],
      marginBottom: rnSpacingFor.cardGap,
    },
    pinnedBadge: {
      ...badgeBox,
      alignSelf: 'flex-start',
      backgroundColor: tk.brandAccent.deep,
      marginBottom: rnSpacing.sm,
    },
    pinnedBadgeText: {
      ...badgeTextStyle,
      color: tk.brandAccent.foreground,
    },
    pinnedTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    cardTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
    },
    cardTopBody: { flex: 1, minWidth: 0 },
    /* 与 NewsCategoryScreen 的封面位同尺寸(96×68),资讯卡片在各列表屏观感一致 */
    cardCover: {
      width: 96,
      height: 68,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.muted,
    },
    intelRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginBottom: rnSpacing.sm,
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
    reasonRow: {
      marginTop: rnSpacing.sm,
      flexDirection: 'row',
      alignItems: 'flex-start',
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
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    cardRead: { opacity: 0.55 },
    cardTitleRead: { color: tk.text.secondary },
    summary: {
      marginTop: rnSpacing.sm,
      // 内容阅读页的摘要走正文档(bodySm 13):caption 11 在 2 倍屏只有 22 物理像素,读起来像脚注
      fontSize: rnType.bodySm.size,
      // 摘要常跨 2-3 行,行高必须显式给,否则两行摘要的行距与正文不一致
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    categoryBadge: {
      ...badgeBox,
      alignSelf: 'flex-start',
      backgroundColor: tk.surface.muted,
      marginTop: rnSpacing.sm,
    },
    categoryBadgeText: {
      ...badgeTextStyle,
      color: tk.brandAccent.deep,
    },
    sourceText: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    storyRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginTop: rnSpacing.sm,
    },
    storyChip: {
      ...badgeBox,
      backgroundColor: tk.surface.muted,
    },
    storyChipText: {
      ...badgeTextStyle,
      color: tk.text.medium,
    },
    storyToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing.xs,
    },
    storyToggleText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brandAccent.deep,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    },
    cardTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    metaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.sm,
    },
    metaTrailing: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    author: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    meta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.md,
    },
    footerText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
