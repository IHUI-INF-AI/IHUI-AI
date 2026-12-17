// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'

import { useMemo } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { LiveScreenItem, LiveScreenProps } from '../../types'
import { EmptyState, PressableCard, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { badgeBox, Loading, Refreshable, badgeTextStyle } from '@ihui/ui-native'
/** 直播屏/Props 类型 re-export(单一来源 @ihui/types) */
export type { LiveScreenItem, LiveScreenProps }

type LiveStatusKey = 'live.ongoing' | 'live.upcoming' | 'live.ended'

function statusKey(item: LiveScreenItem): LiveStatusKey {
  if (item.isLive) return 'live.ongoing'
  if (new Date(item.startTime).getTime() > Date.now()) return 'live.upcoming'
  return 'live.ended'
}

function statusColor(key: LiveStatusKey, tk: AppThemeTokens): string {
  if (key === 'live.ongoing') return tk.danger.DEFAULT
  if (key === 'live.upcoming') return tk.warning.amber
  return tk.text.secondary
}

/**
 * 直播屏共享组件 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header(返回 + 标题)+ 错误提示(可选)+ loading 态
 * + 直播卡片列表(标题 + 状态徽章 + 讲师 + 开始时间 + 观看人数,可点击)
 * + 下拉刷新 + 空态。状态判断:isLive→ongoing,startTime>now→upcoming,else→ended。
 * 平台特定(导航 / API 调用 / 日期格式化)由 wrapper 通过 props 注入。
 */
export function LiveScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  onLoadMore,
  hasMore = true,
  loadingMore = false,
  onPressItem,
  onBack,
  colorScheme = 'light',
  contentBottomPadding = 16,
}: LiveScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const showError: boolean = error !== '' && items.length === 0
  const canLoadMore = Boolean(onLoadMore) && hasMore && !loading && !loadingMore && !showError

  return (
    <PageShell
      style={styles.container}
      title={t('live.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('live.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="live-hero"
      />
      {showError ? <Text style={styles.errorText}>{error}</Text> : null}

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : (
        <FlatList<LiveScreenItem>
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.listBody, { paddingBottom: contentBottomPadding }]}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReached={canLoadMore ? onLoadMore : undefined}
          onEndReachedThreshold={0.2}
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoading}>
                <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
              </View>
            ) : null
          }
          ListEmptyComponent={
            showError ? null : <EmptyState title={t('live.empty')} colorScheme={colorScheme} />
          }
          renderItem={({ item }) => {
            const key = statusKey(item)
            return (
              <PressableCard
                accessibilityRole="button"
                style={[styles.card, { backgroundColor: 'transparent' }]}
                onPress={() => onPressItem(item.id)}
                colorScheme={colorScheme}
              >
                <View style={styles.titleRow}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: statusColor(key, tk) }]}>
                    <Text style={styles.badgeText}>{t(key)}</Text>
                  </View>
                </View>
                {item.lecturerName ? (
                  <Text style={styles.lecturer}>
                    {t('live.lecturer')}: {item.lecturerName}
                  </Text>
                ) : null}
                <View style={styles.metaRow}>
                  <Text style={styles.meta}>
                    {t('live.startTime')}: {item.startTime}
                  </Text>
                  <Text style={styles.meta}>
                    {t('live.viewerCount', { count: item.viewCount })}
                  </Text>
                </View>
              </PressableCard>
            )
          }}
        />
      )}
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
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    errorText: {
      paddingHorizontal: rnSpacing.lg,
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    listBody: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    separator: { height: rnSpacingFor.cardGap },
    card: {
      padding: rnSpacingFor.cardPad,
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.subtle,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    badge: {
      ...badgeBox,
    },
    badgeText: {
      ...badgeTextStyle,
      color: tk.surface.light,
    },
    lecturer: {
      marginTop: rnSpacing['xs-loose'],
      fontSize: rnType.body.size,
      color: tk.text.medium,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
    },
    meta: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    footerLoading: { paddingVertical: rnSpacing.md, alignItems: 'center' },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
