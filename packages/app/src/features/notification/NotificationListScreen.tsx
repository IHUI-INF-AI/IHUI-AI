// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useRef, useState, type ReactNode } from 'react'
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import {
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'

import { formatNotificationTime } from '@ihui/shared/utils/date-utils'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { NotificationCard, createCardStyles } from '../../components/NotificationCard'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import type {
  NotificationListItem,
  NotificationListScreenProps,
  NotificationType,
} from '../../types'
import { PageShell } from '../../components/PageShell'
import { CategoryMenu } from '../../components/category/CategoryMenu'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'
import { SearchInput } from '../../components/SearchInput'
import { ScrollJumpButton } from '../../components/ScrollJumpButton'

import { Button, Refreshable, Tappable } from '@ihui/ui-native'
/**
 * 通知列表共享屏 — props 注入式跨端组件
 *
 * 平台无关:只负责渲染列表 UI + 下拉刷新 + 通知卡片渲染。
 * 平台特定(导航 / API 调用)由 wrapper 通过 props 注入。
 */

export function NotificationListScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  onPressItem,
  onBack,
  colorScheme = 'light',
  partition = 'active',
  onPartitionChange,
  onArchive,
  onRestore,
  rowStatus,
  hideHeader,
  tabs,
  activeTab,
  onTabChange,
  views,
  activeView = 'list',
  onViewChange,
  groupUnread,
  unreadOnly,
  onUnreadOnlyChange,
  unreadCount,
  onMarkAllRead,
  markingAllRead,
  hasMore,
  loadingMore,
  onLoadMore,
  unreadTitle,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  renderIcon,
  searchQuery = '',
  onSearchChange,
  searchPlaceholder,
}: NotificationListScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const cardStyles = useMemo(() => createCardStyles(tk), [tk])
  const autoLoadAtRef = useRef(0)
  const scrollRef = useRef<ScrollView>(null)
  const [showBackTop, setShowBackTop] = useState(false)
  const isArchivedView = partition === 'archived'
  const isTimeline = activeView === 'timeline'
  // 「需要了解」分节只在 active 分区生效:archived 分区的组织维度是"何时收走的",未读只是行属性。
  const showUnreadSection = groupUnread === true && !isArchivedView
  const unreadItems = showUnreadSection ? items.filter((item) => !item.read) : []
  const readItems = showUnreadSection ? items.filter((item) => item.read) : items

  const typeLabel = (type: NotificationType) => {
    switch (type) {
      case 'order':
        return t('notificationList.type.order')
      case 'course':
        return t('notificationList.type.course')
      case 'social':
        return t('notificationList.type.social')
      case 'project':
        return t('notificationList.type.project')
      case 'comment':
        return t('notificationList.type.comment')
      case 'mention':
        return t('notificationList.type.mention')
      case 'follow':
        return t('notificationList.type.follow')
      case 'system':
        return t('notificationList.type.system')
      default:
        return t('notificationList.type.system')
    }
  }

  const rowOf = (item: NotificationListItem): ReactNode => {
    const st = rowStatus?.[item.id]
    return (
      <NotificationCard
        key={item.id}
        item={item}
        typeLabel={typeLabel}
        icon={renderIcon?.(item)}
        onPress={onPressItem}
        styles={cardStyles}
        actionLabel={t(isArchivedView ? 'notificationList.restore' : 'notificationList.hide')}
        actionPending={st?.pending === true}
        onAction={() => (isArchivedView ? onRestore?.(item) : onArchive?.(item))}
        statusText={st?.text}
        statusTone={st?.tone}
      />
    )
  }

  // 时间线:左侧竖轨 + 圆点(未读取 danger 主档,与卡片未读点同源),右侧时间/标题/内容/操作。
  const timelineRowOf = (item: NotificationListItem): ReactNode => {
    const st = rowStatus?.[item.id]
    return (
      <View key={item.id} style={styles.tlRow}>
        <View style={styles.tlRail}>
          <View style={[styles.tlDot, !item.read && styles.tlDotUnread]} />
        </View>
        <View style={styles.tlBody}>
          <Tappable
            accessibilityRole="button"
            accessibilityLabel={item.title}
            disabled={!onPressItem}
            onPress={() => onPressItem?.(item)}
          >
            <Text style={styles.tlMeta}>{formatNotificationTime(item.createdAt)}</Text>
            <Text style={styles.tlTitle}>{item.title}</Text>
            {item.content ? <Text style={styles.tlContent}>{item.content}</Text> : null}
          </Tappable>
          {st?.text ? (
            <Text
              style={[cardStyles.status, st.tone === 'destructive' && cardStyles.statusDestructive]}
            >
              {st.text}
            </Text>
          ) : null}
          <Button
            variant="ghost"
            size="xs"
            accessibilityRole="button"
            accessibilityLabel={t(
              isArchivedView ? 'notificationList.restore' : 'notificationList.hide',
            )}
            style={styles.tlAction}
            disabled={st?.pending === true}
            onPress={() => (isArchivedView ? onRestore?.(item) : onArchive?.(item))}
          >
            <Text style={cardStyles.actionText}>
              {t(isArchivedView ? 'notificationList.restore' : 'notificationList.hide')}
            </Text>
          </Button>
        </View>
      </View>
    )
  }

  return (
    <PageShell
      style={[styles.container, hideHeader && styles.containerBare]}
      hideHeader={hideHeader}
      title={t('notificationList.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {/* D195 分区开关:隐藏必须可撤销,所以「返回动态 / 已归档」常驻在同一屏面上。 */}
      {onPartitionChange ? (
        <SegmentedTabs
          items={[
            { id: 'active', label: t('notificationList.viewActive') },
            { id: 'archived', label: t('notificationList.archived') },
          ]}
          value={partition}
          onChange={(id) => onPartitionChange(id as 'active' | 'archived')}
          colorScheme={colorScheme}
          style={styles.partitionTabs}
        />
      ) : null}

      {onUnreadOnlyChange ||
      onMarkAllRead ||
      (tabs && tabs.length > 0) ||
      (views && views.length > 0) ? (
        <View style={styles.filterRow}>
          {onUnreadOnlyChange ? (
            <Button
              variant={unreadOnly ? 'default' : 'outline'}
              size="xs"
              accessibilityRole="button"
              accessibilityState={{ selected: unreadOnly === true }}
              onPress={() => onUnreadOnlyChange(!unreadOnly)}
              testID="notification-unread-only"
            >
              {t('notificationList.unreadOnly')}
            </Button>
          ) : null}
          {tabs && tabs.length > 0 ? (
            <CategoryMenu
              items={tabs.map((tab) => ({ id: tab.value, label: tab.label }))}
              selectedId={activeTab ?? ''}
              onSelect={(v) => onTabChange?.(v)}
              colorScheme={colorScheme}
              testID="notification-tabs-filter"
            />
          ) : null}
          {views && views.length > 0 ? (
            <CategoryMenu
              items={views.map((view) => ({ id: view.value, label: view.label }))}
              selectedId={activeView}
              onSelect={(v) => onViewChange?.(v as 'list' | 'timeline')}
              colorScheme={colorScheme}
              testID="notification-views-filter"
            />
          ) : null}
          {onMarkAllRead ? (
            <Button
              variant="outline"
              size="xs"
              accessibilityRole="button"
              disabled={markingAllRead === true || unreadCount === 0}
              loading={markingAllRead === true}
              onPress={onMarkAllRead}
              testID="notification-mark-all-read"
            >
              {t('notificationList.markAllRead')}
            </Button>
          ) : null}
        </View>
      ) : null}

      {onSearchChange ? (
        <SearchInput
          value={searchQuery}
          onChangeText={onSearchChange}
          placeholder={searchPlaceholder || t('common.search')}
          accessibilityLabel={searchPlaceholder || t('common.search')}
          colorScheme={colorScheme}
          maxLength={100}
          testID="notification-search"
        />
      ) : null}

      <ErrorToast message={error} />

      {/*
        2026-12-15 真机 v160/v161:进消息页后列表顶部中央长期挂着「白色圆盘 + 中心灰点」,
        压在第一条通知的时间戳上,五秒后仍在(滚动才见它开始淡出)—— 那是 Android
        SwipeRefreshLayout 的转圈指示器卡在半收状态。
        根因:此前骨架与列表是三元互斥(loading ? Skeleton : ScrollView),骨架换成 ScrollView 的
        那一刻连带重挂 RefreshControl,circle 的收回动画被父级重排打断,就停在屏上。
        改为 ScrollView 常驻(骨架作为它的子内容),刷新控件只挂载一次,不再随加载态重建。
      */}
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.listBody}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
          const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent
          if (!layoutMeasurement || !contentOffset || !contentSize) return
          setShowBackTop(contentOffset.y > 420)
          if (!hasMore || loadingMore || !onLoadMore) return
          if (layoutMeasurement.height + contentOffset.y < contentSize.height - 160) return
          const now = Date.now()
          if (now - autoLoadAtRef.current < 800) return
          autoLoadAtRef.current = now
          onLoadMore()
        }}
        scrollEventThrottle={16}
      >
        {loading && items.length === 0 ? (
          <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
        ) : items.length === 0 ? (
          <EmptyState
            title={
              emptyTitle ||
              t(isArchivedView ? 'notificationList.emptyArchived' : 'notificationList.empty')
            }
            icon={emptyIcon}
            desc={emptyDescription}
            colorScheme={colorScheme}
          />
        ) : isTimeline ? (
          items.map(timelineRowOf)
        ) : showUnreadSection ? (
          <View>
            {unreadItems.length > 0 ? (
              <View>
                <Text style={styles.sectionLabel} testID="notification-unread-header">
                  {unreadTitle || t('notificationList.unreadTitle')}
                </Text>
                {unreadItems.map(rowOf)}
              </View>
            ) : null}
            {readItems.length > 0 ? (
              <View>
                <Text style={styles.sectionLabel} testID="notification-read-header">
                  {t('notificationList.readTitle')}
                </Text>
                {readItems.map(rowOf)}
              </View>
            ) : null}
          </View>
        ) : (
          items.map(rowOf)
        )}
        {hasMore && onLoadMore ? (
          <View style={styles.loadMoreWrap}>
            <Button
              variant="outline"
              size="default"
              loading={loadingMore === true}
              accessibilityRole="button"
              onPress={onLoadMore}
              testID="notification-load-more"
            >
              {t('common.loadMore')}
            </Button>
          </View>
        ) : null}
      </ScrollView>
      {showBackTop ? (
        <ScrollJumpButton
          direction="top"
          onPress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
          label={t('common.backToTop')}
          colorScheme={colorScheme}
          style={styles.backToTop}
          testID="notification-back-to-top"
        />
      ) : null}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    // 宿主自己画页头时整页底由宿主决定(Web 页面本身白底),屏只出内容,不铺自己的灰底。
    containerBare: { backgroundColor: 'transparent' },
    // RN Web 的 ScrollView 默认按内容收缩(卡片 + 行尾操作被拉成"两个独立块");
    // 显式占满父宽,列表行才能拿到整行宽度。
    // 2026-12-15 真机 v160:此前是 `flexGrow: 0`(收缩到内容高度)。Android 上 ScrollView 一旦
    // 不撑满父级,SwipeRefreshLayout 的 circle 定位就按"内容高度"算,转圈圆盘会被留在列表
    // 顶部可见位置(真机 dump:ReactSwipeRefreshLayout 内 CircleImageView 为 V.ED,压住
    // 第一条通知的时间戳)。改成 flex: 1 与全站其它列表屏一致,圆盘回到屏外隐藏位。
    scroll: { width: '100%', flex: 1 },
    // 横向内边距必须保留:卡片自身没有 marginHorizontal,只留 paddingVertical 会让卡片贴到屏幕左右沿
    listBody: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      width: '100%',
    },
    partitionTabs: { marginBottom: rnSpacing.sm },
    loadMoreWrap: {
      alignItems: 'center',
      paddingVertical: rnSpacing.lg,
    },
    backToTop: {
      position: 'absolute',
      right: rnSpacingFor.pagePadX,
      bottom: rnSpacingFor.pageBottom,
    },
    filterRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginBottom: rnSpacing.sm,
    },
    sectionLabel: {
      paddingHorizontal: rnSpacing['sm-loose'],
      marginTop: rnSpacing.sm,
      marginBottom: rnSpacing.xs,
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    tlRow: { flexDirection: 'row', paddingHorizontal: rnSpacing['sm-loose'] },
    // 时间轴竖轨:结构性线条(不是分隔线),取中性描边档。
    tlRail: {
      width: rnSpacing.xl,
      alignItems: 'flex-start',
      paddingTop: rnSpacing.md,
    },
    tlDot: {
      width: rnSpacing['2xs'] * 4.5,
      height: rnSpacing['2xs'] * 4.5,
      borderRadius: rnRadiusFor.full,
      marginLeft: -rnSpacing['xs-loose'],
      backgroundColor: tk.text.medium,
    },
    tlDotUnread: { backgroundColor: tk.danger.DEFAULT },
    tlBody: {
      flex: 1,
      minWidth: rnSpacing.none,
      paddingLeft: rnSpacing.sm,
      paddingBottom: rnSpacing.lg,
    },
    tlMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    tlTitle: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    tlContent: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.bodySm.size,
      color: tk.text.medium,
    },
    tlAction: {
      alignSelf: 'flex-start',
      marginTop: rnSpacing.xs,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
