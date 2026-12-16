// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import {
  badgeBox,
  cardSurface,
  AppImage,
  Button,
  Refreshable,
  Switch,
  Tappable,
} from '@ihui/ui-native'
import { useMemo } from 'react'
import { View, Text, FlatList, StyleSheet } from 'react-native'
import { Bell } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'
import type { SubscriptionsItem, SubscriptionsScreenProps } from '../../types'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

/** 订阅列表共享屏 — props 注入式跨端组件 */
export type { SubscriptionsItem, SubscriptionsScreenProps }

/** 直播态 → 文案键(与 RN 端 live.ongoing/upcoming/ended 同一份 key) */
const LIVE_STATUS_LABEL: Record<'upcoming' | 'living' | 'ended', string> = {
  living: 'live.ongoing',
  upcoming: 'live.upcoming',
  ended: 'live.ended',
}

export function SubscriptionsScreen({
  t,
  items,
  loading,
  refreshing,
  loadingMore,
  error,
  onRefresh,
  onLoadMore,
  onCancel,
  onBack,
  reminderEnabled,
  onToggleReminder,
  onPressItem,
  onGoDiscover,
  colorScheme = 'light',
  subtitle,
  tabs,
  activeTab,
  onTabChange,
  typeLabelOf,
  askAiLabel,
  onAskAi,
}: SubscriptionsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  // 直播段只认 targetType === 'live'(通用订阅项不进入本段,也不受本段字段影响)
  const liveItems = items.filter((i) => i.targetType === 'live')

  const renderItem = (item: SubscriptionsItem) => {
    if (item.targetType === 'live') {
      const row = (
        <View style={styles.card}>
          {item.coverUrl ? (
            <AppImage source={{ uri: item.coverUrl }} style={styles.liveCover} />
          ) : null}
          <View style={styles.body}>
            <Text style={styles.targetId} numberOfLines={1}>
              {item.title ?? item.targetId}
            </Text>
            {item.anchor ? <Text style={styles.createdAt}>{item.anchor}</Text> : null}
            {item.startTime ? <Text style={styles.createdAt}>{item.startTime}</Text> : null}
            {item.status ? (
              <View
                style={[
                  styles.statusBadge,
                  item.status === 'living'
                    ? styles.statusBadgeLiving
                    : item.status === 'upcoming'
                      ? styles.statusBadgeUpcoming
                      : styles.statusBadgeEnded,
                ]}
              >
                <Text style={styles.statusText}>{t(LIVE_STATUS_LABEL[item.status])}</Text>
              </View>
            ) : null}
          </View>
          <Button
            variant="outline"
            size="sm"
            style={styles.cancelBtn}
            onPress={() => onCancel(item)}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          >
            <Text style={styles.cancelBtnText}>
              {t('memberSubscriptionPage.cancelSubscription')}
            </Text>
          </Button>
        </View>
      )
      // 仅壳注入 onPressItem 时直播行可点(通用形态不被污染)
      return onPressItem ? (
        // 整行可点却没有按压态(2026-11-13)。按压态必须走 Tappable(2026-11-14 修正):
        // 原先写 `style={({pressed}) => ...}`,而 Pressable 被 nativewind 的 cssInterop 注册过,
        // `{...函数}` === `{}` ⇒ 该元素整份内联样式被清空,按压反馈不生效且布局退回默认。
        // Tappable 内部持 pressed、以数组形态交给原生 Pressable,是本仓唯一正解。
        <Tappable onPress={() => onPressItem(item)} accessibilityRole="button">
          {row}
        </Tappable>
      ) : (
        row
      )
    }

    // 非直播项:保持既有通用订阅行形态(缩略 targetType / targetId / createdAt / 取消)
    return (
      <View style={styles.card}>
        <View style={styles.thumb}>
          <Text style={styles.thumbText}>{typeLabelOf ? typeLabelOf(item) : item.targetType}</Text>
        </View>
        <View style={styles.body}>
          <Text style={styles.targetId} numberOfLines={1}>
            {item.targetId}
          </Text>
          <Text style={styles.createdAt}>{item.createdAt}</Text>
        </View>
        <Button
          variant="outline"
          size="sm"
          style={styles.cancelBtn}
          onPress={() => onCancel(item)}
          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
        >
          <Text style={styles.cancelBtnText}>{t('memberSubscriptionPage.cancelSubscription')}</Text>
        </Button>
      </View>
    )
  }

  return (
    <PageShell
      style={styles.container}
      header={
        onBack ? (
          <PageShell.Header>
            <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
            <Text style={styles.title}>{t('subscriptions.title')}</Text>
          </PageShell.Header>
        ) : null
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('subscriptions.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="subscriptions-hero"
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

      {tabs && tabs.length > 0 ? (
        // 页签:调用方给几档就是几档互斥视图 —— 走唯一分段页签组件,不再自带一套横滑胶囊
        <SegmentedTabs
          items={tabs.map((tab) => ({ id: tab.key, label: tab.label }))}
          value={activeTab ?? ''}
          onChange={(id) => onTabChange?.(id)}
          colorScheme={colorScheme}
          style={styles.tabsRow}
          testID="subscriptions-tab-switch"
        />
      ) : null}

      {liveItems.length > 0 ? (
        <View style={styles.liveSection}>
          <View style={styles.liveCountRow}>
            <Text style={styles.liveCountText}>{t('live.subscribe.count')}</Text>
            <Text style={styles.liveCountNum}>{liveItems.length}</Text>
            <Text style={styles.liveCountText}>{t('live.subscribe.unit')}</Text>
          </View>
          {onToggleReminder ? (
            <View style={styles.reminderCard}>
              <View style={styles.reminderBody}>
                <Text style={styles.reminderTitle}>{t('live.subscribe.reminder')}</Text>
                <Text style={styles.reminderDesc}>{t('live.subscribe.reminderDesc')}</Text>
              </View>
              <Switch checked={reminderEnabled ?? false} onCheckedChange={onToggleReminder} />
            </View>
          ) : null}
        </View>
      ) : null}

      <FlatList<SubscriptionsItem>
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
              icon={<Bell size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
              title={t('subscriptions.empty')}
              actionLabel={onGoDiscover ? t('live.subscribe.discover') : undefined}
              onAction={onGoDiscover}
              askAiLabel={askAiLabel}
              onAskAi={onAskAi}
              colorScheme={colorScheme}
            />
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footer}>
              <Text style={styles.muted}>{t('common.loading')}</Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => renderItem(item)}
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
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    subtitle: {
      paddingBottom: rnSpacing.xs,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    /* 页签:外观由 SegmentedTabs 自带,这里只留外层位置 */
    tabsRow: {
      marginTop: rnSpacing.xs,
    },
    listBody: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    separator: { height: rnSpacingFor.cardGap },
    muted: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    footer: { alignItems: 'center', paddingVertical: rnSpacing.lg },
    card: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      padding: rnSpacingFor.cardPad,
    },
    thumb: {
      width: 40,
      height: 40,
      borderRadius: rnRadiusFor.panel,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    thumbText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.DEFAULT,
    },
    body: { marginLeft: rnSpacing.md, flex: 1 },
    targetId: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    createdAt: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    cancelBtn: {
      paddingHorizontal: rnSpacing.md,
    },
    cancelBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    // ── 直播订阅段(新增;既有样式键不动) ──
    liveSection: {
      paddingTop: rnSpacing.md,
      gap: rnSpacing.md,
    },
    liveCountRow: { flexDirection: 'row', alignItems: 'baseline', gap: rnSpacing.sm },
    liveCountText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    liveCountNum: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    reminderCard: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: rnSpacing.md,
    },
    reminderBody: { flex: 1, gap: rnSpacing.xs },
    reminderTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    reminderDesc: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    liveCover: {
      width: 56,
      height: 56,
      marginRight: rnSpacing.md,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
    },
    statusBadge: {
      ...badgeBox,
      alignSelf: 'flex-start',
      marginTop: rnSpacing.sm,
    },
    statusBadgeLiving: { backgroundColor: tk.danger.light },
    statusBadgeUpcoming: { backgroundColor: tk.warning.light },
    statusBadgeEnded: { backgroundColor: tk.surface.muted },
    statusText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
