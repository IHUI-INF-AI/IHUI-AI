// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Button, badgeBox, cardSurface, AppImage, Loading, Refreshable } from '@ihui/ui-native'
import { useMemo } from 'react'
import { FlatList, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { Eye, Newspaper, Pin } from 'lucide-react-native'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnType,
  rnSpacingFor,
} from '@ihui/design-tokens'
import type { NewsCategoryArticle, NewsCategoryScreenProps } from '@ihui/types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import {
  EmptyState,
  ErrorState,
  PressableCard,
  ScreenSkeleton,
} from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { formatDateYmd } from '@ihui/shared/utils/date-utils'

/** 条目 / props 类型 re-export(单一来源 @ihui/types,同 KnowledgeEntryReadingScreen 口径) */
export type { NewsCategoryArticle, NewsCategoryScreenProps }

/**
 * ISO → `YYYY-MM-DD`。web 侧走 `formatDateOnly`(apps/web/src/lib/date-utils),
 * RN 侧统一短日期,与 KnowledgeEntryReadingScreen 的 formatDate 同口径,避免再引日期库。
 */

/**
 * NewsCategoryScreen 资讯分类列表(共享层唯一功能源)
 *
 * 2026-10-28 补屏立,承载 web `/news/category/[id]`
 * (apps/web/app/(main)/news/category/[id]/PageClient.tsx):
 * - 结构:顶栏(返回 / 分类名)→ 副标题 → 文章卡列表(封面 + 置顶徽标 + 标题 + 摘要
 *   + 作者 / 发布时间 / 阅读数)→ 页脚「共 N 篇」
 * - 分页:web 是 `?page=` 翻页;RN 无地址栏,改上拉触底追加,`total` 仍按后端真值展示
 * - 分类缺失(id 不在 `/news/categories` 里):整屏「资讯不存在」+ 返回入口,对齐 web 的
 *   `!category` 分支;分类接口自身失败时**不**判缺失,只退化成通用标题继续渲染列表
 * - 平台无关:取数 / id→name 解析 / 导航全由 wrapper 注入,本屏零 fetch、零 navigation
 * - 样式:getTokens(colorScheme) 语义 token,零 hex,间距走 rnSpacing/rnType/rnRadiusFor
 * - i18n:`news.category*`(新增,与资讯详情屏的 `news.*` 键名不重叠)+ `common.retry`
 */
