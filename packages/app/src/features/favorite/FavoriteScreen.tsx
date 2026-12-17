// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, FlatList, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { FavoriteFilterTab, FavoriteItemRow, FavoriteScreenProps } from '@ihui/types'
import { Star } from 'lucide-react-native'

import {
  ICON_SIZES,
  rnSpacing,
  rnSpacingFor,
  rnType,
  FONT_WEIGHTS,
  rnRadiusFor,
  GLYPH_BOX_SIZES,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { BrandHero } from '../../components/BrandHero'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'

import { cardSurface, AppImage, Button, Refreshable, Tappable } from '@ihui/ui-native'
/** 收藏列表/Props 类型 re-export(单一来源 @ihui/types) */
export type { FavoriteFilterTab, FavoriteItemRow, FavoriteScreenProps }

const TABS: FavoriteFilterTab[] = ['all', 'course', 'live', 'post', 'aigc', 'news']

/**
 * 收藏列表共享屏 — props 注入式跨端组件(批次 15,带 tab 筛选)
 *
 * 平台无关:负责渲染 header(返回 + 标题 + 「已收藏 N 项」统计)
 * + tabs(all/course/live/post/aigc/news,与小程序收藏页同一套分类)
 * + 收藏卡片列表(cover[Image 或 emoji 占位] + title + tab 标签 · createdAt + 删除按钮)
 * + 下拉刷新 + 上拉加载更多。
 * 平台特定(导航 / API 调用 / Alert 确认)由 wrapper 通过 props 注入。
 */
export function FavoriteScreen({
  t,
  items,
  activeTab,
  onSelectTab,
  loading,
  refreshing,
  loadingMore,
  hasMore,
  error,
  onRefresh,
  onLoadMore,
  onDelete,
  onPressItem,
  onBack,
  onGoDiscover,
  onRetry,
  colorScheme = 'light',
}: FavoriteScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const tabLabel = (tab: FavoriteFilterTab) => {
    switch (tab) {
      case 'all':
        return t('favorite.tab_all')
      case 'course':
        return t('favorite.tab_course')
      case 'live':
        return t('favorite.tab_live')
      case 'post':
        return t('favorite.tab_post')
      case 'aigc':
        return t('favorite.tab_aigc')
      case 'news':
        return t('favorite.tab_news')
      default:
        return t('favorite.tab_all')
    }
  }

  const typeLabel = (targetType: string) => {
    switch (targetType) {
      case 'course':
        return t('favorite.tab_course')
      case 'live':
        return t('favorite.tab_live')
      case 'post':
        return t('favorite.tab_post')
      case 'aigc':
        return t('favorite.tab_aigc')
      case 'news':
        return t('favorite.tab_news')
      case 'article':
        return t('bookmark.type.article')
      case 'note':
        return t('bookmark.type.note')
      default:
        return t('bookmark.type.other')
    }
  }

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('favorite.title')}</Text>
        </PageShell.Header>
      }
    >
      <View style={styles.heroWrap}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI FAVORITES"
          title={t('favorite.title')}
          subtitle={t('favorite.heroSubtitle')}
          metric={{ value: String(items.length), label: t('favorite.heroCountLabel') }}
          icon={<Star size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
          testID="favorite-hero"
        />
      </View>
      {/* 收藏类型切换走全仓唯一分段页签(六格走 dense 档,不另立第二种形态) */}
      <SegmentedTabs
        testID="favorite-tab-switch"
        colorScheme={colorScheme}
        value={activeTab}
        onChange={(id) => onSelectTab(id as FavoriteFilterTab)}
        style={styles.tabsSwitch}
        items={TABS.map((tab) => ({ id: tab, label: tabLabel(tab) }))}
      />

      {error ? (
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      ) : null}

      <FlatList<FavoriteItemRow>
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listBody}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        onEndReached={onLoadMore}
        onEndReachedThreshold={0.3}
        ListEmptyComponent={
          loading ? (
            <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
          ) : (
            <EmptyState
              title={t('favorite.empty')}
              actionLabel={onGoDiscover ? t('favorite.go_discover') : undefined}
              onAction={onGoDiscover}
              colorScheme={colorScheme}
            />
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footer}>
              <Text style={styles.footerText}>{t('favorite.loading_more')}</Text>
            </View>
          ) : hasMore === false && items.length > 0 ? (
            <View style={styles.footer}>
              <Text style={styles.footerText}>{t('favorite.no_more')}</Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => {
          const cardMain = (
            <>
              {item.cover ? (
                <AppImage source={{ uri: item.cover }} style={styles.coverImg} resizeMode="cover" />
              ) : (
                <View style={styles.coverPlaceholder}>
                  <Star size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />
                </View>
              )}
              <View style={styles.cardInfo}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.cardMeta}>
                  {typeLabel(item.targetType)} · {t('favorite.collected_at')} {item.createdAt}
                </Text>
              </View>
            </>
          )
          return (
            <View style={styles.card} testID={`favorite-card-${item.id}`}>
              {onPressItem ? (
                <Tappable
                  accessibilityRole="button"
                  style={styles.cardMain}
                  onPress={() => onPressItem(item)}
                  testID={`favorite-open-${item.id}`}
                >
                  {cardMain}
                </Tappable>
              ) : (
                <View style={styles.cardMain}>{cardMain}</View>
              )}
              <Button
                variant="outline"
                size="sm"
                onPress={() => onDelete(item)}
                style={styles.deleteBtn}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                testID={`favorite-delete-${item.id}`}
              >
                <Text style={styles.deleteBtnText}>{t('favorites.remove')}</Text>
              </Button>
            </View>
          )
        }}
      />
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    heroWrap: {
      marginBottom: rnSpacing.sm,
    },
    tabsSwitch: {
      marginBottom: rnSpacing.sm,
    },
    listBody: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    separator: { height: rnSpacingFor.cardGap },
    footer: { alignItems: 'center', paddingVertical: rnSpacing.lg },
    footerText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    card: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      padding: rnSpacingFor.cardPad,
    },
    cardMain: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
    },
    coverImg: {
      width: 64,
      height: 64,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.surface.muted,
    },
    coverPlaceholder: {
      width: 64,
      height: 64,
      borderRadius: rnRadiusFor.panel,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    coverEmoji: { fontSize: GLYPH_BOX_SIZES.md, lineHeight: GLYPH_BOX_SIZES.md },
    cardInfo: { flex: 1, marginLeft: rnSpacing.md },
    cardTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardMeta: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    deleteBtn: {
      paddingHorizontal: rnSpacing.md,
    },
    deleteBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
