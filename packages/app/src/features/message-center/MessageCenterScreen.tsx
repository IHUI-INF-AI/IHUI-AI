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
import { HeaderIconButton } from '../../components/HeaderIconButton'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { SectionHeader } from '../../components/SectionHeader'
import {
  Avatar,
  cardSurface,
  Button,
  Input,
  Sheet,
  Switch,
  Tappable,
  UnreadCountBadge,
} from '@ihui/ui-native'
import { assertRequiredPort } from '../../host/ports'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'
import { PageShell } from '../../components/PageShell'

/** 消息中心 Tab/Item/Props 类型 re-export(单一来源 @ihui/types) */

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
  onMarkReadConversation,
  conversationMarkReadLabel,
  onBack,
  colorScheme = 'light',
  tabs,
  conversationsTab,
  conversationsTabs,
  search,
  onPressSettings,
  notification,
  onMarkRead,
  onDeleteConversation,
  renderTabBody,
  settingsModal,
  privateChat,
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
  /** 会话区块:未指定 conversationsTab/conversationsTabs 时保持旧行为(所有 tab 都渲染) */
  const showConversations = conversationsTabs
    ? conversationsTabs.includes(activeTab)
    : conversationsTab === undefined || conversationsTab === activeTab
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
    return t(pinned ? 'messageCenter.unpin' : 'messageCenter.pin')
  }

  /** 私信会话整屏(仅平台传入 privateChat 时渲染;其它端零影响) */
  if (privateChat) {
    return (
      <PageShell
        style={styles.container}
        onBack={privateChat.onBack}
        backLabel={t('common.back')}
        title={privateChat.userName}
        colorScheme={colorScheme}
      >
        <View style={styles.chatPage}>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.chatBody}>
            {privateChat.messages.length === 0 ? (
              <EmptyState
                title={privateChat.emptyText ?? t('messageCenter.empty')}
                colorScheme={colorScheme}
              />
            ) : (
              privateChat.messages.map((msg) => (
                <View key={msg.id} style={[styles.chatRow, msg.self ? styles.chatRowSelf : null]}>
                  <View
                    style={[
                      styles.chatBubble,
                      msg.self ? styles.chatBubbleSelf : styles.chatBubbleOther,
                    ]}
                  >
                    <Text style={[styles.chatText, msg.self ? styles.chatBubbleSelfText : null]}>
                      {msg.content}
                    </Text>
                    {msg.createdAt ? (
                      <Text
                        style={[
                          styles.chatTime,
                          msg.self ? styles.chatTimeSelf : null,
                          scaleText(styles.chatTime),
                        ]}
                        allowFontScaling={false}
                      >
                        {msg.createdAt}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </ScrollView>
          <View style={styles.chatInputBar}>
            <Input
              value={privateChat.inputValue}
              onChangeText={privateChat.onInputChange}
              placeholder={privateChat.placeholder}
              style={styles.chatInput}
            />
            <Button
              variant="default"
              size="default"
              disabled={!privateChat.inputValue.trim()}
              onPress={privateChat.onSend}
            >
              {privateChat.sendLabel ?? t('messageCenter.send')}
            </Button>
          </View>
        </View>
      </PageShell>
    )
  }

  return (
    <>
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('common.back')}
        title={t('messageCenter.title')}
        actions={
          onPressSettings ? (
            <HeaderIconButton
              icon={Settings}
              onPress={onPressSettings}
              accessibilityLabel={t('messageCenter.settings')}
              colorScheme={colorScheme}
            />
          ) : null
        }
        colorScheme={colorScheme}
      >
        {/* 通知横幅(小程序 NavBar notification 插槽同形):有文案才渲染,可点则整条可点 */}
        {notification ? (
          notification.onPress ? (
            <Tappable
              style={styles.banner}
              onPress={notification.onPress}
              accessibilityRole="button"
              hitSlop={{ top: rnSpacing.xs, bottom: rnSpacing.xs, left: rnSpacing.xs, right: rnSpacing.xs}}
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

        {/* 消息分类切换走全仓唯一分段页签(未读数走 unreadCount，统一用 UnreadCountBadge) */}
        <SegmentedTabs
          testID="message-center-tab-switch"
          colorScheme={colorScheme}
          value={activeTab}
          onChange={(id) => onSelectTab(id as MessageTab)}
          style={styles.tabsSwitch}
          items={tabList.map((tab) => ({
            id: tab.key,
            label: tab.label,
            unreadCount: tab.unread,
          }))}
        />

        <ErrorToast message={error} />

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
                              <Avatar
                                size={rnControlHeight.touch}
                                name={conv.name}
                                source={conv.avatar ? { uri: conv.avatar } : undefined}
                                textColor={tk.text.primary}
                              />
                              {conv.unread && conv.unread > 0 ? (
                                <UnreadCountBadge
                                  count={conv.unread}
                                  withRing
                                  ringColor={tk.surface.card}
                                  style={styles.convUnread}
                                />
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
                            {/* 会话行「标记已读」:回调不传则不渲染 */}
                            {onMarkReadConversation && conv.unread && conv.unread > 0 ? (
                              <Button
                                variant="secondary"
                                size="default"
                                onPress={() => onMarkReadConversation(conv)}
                              >
                                <Text style={styles.convActionText}>
                                  {conversationMarkReadLabel ?? t('messageCenter.markRead')}
                                </Text>
                              </Button>
                            ) : null}
                            {/* 删除会话(小程序 MessageActions 的 onDelete 同形):回调不传则整颗按钮不渲染 */}
                            {onDeleteConversation ? (
                              <Button
                                variant="icon-muted"
                                size="icon-xs"

                                hitSlop={{ top: rnSpacing['sm-loose'], bottom: rnSpacing['sm-loose'], left: rnSpacing.sm, right: rnSpacing.sm}}

                                accessibilityLabel={t('messageCenter.deleteConv')}
                                onPress={() => onDeleteConversation(conv)}
                              >
                                <Trash2 size={ICON_SIZES.md} color={tk.text.secondary} />
                              </Button>
                            ) : null}
                            {/* 置顶切换(D20 G-11 端内接线):图标即动作,与 web 菜单同形;
                          onTogglePin 不传则整颗按钮不渲染(其它端零影响) */}
                            {onTogglePin ? (
                              <Button
                                variant="icon-muted"
                                size="icon-xs"
                                hitSlop={{ top: rnSpacing['sm-loose'], bottom: rnSpacing['sm-loose'], left: rnSpacing.sm, right: rnSpacing.sm}}
                                accessibilityLabel={pinActionLabel(conv.pinned)}
                                onPress={() => onTogglePin(conv)}
                              >
                                {conv.pinned ? (
                                  <PinOff size={ICON_SIZES.md} color={tk.text.primary} />
                                ) : (
                                  <Pin size={ICON_SIZES.md} color={tk.text.secondary} />
                                )}
                              </Button>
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
                  showConversations && conversations && conversations.length > 0 ? null : (
                    <EmptyState
                      title={emptyText ?? t('messageCenter.empty')}
                      colorScheme={colorScheme}
                    />
                  )
                ) : (
                  items.map((item: MessageCenterItem) => (
                    <NotificationCard
                      key={item.id}
                      item={item}
                      typeLabel={typeLabel}
                      onPress={onPressItem}
                      styles={cardStyles}
                      // 「标记已读」只在未读卡片上出现;onMarkRead 不传则整块操作区不渲染
                      actionLabel={
                        onMarkRead && !item.read ? t('messageCenter.markRead') : undefined
                      }
                      onAction={onMarkRead ? () => onMarkRead(item) : undefined}
                    />
                  ))
                )}
                {/* 底部加载更多:onLoadMore 不传或 hasMore===false 时不渲染 */}
                {onLoadMore && hasMore !== false && items.length > 0 ? (
                  <Button
                    variant="secondary"
                    size="default"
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
      {settingsModal ? (
        <Sheet
          open={settingsModal.visible}
          onOpenChange={(open) => {
            if (!open) settingsModal.onClose()
          }}
          title={settingsModal.title}
          headerAction={
            <Button variant="ghost" size="default" onPress={settingsModal.onClose}>
              <Text style={styles.settingsCloseText}>{settingsModal.closeLabel}</Text>
            </Button>
          }
          colorScheme={colorScheme}
        >
          <View style={styles.settingsBody}>
            {settingsModal.subtitle ? (
              <Text style={styles.settingsSubtitle}>{settingsModal.subtitle}</Text>
            ) : null}
            {settingsModal.items.map((item, idx) => (
              <View
                key={item.key}
                style={[
                  styles.settingsRow,
                  idx < settingsModal.items.length - 1 ? styles.settingsRowGap : null,
                ]}
              >
                <View style={styles.settingsTextWrap}>
                  <Text style={styles.settingsLabel}>{item.label}</Text>
                  {item.desc ? <Text style={styles.settingsDesc}>{item.desc}</Text> : null}
                </View>
                <Switch
                  checked={item.enabled}
                  onCheckedChange={(checked) => settingsModal.onToggle(item.key, checked)}
                />
              </View>
            ))}
          </View>
        </Sheet>
      ) : null}
    </>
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
    // ── 通知横幅(小程序 NavBar notification 插槽同形) ──
    banner: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginBottom: rnSpacingFor.cardGap,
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
    // 未读角标外观走唯一组件 `UnreadCountBadge`，这里只叠加会话头像右上角定位。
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
      backgroundColor: tk.line.divider,
    },
    convItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: rnSpacing.md,
      paddingHorizontal: rnSpacing.md,
      gap: rnSpacing.md,
    },
    convAvatarWrap: { position: 'relative' },
    convUnread: { position: 'absolute', top: -rnSpacing.xs, right: -rnSpacing.xs },
    convContent: { flex: 1, minWidth: rnSpacing.none},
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
    convActionText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    // ── 私信整屏(可选 privateChat;其它端不传零影响) ──
    chatPage: { flex: 1 },
    chatBody: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    chatRow: { flexDirection: 'row' },
    chatRowSelf: { justifyContent: 'flex-end' },
    chatBubble: {
      maxWidth: '78%',
      borderRadius: rnRadiusFor.card,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
    },
    chatBubbleOther: { ...cardSurface(tk) },
    chatBubbleSelf: {
      backgroundColor: tk.brand.cta,
    },
    chatText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    chatBubbleSelfText: {
      color: tk.brand.ctaForeground,
    },
    chatTime: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    chatTimeSelf: { color: tk.brand.ctaForeground, opacity: 0.8 },
    chatInputBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      backgroundColor: tk.surface.bg,
    },
    chatInput: { flex: 1 },
    // ── 通知设置弹层(可选 settingsModal;其它端不传零影响) ──
    settingsBody: { gap: rnSpacingFor.cardGap, paddingBottom: rnSpacing.md },
    settingsSubtitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    settingsCloseText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    settingsRow: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.md,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
    },
    settingsRowGap: { marginBottom: rnSpacing.xs },
    settingsTextWrap: { flex: 1, minWidth: rnSpacing.none},
    settingsLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    settingsDesc: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    loadMoreBtn: {
      alignSelf: 'center',
      marginTop: rnSpacing.md,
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
