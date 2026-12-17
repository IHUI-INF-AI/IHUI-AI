// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { scaleText } from '../../hooks/scaled-text'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { Bell, Pin, PinOff, Settings, Trash2 } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { NotificationCard, createCardStyles } from '../../components/NotificationCard'
import { SearchInput } from '../../components/SearchInput'
import type {
  MessageCenterItem,
  MessageConversationItem,
  MessageCenterScreenProps,
  MessageTab,
} from '../../types'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { SectionHeader } from '../../components/SectionHeader'
import { badgeTextStyle, cardSurface, AppImage, Button, Tappable } from '@ihui/ui-native'
import { assertRequiredPort } from '../../host/ports'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

/** 消息中心 Tab/Item/Props 类型 re-export(单一来源 @ihui/types) */
export type { MessageCenterItem, MessageConversationItem, MessageCenterScreenProps, MessageTab }

const TABS: MessageTab[] = ['system', 'order', 'course', 'social']

/**
 * 消息中心共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header(返回 + 标题 + 设置入口)+ 通知横幅 + 搜索条
 * + tab 切换栏(可配置,默认回落四档)+ 会话区块 + 消息卡片列表 + 下拉刷新 + 加载更多。
 * 平台特定(导航 / API 调用 / tab 切换拉取 / 搜索过滤)由 wrapper 通过 props 注入。
 * 所有新增 UI 都只在对应 prop 传入时渲染 ⇒ 不传新 props 时与旧版逐字同形。
 */
