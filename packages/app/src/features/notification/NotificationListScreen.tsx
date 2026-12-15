// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, type ReactNode } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnSpacingFor, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { formatNotificationTime } from '@ihui/shared/utils/date-utils'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { NotificationCard, createCardStyles } from '../../components/NotificationCard'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import type {
  NotificationListItem,
  NotificationListScreenProps,
  NotificationType,
} from '../../types'
import { PageShell } from '../../components/PageShell'

import { cardSurfaceRaised, Button, Tappable, Refreshable } from '@ihui/ui-native'
/**
 * 通知列表共享屏 — props 注入式跨端组件
 *
 * 平台无关:只负责渲染列表 UI + 下拉刷新 + 通知卡片渲染。
 * 平台特定(导航 / API 调用)由 wrapper 通过 props 注入。
 */

export type { NotificationListItem, NotificationListScreenProps, NotificationType }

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
  unreadTitle,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  renderIcon,
}: NotificationListScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const cardStyles = useMemo(() => createCardStyles(tk), [tk])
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
          <Text style={styles.tlMeta}>{formatNotificationTime(item.createdAt)}</Text>
          <Text style={styles.tlTitle}>{item.title}</Text>
          {item.content ? <Text style={styles.tlContent}>{item.content}</Text> : null}
          {st?.text ? (
            <Text
              style={[cardStyles.status, st.tone === 'destructive' && cardStyles.statusDestructive]}
            >
              {st.text}
            </Text>
          ) : null}
          <Button
            className="h-auto px-0"
            accessibilityRole="button"
            accessibilityLabel={t(
              isArchivedView ? 'notificationList.restore' : 'notificationList.hide',
            )}
            style={[styles.tlAction, st?.pending === true && cardStyles.actionDisabled]}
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
        <View style={styles.segment}>
          <Tappable
            accessibilityRole="button"
            style={[styles.segmentItem, !isArchivedView && styles.segmentActive]}
            onPress={() => onPartitionChange('active')}
          >
            <Text style={[styles.segmentText, !isArchivedView && styles.segmentTextActive]}>
              {t('notificationList.viewActive')}
            </Text>
          </Tappable>
          <Tappable
            accessibilityRole="button"
            style={[styles.segmentItem, isArchivedView && styles.segmentActive]}
            onPress={() => onPartitionChange('archived')}
          >
            <Text style={[styles.segmentText, isArchivedView && styles.segmentTextActive]}>
              {t('notificationList.archived')}
            </Text>
          </Tappable>
        </View>
      ) : null}

      {tabs && tabs.length > 0 ? (
        <View style={styles.chipRow}>
          {tabs.map((tab) => (
            <Tappable
              key={tab.value}
              accessibilityRole="button"
              style={[styles.chip, activeTab === tab.value && styles.chipActive]}
              onPress={() => onTabChange?.(tab.value)}
            >
              <Text style={[styles.chipText, activeTab === tab.value && styles.chipTextActive]}>
                {tab.label}
              </Text>
            </Tappable>
          ))}
        </View>
      ) : null}

      {views && views.length > 0 ? (
        <View style={styles.chipRow}>
          {views.map((view) => (
            <Tappable
              key={view.value}
              accessibilityRole="button"
              style={[styles.chip, activeView === view.value && styles.chipActive]}
              onPress={() => onViewChange?.(view.value)}
            >
              <Text style={[styles.chipText, activeView === view.value && styles.chipTextActive]}>
                {view.label}
              </Text>
            </Tappable>
          ))}
        </View>
      ) : null}

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {/*
        2026-12-15 真机 v160/v161:进消息页后列表顶部中央长期挂着「白色圆盘 + 中心灰点」,
        压在第一条通知的时间戳上,五秒后仍在(滚动才见它开始淡出)—— 那是 Android
        SwipeRefreshLayout 的转圈指示器卡在半收状态。
        根因:此前骨架与列表是三元互斥(loading ? Skeleton : ScrollView),骨架换成 ScrollView 的
        那一刻连带重挂 RefreshControl,circle 的收回动画被父级重排打断,就停在屏上。
        改为 ScrollView 常驻(骨架作为它的子内容),刷新控件只挂载一次,不再随加载态重建。
      */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.listBody}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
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
                <Text style={styles.sectionLabel}>
                  {unreadTitle || t('notificationList.unreadTitle')}
                </Text>
                {unreadItems.map(rowOf)}
              </View>
            ) : null}
            {readItems.map(rowOf)}
          </View>
        ) : (
          items.map(rowOf)
        )}
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    // 宿主自己画页头时整页底由宿主决定(Web 页面本身白底),屏只出内容,不铺自己的灰底。
    containerBare: { backgroundColor: 'transparent' },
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
    segment: {
      ...cardSurfaceRaised(tk),
      flexDirection: 'row',
      alignSelf: 'flex-start',
      gap: rnSpacing['2xs'],
      marginHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.sm,
      // 同理:分段器是胶囊,横向内边距掉了胶囊会贴字
      paddingVertical: rnSpacing['2xs'],
      paddingHorizontal: rnSpacing['2xs'],
    },
    segmentItem: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadiusFor.popover,
    },
    segmentActive: {
      backgroundColor: tk.surface.card,
    },
    segmentText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    segmentTextActive: {
      color: tk.text.primary,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    chipRow: {
      ...cardSurfaceRaised(tk),
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignSelf: 'flex-start',
      gap: rnSpacing['2xs'],
      marginHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.sm,
      padding: rnSpacing['2xs'],
    },
    chip: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadiusFor.chip,
    },
    chipActive: { backgroundColor: tk.surface.card },
    chipText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    chipTextActive: { color: tk.text.primary, fontWeight: FONT_WEIGHTS.semibold },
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
      width: 20,
      borderLeftWidth: 1,
      borderLeftColor: tk.stroke.default,
      alignItems: 'flex-start',
      paddingTop: rnSpacing.md,
    },
    tlDot: {
      width: 9,
      height: 9,
      borderRadius: rnRadius.md,
      marginLeft: -5,
      backgroundColor: tk.text.medium,
    },
    tlDotUnread: { backgroundColor: tk.danger.DEFAULT },
    tlBody: {
      flex: 1,
      minWidth: 0,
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
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.card,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
