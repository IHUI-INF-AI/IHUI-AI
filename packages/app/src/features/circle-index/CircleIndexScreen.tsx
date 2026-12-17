// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native'
import { MessageSquare, Plus, Users } from 'lucide-react-native'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import {
  Button,
  badgeBox,
  cardSurfaceRaised,
  AppImage,
  Loading,
  Refreshable,
} from '@ihui/ui-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { CircleListItem, CircleListScreenProps } from '../../types'

import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

/** 圈子广场/Props 类型 re-export(单一来源 @ihui/types) */
export type { CircleListItem, CircleListScreenProps }

/**
 * 圈子广场共享屏 — props 注入式跨端组件。
 *
 * 业务对象与 web /circles 严格同口径:列表是 **圈子(group)** 卡,不是帖子卡;
 * 数据源 /api/circles 的 name/description/coverImage/memberCount/postCount。
 * 平台特定(取数 / 导航 / 建帖)全部由宿主注入,屏内不碰任何平台 API。
 */
export function CircleIndexScreen({
  t,
  title,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  onRetry = onRefresh,
  onPressItem,
  onCreatePost,
  onBack,
  colorScheme = 'light',
  hideHeader = false,
  numColumns = 2,
  hideFab = false,
  onEndReached,
  loadingMore = false,
  noMore = false,
  contentBottomPadding = rnSpacing['3xl'],
}: CircleListScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const showSkeleton = loading && items.length === 0
  const showError = !loading && error.length > 0 && items.length === 0
  const cols = Math.max(1, numColumns)
  const cellWidth = cols === 3 ? '32%' : cols === 2 ? '49%' : '100%'

  const renderCard = (item: CircleListItem) => (
    <Pressable
      onPress={() => onPressItem(item)}
      accessibilityRole="button"
      accessibilityLabel={item.name}
      style={styles.cellFill}
    >
      {({ pressed }) => (
        <View style={[styles.card, pressed ? styles.cardPressed : null]}>
          <View style={styles.cover}>
            {item.coverImage ? (
              <AppImage source={{ uri: item.coverImage }} style={styles.coverImage} />
            ) : (
              <View style={styles.coverFallback}>
                <Users size={ICON_SIZES['3xl']} color={tk.brand.DEFAULT} />
              </View>
            )}
          </View>
          <View style={styles.cardBody}>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={1}>
                {item.name}
              </Text>
              {item.isJoined ? (
                <View style={styles.joinedBadge}>
                  <Text style={styles.joinedText}>{t('circle.index.followed')}</Text>
                </View>
              ) : null}
            </View>
            {item.description ? (
              <Text style={styles.description} numberOfLines={2}>
                {item.description}
              </Text>
            ) : null}
            <View style={styles.stats}>
              <View style={styles.stat}>
                <Users size={ICON_SIZES.sm} color={tk.text.secondary} />
                <Text style={styles.statText}>
                  {t('circleList.members', { count: item.memberCount })}
                </Text>
              </View>
              <View style={styles.stat}>
                <MessageSquare size={ICON_SIZES.sm} color={tk.text.secondary} />
                <Text style={styles.statText}>
                  {t('circleList.posts', { count: item.postCount })}
                </Text>
              </View>
            </View>
          </View>
        </View>
      )}
    </Pressable>
  )

  return (
    <PageShell
      style={styles.container}
      header={
        !hideHeader ? (
          <PageShell.Header>
            <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
            <Text style={styles.title}>{title}</Text>
          </PageShell.Header>
        ) : null
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('circle.index.followed')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="circle-index-hero"
      />
      {showSkeleton ? (
        <ScreenSkeleton variant="grid" count={6} colorScheme={colorScheme} />
      ) : showError ? (
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('circle.index.retry')}
          colorScheme={colorScheme}
        />
      ) : (
        <ScrollView
          contentContainerStyle={[styles.listContent, { paddingBottom: contentBottomPadding }]}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
          onScroll={
            onEndReached
              ? (e: NativeSyntheticEvent<NativeScrollEvent>) => {
                  const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent
                  if (loadingMore || noMore) return
                  if (contentOffset.y + layoutMeasurement.height >= contentSize.height - 48) {
                    onEndReached()
                  }
                }
              : undefined
          }
          scrollEventThrottle={16}
        >
          {items.length === 0 ? (
            <EmptyState
              icon={<Users size={ICON_SIZES['4xl']} color={tk.text.secondary} />}
              title={t('circle.empty')}
              actionLabel={t('circle.index.goPublish')}
              onAction={onCreatePost}
              colorScheme={colorScheme}
            />
          ) : (
            <View style={styles.grid}>
              {items.map((item) => (
                <View key={item.id} style={[styles.gridCell, { width: cellWidth }]}>
                  {renderCard(item)}
                </View>
              ))}
            </View>
          )}
          {loadingMore ? (
            <View style={styles.footer}>
              <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
              <Text style={styles.footerText}>{t('circle.index.loading')}</Text>
            </View>
          ) : noMore && items.length > 0 ? (
            <View style={styles.footer}>
              <Text style={styles.footerText}>{t('common.noMore')}</Text>
            </View>
          ) : null}
        </ScrollView>
      )}
      {hideFab ? null : (
        <Button
          variant="default"
          size="icon-xl"
          onPress={onCreatePost}

          accessibilityLabel={t('circle.index.goPublish')}
          style={styles.fab}
          pressedStyle={styles.fabPressed}
        >
          <Plus size={ICON_SIZES['2xl']} color={tk.brand.ctaForeground} />
        </Button>
      )}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    listContent: {
      paddingTop: rnSpacingFor.pagePadTop,
      flexGrow: 1,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: rnSpacing.sm,
    },
    gridCell: {
      // 宽度由 numColumns 内联注入(32%/49%/100%)
    },
    cellFill: {
      width: '100%',
    },
    card: {
      ...cardSurfaceRaised(tk),
      width: '100%',
      marginBottom: rnSpacing.sm,
      overflow: 'hidden',
      borderWidth: STROKE_WIDTH.hairline,
    },
    cardPressed: {
      opacity: 0.6,
    },
    cover: {
      height: rnSpacing['4xl'],
      backgroundColor: tk.surface.card,
    },
    coverImage: {
      width: '100%',
      height: '100%',
    },
    coverFallback: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardBody: {
      padding: rnSpacing.sm,
      gap: rnSpacing.xs,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    name: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    joinedBadge: {
      ...badgeBox,
      backgroundColor: tk.surface.card,
    },
    joinedText: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    description: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    stats: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.xs,
    },
    stat: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    statText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing.lg,
    },
    footerText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    // button-exempt: 悬浮发布主按钮保留 56 品牌圆钮几何
    fab: {
      position: 'absolute',
      right: rnSpacing.lg,
      bottom: rnSpacing['2xl'],
      width: rnSpacing['3xl'],
      height: rnSpacing['3xl'],
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
      color: tk.brand.ctaForeground,
      alignItems: 'center',
      justifyContent: 'center',
    },
    fabPressed: {
      opacity: 0.6,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
