// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, FlatList, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { FollowScreenProps, FollowTab, FollowUserItem } from '@ihui/types'

import { rnSpacing, rnSpacingFor, rnType, FONT_WEIGHTS, rnRadiusFor, rnRadius } from '@ihui/design-tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { assertRequiredPort } from '../../host/ports'
import { PageShell } from '../../components/PageShell'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'

import { cardSurface, AppImage, Button, Refreshable } from '@ihui/ui-native'
import { avatarInitial } from '@ihui/shared'
/** 关注/粉丝列表/Props 类型 re-export(单一来源 @ihui/types) */
export type { FollowScreenProps, FollowTab, FollowUserItem }

const TABS: FollowTab[] = ['following', 'fans']

/**
 * 关注/粉丝列表共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header(返回 + 标题)+ tabs(following/fans)
 * + 用户卡片列表(Avatar[Image 或首字母占位] + nickname/username + bio + followedAt
 * + 取关按钮[仅 following tab 显示])+ 下拉刷新 + 上拉加载更多。
 * 平台特定(导航 / API 调用 / Alert 确认)由 wrapper 通过 props 注入。
 */
export function FollowScreen({
  t,
  items,
  activeTab,
  onSelectTab,
  loading,
  refreshing,
  loadingMore,
  error,
  onRefresh,
  onLoadMore,
  onUnfollow,
  onBack,
  onRetry,
  colorScheme = 'light',
  onNavigate,
  onToast,
  renderListHeader,
  emptyAction,
  emptyLabel,
  showNoMore = false,
  showTabs = true,
  metaOf,
  renderEmptyExtra,
}: FollowScreenProps & { onRetry?: () => void }) {
  assertRequiredPort('onNavigate', onNavigate)
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const tabLabel = (tab: FollowTab) => {
    return tab === 'following' ? t('follow.following') : t('follow.fans')
  }

  return (
    <PageShell
      style={styles.container}
      title={t('follow.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {showTabs ? (
        <SegmentedTabs
          testID="follow-tab-switch"
          colorScheme={colorScheme}
          value={activeTab}
          onChange={(id) => onSelectTab(id as FollowTab)}
          style={styles.tabsSwitch}
          items={TABS.map((tab) => ({ id: tab, label: tabLabel(tab) }))}
        />
      ) : null}

      {error ? (
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      ) : null}

      <FlatList<FollowUserItem>
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listBody}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        onEndReached={onLoadMore}
        onEndReachedThreshold={0.3}
        ListHeaderComponent={renderListHeader ? () => <>{renderListHeader()}</> : null}
        ListEmptyComponent={
          loading ? (
            <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
          ) : (
            <View style={styles.emptyWrap}>
              <EmptyState title={emptyLabel ?? t('follow.empty')} colorScheme={colorScheme} />
              {emptyAction ? (
                <Button
                  variant="default"
                  className="h-auto px-0"
                  style={styles.emptyAction}
                  onPress={emptyAction.onPress}
                  accessibilityLabel={emptyAction.label}
                >
                  <Text style={styles.emptyActionText}>{emptyAction.label}</Text>
                </Button>
              ) : null}
              {renderEmptyExtra ? renderEmptyExtra() : null}
            </View>
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footer}>
              <Text style={styles.footerText}>{t('common.loading')}</Text>
            </View>
          ) : showNoMore ? (
            <View style={styles.footer}>
              <Text style={styles.footerText}>{t('common.noMore')}</Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => {
          const displayName = item.nickname || item.username
          return (
            <View style={styles.card}>
              <View style={styles.avatar}>
                {item.avatar ? (
                  <AppImage source={{ uri: item.avatar }} style={styles.avatarImg} />
                ) : (
                  <Text style={styles.avatarInitial}>{avatarInitial(displayName)}</Text>
                )}
              </View>
              <View style={styles.cardInfo}>
                <Text style={styles.cardName} numberOfLines={1}>
                  {displayName}
                </Text>
                {item.bio ? (
                  <Text style={styles.cardBio} numberOfLines={1}>
                    {item.bio}
                  </Text>
                ) : null}
                <Text style={styles.cardMeta}>{metaOf ? metaOf(item) : item.followedAt}</Text>
              </View>
              {activeTab === 'following' ? (
                <Button
                  className="h-auto px-0"
                  accessibilityRole="button"
                  onPress={() => onUnfollow(item)}
                  style={styles.unfollowBtn}
                  hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                >
                  <Text style={styles.unfollowBtnText}>{t('follow.unfollow')}</Text>
                </Button>
              ) : null}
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
    tabsSwitch: {
      marginHorizontal: rnSpacing['sm-loose'],
      marginVertical: rnSpacing.sm,
    },
    listBody: {
      paddingHorizontal: rnSpacingFor.pagePadX,
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    separator: { height: 12 },
    footer: { alignItems: 'center', paddingVertical: rnSpacing.lg },
    footerText: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.secondary },
    card: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      padding: rnSpacingFor.cardPad,
    },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: rnRadius['2xl'],
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
      overflow: 'hidden',
    },
    avatarImg: { width: '100%', height: '100%', borderRadius: rnRadius['2xl'] }, // 跟随见方容器:相对式即几何真圆(门 77 量得出等值宽高,不需要标记)保持圆形
    avatarInitial: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    cardInfo: { flex: 1, marginLeft: rnSpacing.md },
    cardName: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardBio: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.secondary },
    cardMeta: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.medium },
    unfollowBtn: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.bg,
    },
    unfollowBtnText: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight, color: tk.text.primary },
    emptyWrap: { alignItems: 'center', paddingVertical: rnSpacing['3xl'] },
    emptyAction: {
      marginTop: rnSpacing.md,
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.card,
      // 2026-11-28:brand.DEFAULT/foreground 自立档 → 强制 cta 成对档(同文件 tabActive 已用 cta)
      backgroundColor: tk.brand.cta,
    },
    emptyActionText: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight, color: tk.brand.ctaForeground },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