export function MessageCenterScreen({
  t,
  items,
  activeTab,
  onSelectTab,
  loading,
  error,
  onPressItem,
  conversations,
  onPressConversation,
  onTogglePin,
  onBack,
  colorScheme = 'light',
  tabs,
  conversationsTab,
  search,
  onPressSettings,
  notification,
  onMarkRead,
  onDeleteConversation,
  renderTabBody,
  hasMore,
  loadingMore,
  onLoadMore,
  emptyText,
  onToast,
}: MessageCenterScreenProps) {
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const cardStyles = useMemo(() => createCardStyles(tk), [tk])

  /** tab 配置:平台注入优先;不传时回落四档默认 tab(文案仍取 i18n,与旧版一致) */
  const tabList: { key: string; label: string; unread?: number }[] =
    tabs ?? TABS.map((key) => ({ key, label: t(`messageCenter.type.${key}`) }))
  /** 会话区块:未指定 conversationsTab 时保持旧行为(所有 tab 都渲染) */
  const showConversations = conversationsTab === undefined || conversationsTab === activeTab
  /** 自定义 tab 体(如私信);返回 null/undefined 时走默认会话 + 消息列表 */
  const customBody = renderTabBody ? renderTabBody(activeTab) : null
  const hasCustomBody = customBody !== null && customBody !== undefined

  const typeLabel = (type: MessageTab) => {
    switch (type) {
      case 'system':
        return t('messageCenter.type.system')
      case 'order':
        return t('messageCenter.type.order')
      case 'course':
        return t('messageCenter.type.course')
      case 'social':
        return t('messageCenter.type.social')
      default:
        return t('messageCenter.type.system')
    }
  }

  /**
   * 置顶按钮的无障碍名称(动作语义,与 web conversation-list 同形:
   * 已置顶 → 「取消置顶」,未置顶 → 「置顶」)。messageCenter.pin / messageCenter.unpin
   * 已入 shared 五语言词条;缺键时(旧包/自定义 t)回落中文,不给读屏用户回显裸 key。
   */
  const pinActionLabel = (pinned: boolean | undefined): string => {
    const key = pinned ? 'messageCenter.unpin' : 'messageCenter.pin'
    const label = t(key)
    return label === key ? (pinned ? '取消置顶' : '置顶') : label
  }

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('messageCenter.title')}</Text>
          {onPressSettings ? (
            <Tappable
              style={styles.headerAction}
              onPress={onPressSettings}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={t('messageCenter.settings')}
            >
              <Settings size={ICON_SIZES['3xl']} color={tk.text.medium} strokeWidth={2} />
            </Tappable>
          ) : null}
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('messageCenter.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="message-center-hero"
      />
      {/* 通知横幅(小程序 NavBar notification 插槽同形):有文案才渲染,可点则整条可点 */}
      {notification ? (
        notification.onPress ? (
          <Tappable
            style={styles.banner}
            onPress={notification.onPress}
            accessibilityRole="button"
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          >
            <Bell size={ICON_SIZES.md} color={tk.text.secondary} />
            <Text style={styles.bannerText} numberOfLines={2}>
              {notification.text}
            </Text>
          </Tappable>
        ) : (
          <View style={styles.banner}>
            <Bell size={ICON_SIZES.md} color={tk.text.secondary} />
            <Text style={styles.bannerText} numberOfLines={2}>
              {notification.text}
            </Text>
          </View>
        )
      ) : null}

      {/* 搜索条(平台负责过滤;共享屏不 fetch) */}
      {search ? (
        <View style={styles.searchWrap}>
          <SearchInput
            value={search.value}
            onChangeText={search.onChangeText}
            placeholder={search.placeholder ?? t('messageCenter.searchPh')}
            voiceEnabled={false}
            colorScheme={colorScheme}
          />
        </View>
      ) : null}

      {/* 消息分类切换走全仓唯一分段页签(未读数走 item.count 徽章,不再自画胶囊) */}
      <SegmentedTabs
        testID="message-center-tab-switch"
        colorScheme={colorScheme}
        value={activeTab}
        onChange={(id) => onSelectTab(id as MessageTab)}
        style={styles.tabsSwitch}
        items={tabList.map((tab) => ({ id: tab.key, label: tab.label, count: tab.unread }))}
      />

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {hasCustomBody ? (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.listBody}>
          {customBody}
        </ScrollView>
      ) : (
        /*
          2026-12-15 真机:此前这里是「loading ? 骨架 : ScrollView」的互斥三元 + 下拉刷新。
          骨架换 ScrollView 的那一刻连带重挂 RefreshControl,Android 的 SwipeRefreshLayout
          会把转圈圆盘(CircleImageView,实测 40dp 白圆 + 中心灰箭头)停在列表顶部可见位置,
          连续四版复现且删缓存重装无效。该屏已有 useRefreshOnFocus 在进入时自动重取,
          下拉手势是冗余能力,故此处只保留滚动容器、不再挂 refreshControl。
        */
        <ScrollView style={styles.scroll} contentContainerStyle={styles.listBody}>
          {loading && items.length === 0 ? (
            <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
          ) : (
            <>
              {/* 会话列表(对齐 Uniapp message 页聊天列表 chatList + handleChatClick) */}
              {showConversations && conversations && conversations.length > 0 ? (
                <View style={styles.convSection}>
                  <SectionHeader
                    accent
                    title={t('messageCenter.conversations')}
                    colorScheme={colorScheme}
                    style={styles.convHeader}
                  />
                  <View style={styles.convCard}>
                    {conversations.map((conv: MessageConversationItem, idx: number) => (
                      <View key={conv.id}>
                        <Tappable
                          style={styles.convItem}
                          onPress={() => onPressConversation?.(conv)}
                          accessibilityRole="button"
                          testID={`conversation-${conv.id}`}
                        >
                          <View style={styles.convAvatarWrap}>
                            {conv.avatar ? (
                              <AppImage source={{ uri: conv.avatar }} style={styles.convAvatar} />
                            ) : (
                              <View style={[styles.convAvatar, styles.convAvatarFallback]}>
                                <Text style={styles.convAvatarText}>
                                  {conv.name.trim().charAt(0).toUpperCase() || '?'}
                                </Text>
                              </View>
                            )}
                            {conv.unread && conv.unread > 0 ? (
                              <View style={[styles.badge, styles.convUnread]}>
                                <Text style={styles.badgeText}>
                                  {conv.unread > 99 ? '99+' : conv.unread}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <View style={styles.convContent}>
                            <View style={styles.convHeaderRow}>
                              <Text style={styles.convName} numberOfLines={1}>
                                {conv.name}
                              </Text>
                              {conv.time ? (
                                <Text
                                  style={[styles.convTime, scaleText(styles.convTime)]}
                                  allowFontScaling={false}
                                >
                                  {conv.time}
                                </Text>
                              ) : null}
                            </View>
                            {conv.lastMessage ? (
                              <Text style={styles.convPreview} numberOfLines={1}>
                                {conv.lastMessage}
                              </Text>
                            ) : null}
                          </View>
                          {/* 删除会话(小程序 MessageActions 的 onDelete 同形):回调不传则整颗按钮不渲染 */}
                          {onDeleteConversation ? (
                            <Tappable
                              style={styles.convActionBtn}
                              hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                              accessibilityRole="button"
                              accessibilityLabel={t('messageCenter.deleteConv')}
                              onPress={() => onDeleteConversation(conv)}
                            >
                              <Trash2 size={ICON_SIZES.md} color={tk.text.secondary} />
                            </Tappable>
                          ) : null}
                          {/* 置顶切换(D20 G-11 端内接线):图标即动作,与 web 菜单同形;
                          onTogglePin 不传则整颗按钮不渲染(其它端零影响) */}
                          {onTogglePin ? (
                            <Tappable
                              style={styles.convPinBtn}
                              hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                              accessibilityRole="button"
                              accessibilityLabel={pinActionLabel(conv.pinned)}
                              onPress={() => onTogglePin(conv)}
                            >
                              {conv.pinned ? (
                                <PinOff size={ICON_SIZES.md} color={tk.text.primary} />
                              ) : (
                                <Pin size={ICON_SIZES.md} color={tk.text.secondary} />
                              )}
                            </Tappable>
                          ) : null}
                        </Tappable>
                        {idx < conversations.length - 1 ? (
                          <View style={styles.convDivider} />
                        ) : null}
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
              {items.length === 0 ? (
                <EmptyState
                  title={emptyText ?? t('messageCenter.empty')}
                  colorScheme={colorScheme}
                />
              ) : (
                items.map((item: MessageCenterItem) => (
                  <NotificationCard
                    key={item.id}
                    item={item}
                    typeLabel={typeLabel}
                    onPress={onPressItem}
                    styles={cardStyles}
                    // 「标记已读」只在未读卡片上出现;onMarkRead 不传则整块操作区不渲染
                    actionLabel={onMarkRead && !item.read ? t('messageCenter.markRead') : undefined}
                    onAction={onMarkRead ? () => onMarkRead(item) : undefined}
                  />
                ))
              )}
              {/* 底部加载更多:onLoadMore 不传或 hasMore===false 时不渲染 */}
              {onLoadMore && hasMore !== false && items.length > 0 ? (
                <Button
                  variant="secondary"
                  size="regular"
                  style={[styles.loadMoreBtn, loadingMore === true && styles.loadMoreBtnDisabled]}
                  onPress={onLoadMore}
                  disabled={loadingMore === true}
                >
                  <Text style={styles.loadMoreText}>
                    {loadingMore === true ? t('common.loading') : t('messageCenter.loadMore')}
                  </Text>
                </Button>
              ) : null}
            </>
          )}
        </ScrollView>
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
    headerAction: {
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
      justifyContent: 'center',
    },
    // ── 通知横幅(小程序 NavBar notification 插槽同形) ──
    banner: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginBottom: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
    },
    bannerText: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    searchWrap: { paddingBottom: rnSpacing.sm },
    // 横向 tab 条固定高度，防止横屏时被 flexGrow 压扁；高度只兜住 pill 与上下留白。
    // 分类切换条:外观交给全仓唯一分段页签(未读数由 item.count 走统一徽章)
    tabsSwitch: {
      marginVertical: rnSpacing.xs,
    },
    // 未读徽标唯一形状(tab 与会话头像角标共用;角标只叠加定位)
    badge: {
      minWidth: 16,
      height: 16,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.error.onBg,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: rnSpacing['2xs'],
    },
    badgeText: {
      ...badgeTextStyle,
      color: tk.surface.light,
    },
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    // 2026-12-15 真机:此前 ScrollView 没给 style,按内容高度撑开。Android 的
    // SwipeRefreshLayout 在父级高度不足/不确定时会把转圈圆盘(CircleImageView,40dp 白圆)
    // 停在列表顶部可见位置,压住首条通知的时间戳且五秒不退。显式 flex:1 占满剩余高度后,
    // 圆盘回到屏外隐藏位(与全站其它列表屏一致)。
    scroll: { flex: 1 },
    listBody: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    // ── 会话列表区块(对齐 Uniapp message 页聊天列表) ──
    convSection: { marginBottom: rnSpacing['xs-loose'] },
    convHeader: { marginBottom: rnSpacing.sm },
    convCard: {
      ...cardSurface(tk),
      overflow: 'hidden',
    },
    convDivider: {
      height: 1,
      backgroundColor: tk.stroke.subtle,
    },
    convItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: rnSpacing.md,
      paddingHorizontal: rnSpacing.md,
      gap: rnSpacing.md,
    },
    convAvatarWrap: { position: 'relative' },
    convAvatar: {
      width: rnControlHeight.touch,
      height: rnControlHeight.touch,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
    },
    convAvatarFallback: { alignItems: 'center', justifyContent: 'center' },
    convAvatarText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    convUnread: { position: 'absolute', top: -4, right: -4 },
    convContent: { flex: 1, minWidth: 0 },
    convHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    convName: {
      flex: 1,
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    convTime: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    convPreview: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    convPinBtn: { paddingHorizontal: rnSpacing.xs, justifyContent: 'center' },
    convActionBtn: { paddingHorizontal: rnSpacing.xs, justifyContent: 'center' },
    loadMoreBtn: {
      alignSelf: 'center',
      marginTop: rnSpacing.md,
      paddingHorizontal: rnSpacing.lg,
    },
    loadMoreBtnDisabled: { opacity: 0.5 },
    loadMoreText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