export function NewsCategoryScreen({
  t,
  categoryName,
  items,
  total,
  loading,
  refreshing = false,
  loadingMore = false,
  hasMore = false,
  error,
  onBack,
  onRefresh,
  onRetry,
  onLoadMore,
  page,
  totalPages,
  onPageChange,
  onSelect,
  colorScheme = 'light',
}: NewsCategoryScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  /** 翻页三件套齐备才渲染页码器(web 的 `?page=` 形态);缺一则维持触底追加 */
  const pagerReady =
    typeof page === 'number' && typeof totalPages === 'number' && Boolean(onPageChange)
  const curPage = page ?? 1
  const lastPage = totalPages ?? 1
  const prevDisabled = !pagerReady || curPage <= 1
  const nextDisabled = !pagerReady || curPage >= lastPage
  const pager = pagerReady ? (
    <View style={styles.pagerRow}>
      <Button
        variant="tertiary"
        size="mini"
        accessibilityRole="button"
        disabled={prevDisabled}
        onPress={() => (prevDisabled ? undefined : onPageChange?.(curPage - 1))}
        style={prevDisabled && styles.pagerBtnDisabled}
      >
        <Text style={styles.pagerText}>{t('news.prev')}</Text>
      </Button>
      <Text style={styles.pagerText}>{`${curPage} / ${lastPage}`}</Text>
      <Button
        variant="tertiary"
        size="mini"
        accessibilityRole="button"
        disabled={nextDisabled}
        onPress={() => (nextDisabled ? undefined : onPageChange?.(curPage + 1))}
        style={nextDisabled && styles.pagerBtnDisabled}
      >
        <Text style={styles.pagerText}>{t('news.next')}</Text>
      </Button>
    </View>
  ) : null

  const showSkeleton = loading && items.length === 0
  const showError = !loading && error.length > 0 && items.length === 0
  /** 分类已解析出来却查无此项 ⇒ 与 web 的 notFound 分支一致(接口失败不算「不存在」) */
  const showNotFound = !loading && !showError && !categoryName && items.length === 0

  if (showSkeleton) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('news.categoryBackToList')}
        title={categoryName || t('news.title')}
        actions={<View style={styles.headerSpacer} />}
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={categoryName || t('news.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="news-hero"
        />
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  if (showError) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('news.categoryBackToList')}
        title={categoryName || t('news.title')}
        actions={<View style={styles.headerSpacer} />}
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={categoryName || t('news.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="news-hero"
        />
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      </PageShell>
    )
  }

  if (showNotFound) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('news.categoryBackToList')}
        title={categoryName || t('news.title')}
        actions={<View style={styles.headerSpacer} />}
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={categoryName || t('news.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="news-hero"
        />
        <EmptyState
          glyph="◍"
          title={t('news.categoryNotFound')}
          actionLabel={t('news.categoryBackToList')}
          onAction={onBack}
          colorScheme={colorScheme}
        />
      </PageShell>
    )
  }

  return (
    <PageShell
      style={styles.container}
      onBack={onBack}
      backLabel={t('news.categoryBackToList')}
      title={categoryName || t('news.title')}
      actions={<View style={styles.headerSpacer} />}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={categoryName || t('news.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="news-hero"
      />
      <FlatList<NewsCategoryArticle>
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listBody}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={<Text style={styles.subtitle}>{t('news.categorySubtitle')}</Text>}
        ListEmptyComponent={
          <EmptyState
            glyph="◍"
            title={t('news.categoryEmpty')}
            actionLabel={t('common.retry')}
            onAction={onRefresh}
            colorScheme={colorScheme}
          />
        }
        ListFooterComponent={
          loadingMore || total > 0 || pager ? (
            <View style={styles.footer}>
              {loadingMore ? <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} /> : null}
              {total > 0 ? (
                <Text style={styles.footerText}>{t('news.categoryTotal', { total })}</Text>
              ) : null}
              {pager}
            </View>
          ) : null
        }
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} tone="brand" />}
        /* 触底追加:只在「还有下一页 + 宿主接线 + 不在加载中」时才挂,避免空转重复请求 */
        onEndReached={hasMore && onLoadMore && !loadingMore ? onLoadMore : undefined}
        onEndReachedThreshold={0.4}
        renderItem={({ item }) => (
          <PressableCard
            style={styles.card}
            onPress={() => onSelect(item.id)}
            colorScheme={colorScheme}
          >
            <View style={styles.cardRow}>
              {item.coverImage ? (
                <AppImage source={{ uri: item.coverImage }} style={styles.cover} />
              ) : (
                <View style={[styles.cover, styles.coverFallback]}>
                  <Newspaper size={ICON_SIZES['2xl']} color={tk.text.secondary} strokeWidth={2} />
                </View>
              )}
              <View style={styles.cardBody}>
                <View style={styles.titleRow}>
                  {item.isPinned ? (
                    <View style={styles.pinBadge}>
                      <Pin size={ICON_SIZES.xs} color={tk.brand.DEFAULT} strokeWidth={2.4} />
                      <Text style={styles.pinText}>{t('news.categoryPinned')}</Text>
                    </View>
                  ) : null}
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                </View>
                {item.summary ? (
                  <Text style={styles.summary} numberOfLines={2}>
                    {item.summary}
                  </Text>
                ) : null}
                <View style={styles.metaRow}>
                  {item.authorName ? (
                    <Text style={styles.meta} numberOfLines={1}>
                      {item.authorName}
                    </Text>
                  ) : null}
                  <Text style={styles.meta}>
                    {t('news.categoryPublishedAt', { date: formatDateYmd(item.publishedAt) })}
                  </Text>
                  <View style={styles.metaInline}>
                    <Eye size={ICON_SIZES.xs} color={tk.text.secondary} strokeWidth={2} />
                    <Text style={styles.meta}>
                      {t('news.categoryViewCount', { count: item.viewCount ?? 0 })}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </PressableCard>
        )}
      />
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    /* 顶部导航行 */
    headerSpacer: {
      width: 32,
    },
    /* 列表 */
    listBody: {
      paddingBottom: rnSpacingFor.pageBottom,
    },
    subtitle: {
      marginBottom: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    separator: {
      height: rnSpacingFor.cardGap,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacing.sm,
    },
    cardRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
    },
    /* web 是 h-24 w-40(约 96×160dp),RN 收窄成 96×68 保住标题两行的高度 */
    cover: {
      width: 96,
      height: 68,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.muted,
    },
    coverFallback: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardBody: {
      flex: 1,
      flexShrink: 1,
      justifyContent: 'space-between',
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    pinBadge: {
      ...badgeBox,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      backgroundColor: tk.surface.card,
    },
    pinText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.brand.DEFAULT,
    },
    cardTitle: {
      flexShrink: 1,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    summary: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.caption.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    metaRow: {
      marginTop: rnSpacing.xs,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    metaInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
    },
    meta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    footer: {
      paddingVertical: rnSpacing.lg,
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    footerText: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    /* 页码器(仅 web 宿主接线时出现):中性底,不用描边避免与暖色描边约束纠缠 */
    pagerRow: {
      marginTop: rnSpacing.xs,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
    },

    pagerBtnDisabled: {
      opacity: 0.45,
    },
    pagerText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
