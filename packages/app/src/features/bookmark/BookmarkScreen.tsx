// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType, rnRadiusFor } from '@ihui/design-tokens'

import { useMemo } from 'react'
import { View, Text, FlatList, StyleSheet } from 'react-native'
import type { BookmarkItem, BookmarkScreenProps, BookmarkTargetType } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'

import { Button, Tappable, Refreshable } from '@ihui/ui-native'
/**
 * 收藏列表共享屏 — props 注入式跨端组件
 *
 * 平台无关:只负责渲染列表 UI + 下拉刷新 + 删除按钮交互。
 * 平台特定(导航/API 调用)由 wrapper 通过 props 注入。
 */
export function BookmarkScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  onPressItem,
  onRemove,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  onBack,
  colorScheme = 'light',
}: BookmarkScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  /** 触底/底部按钮两处入口共用同一道闸:到底或正在加载中都不再发请求。 */
  const canLoadMore = hasMore && !loadingMore && !!onLoadMore

  const typeLabel = (targetType: BookmarkTargetType) => {
    switch (targetType) {
      case 'course':
        return t('bookmark.type.course')
      case 'article':
        return t('bookmark.type.article')
      case 'post':
        return t('bookmark.type.post')
      case 'note':
        return t('bookmark.type.note')
      default:
        return t('bookmark.type.other')
    }
  }

  return (
    <PageShell
      style={styles.container}
      title={t('bookmark.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : (
        <FlatList<BookmarkItem>
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listBody}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReached={() => {
            if (canLoadMore) onLoadMore!()
          }}
          onEndReachedThreshold={0.3}
          ListEmptyComponent={<EmptyState title={t('bookmark.empty')} colorScheme={colorScheme} />}
          ListFooterComponent={
            loadingMore ? (
              <Text style={styles.loadMoreText}>{t('bookmark.loadingMore')}</Text>
            ) : hasMore ? (
              <Button
                variant="outline"
                className="h-auto px-0"
                style={styles.loadMoreBtn}
                onPress={() => {
                  if (canLoadMore) onLoadMore!()
                }}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              >
                <Text style={styles.loadMoreText}>{t('bookmark.loadMore')}</Text>
              </Button>
            ) : null
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Tappable
                accessibilityRole="button"
                style={styles.cardBody}
                onPress={() => onPressItem(item)}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              >
                <View style={styles.titleRow}>
                  <Text style={styles.cardType}>{typeLabel(item.targetType)}</Text>
                  <Text style={styles.cardTime}>{item.createdAt}</Text>
                </View>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {item.title}
                </Text>
              </Tappable>
              <Tappable
                accessibilityRole="button"
                style={styles.removeBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={() => onRemove(item)}
              >
                <Text style={styles.removeText}>{t('bookmark.remove')}</Text>
              </Tappable>
            </View>
          )}
        />
      )}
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
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    listBody: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: rnSpacingFor.cardPad,
      borderRadius: rnRadiusFor.card,
      borderWidth: 1,
      borderColor: 'transparent',
      marginBottom: rnSpacing.sm,
    },
    cardBody: { flex: 1 },
    titleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: rnSpacing.sm,
    },
    cardType: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.success.deepText,
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
      overflow: 'hidden',
    },
    cardTime: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.medium },
    cardTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    // button-exempt: 浅红底危险次操作(tk.danger.light),与实心红 danger 主危险档区分

    removeBtn: {
      marginLeft: rnSpacing.sm,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.danger.light,
    },
    removeText: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight, color: tk.danger.deepText },
    loadMoreBtn: {
      alignItems: 'center',
      paddingVertical: rnSpacing.md,
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tk.stroke.default,
    },
    loadMoreText: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight, color: tk.text.secondary, textAlign: 'center' },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
