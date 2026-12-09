// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useMemo, useRef } from 'react'
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { TextField } from '../../components/TextField'
import { Play, Check } from 'lucide-react-native'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type {
  LiveDetailChatStatus,
  LiveDetailChatMessage,
  LiveDetailItem,
  LiveDetailScreenProps,
} from '../../types'

import { FONT_WEIGHTS, rnCssLight, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { usePublishShareIntent } from '@ihui/shared/share'
import { formatDateByTemplate } from '@ihui/shared/utils/date-utils'

/**
 * 直播详情共享屏 — props 注入式跨端组件(纯 UI,不依赖平台 API)。
 *
 * 页头归属(2026-09-27,双层页头收敛,同 SettingsScreen 先例):本组件**不渲染内置页头/返回键**,
 * 页头(标题 + 返回)由宿主 NavBar 提供 —— RN 端生产页(apps/mobile-rn/src/screens/LiveDetailScreen.tsx)
 * 渲染 NavBar(标题取直播名,加载期就有返回键)。此前组件自带 BackChevron + 标题,与宿主 NavBar
 * 同屏两条返回键两个标题(守门 102 GA7 / 守门 145 DH2 判定型)。
 * onBack 仍留在 props 契约中(错误态按钮「返回」在用)。
 */
export type { LiveDetailItem, LiveDetailChatMessage, LiveDetailChatStatus, LiveDetailScreenProps }

/** 状态标签 i18n key 映射:connecting=连接中 / open=已连接 / reconnecting=重连中 / error=错误 / closed/idle=已断开 */
function chatStatusLabelKey(status: LiveDetailChatStatus): string {
  switch (status) {
    case 'connecting':
      return 'liveDetail.chatConnecting'
    case 'open':
      return 'liveDetail.chatConnected'
    case 'reconnecting':
      return 'liveDetail.chatReconnecting'
    case 'error':
      return 'liveDetail.chatError'
    default:
      return 'liveDetail.chatDisconnected'
  }
}

/** 状态点颜色:open=绿 / connecting/reconnecting=黄 / error=红 / 其余=灰 */
function chatStatusDotColor(status: LiveDetailChatStatus, tk: AppThemeTokens): string {
  switch (status) {
    case 'open':
      return tk.success.deepText
    case 'connecting':
    case 'reconnecting':
      return tk.warning.amberText
    case 'error':
      return tk.danger.DEFAULT
    default:
      return tk.border.medium
  }
}

export function LiveDetailScreen({
  t,
  live,
  loading,
  error,
  subscribed,
  subscribing,
  messages,
  input,
  chatStatus,
  chatError,
  onInputChange,
  onSend,
  onSubscribe,
  onRetry,
  renderVideo,
  title,
  renderExtraMeta,
  hideChat = false,
  hideSubscribe = false,
  colorScheme = 'light',
}: LiveDetailScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  // 分享正文交给宿主(小程序端在页面级注册转发/朋友圈卡;RN 端无宿主 ⇒ no-op)
  usePublishShareIntent({
    title: live ? t('share.liveTitle', { title: live.title }) : t('share.appTitle'),
    timelineTitle: live ? t('share.liveTitle', { title: live.title }) : t('share.timelineTitle'),
    imageUrl: live?.coverUrl,
  })
  const listRef = useRef<FlatList<LiveDetailChatMessage> | null>(null)

  // 新消息到达后自动滚到底部(避免键盘弹起抢焦点)
  useEffect(() => {
    if (messages.length === 0) return
    // 必须随 effect 卸载清掉:否则离开详情页后这一帧仍会触发,对已卸载列表调 scrollToEnd
    const timer = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80)
    return () => clearTimeout(timer)
  }, [messages.length])

  if (loading) {
    return <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
  }
  if (error || !live) {
    return (
      <ErrorState
        message={error || t('liveDetail.empty')}
        onRetry={onRetry}
        retryLabel={t('common.back')}
        colorScheme={colorScheme}
      />
    )
  }

  const dotColor = chatStatusDotColor(chatStatus, tk)
  const chatEnabled = chatStatus === 'open'

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
    >
      <View style={styles.header}>
        <View style={styles.badgeRow}>
          <View style={[styles.badge, live.isLive ? styles.badgeLive : styles.badgeUpcoming]}>
            <Text style={styles.badgeText}>
              {live.isLive ? t('liveDetail.ongoing') : t('liveDetail.upcoming')}
            </Text>
          </View>
          {live.startTime ? (
            <View style={styles.badgeMuted}>
              <Text style={styles.badgeMutedText}>{formatDateByTemplate(live.startTime)}</Text>
            </View>
          ) : null}
          {live.lecturerName ? (
            <View style={styles.badgeMuted}>
              <Text style={styles.badgeMutedText}>
                {t('liveDetail.lecturer')}:{live.lecturerName}
              </Text>
            </View>
          ) : null}
          <View style={styles.badgeMuted}>
            <Text style={styles.badgeMutedText}>
              {t('liveDetail.viewerCount', { count: live.viewCount })}
            </Text>
          </View>
          {renderExtraMeta}
        </View>
      </View>

      <View style={styles.videoArea}>
        {live && renderVideo ? (
          renderVideo(live)
        ) : (
          <>
            <Play size={24} color={rnCssLight.white95} />
            <Text style={styles.videoHint}>{t('liveDetail.title')}</Text>
            {live?.playUrl ? (
              <Text style={styles.videoUrl} numberOfLines={1}>
                {live.playUrl}
              </Text>
            ) : null}
          </>
        )}
      </View>

      {title ? (
        <View style={styles.titleSection}>
          <Text style={styles.pageTitle}>{title}</Text>
        </View>
      ) : null}

      {hideSubscribe ? null : (
        <View style={styles.subscribeSection}>
          {subscribed ? (
            <View style={styles.subscribedBox}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Check size={14} color={tk.success.deepText} strokeWidth={2.5} />
                <Text style={styles.subscribedText}>{t('liveDetail.subscribed')}</Text>
              </View>
            </View>
          ) : (
            <TouchableOpacity
              activeOpacity={0.6}
              accessibilityRole="button"
              style={[styles.btnPrimary, subscribing && styles.btnDisabled]}
              onPress={onSubscribe}
              disabled={subscribing}
            >
              <Text style={styles.btnPrimaryText}>
                {subscribing ? t('liveDetail.subscribing') : t('liveDetail.subscribe')}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <View style={styles.introSection}>
        <Text style={styles.sectionTitle}>{t('liveDetail.intro')}</Text>
        <Text style={styles.introText}>{live.intro ?? '—'}</Text>
      </View>

      <View style={hideChat ? styles.hidden : styles.chatSection}>
        <View style={styles.chatStatusRow}>
          <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
          <Text style={styles.chatStatusText}>{t(chatStatusLabelKey(chatStatus))}</Text>
        </View>
        <Text style={styles.sectionTitle}>{t('liveDetail.chat')}</Text>
        <View style={styles.chatListWrap}>
          <FlatList<LiveDetailChatMessage>
            ref={(r) => {
              listRef.current = r
            }}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.chatListBody}
            ListEmptyComponent={
              <EmptyState title={t('liveDetail.chatEmpty')} colorScheme={colorScheme} />
            }
            renderItem={({ item }) => (
              <View style={styles.chatItem}>
                <View style={styles.chatItemHeader}>
                  <Text style={styles.chatNickname} numberOfLines={1}>
                    {item.nickname}
                  </Text>
                  <Text style={styles.chatTime}>{item.createdAt}</Text>
                </View>
                <Text style={styles.chatContent}>{item.content}</Text>
              </View>
            )}
          />
        </View>
        {chatError ? <Text style={styles.chatErrorText}>{chatError}</Text> : null}
      </View>

      <View style={hideChat ? styles.hidden : styles.inputRow}>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={input}
          onChangeText={onInputChange}
          placeholder={t('liveDetail.chatPlaceholder')}
          placeholderTextColor={tk.text.secondary}
          editable={chatEnabled}
          returnKeyType="send"
          onSubmitEditing={onSend}
        />
        <TouchableOpacity
          activeOpacity={0.6}
          accessibilityRole="button"
          style={[
            styles.btnPrimary,
            styles.sendBtn,
            (!input.trim() || !chatEnabled) && styles.btnDisabled,
          ]}
          onPress={onSend}
          disabled={!input.trim() || !chatEnabled}
        >
          <Text style={styles.btnPrimaryText}>{t('liveDetail.chatSend')}</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    hidden: { display: 'none' },
    titleSection: { paddingHorizontal: rnSpacing['sm-loose'], paddingTop: rnSpacing.md },
    pageTitle: {
      fontSize: rnType.display.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    btnPrimary: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadius.xl,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
    },
    btnPrimaryText: {
      color: tk.surface.light,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    btnDisabled: { opacity: 0.5 },
    header: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingTop: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.sm,
    },
    badgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.sm,
    },
    badge: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
    },
    badgeLive: { backgroundColor: tk.danger.DEFAULT },
    badgeUpcoming: { backgroundColor: tk.warning.amber },
    badgeText: { fontSize: rnType.caption.size, color: tk.surface.light },
    badgeMuted: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.xl,
      backgroundColor: tk.surface.card,
    },
    badgeMutedText: { fontSize: rnType.caption.size, color: tk.text.secondary },
    videoArea: {
      aspectRatio: 16 / 9,
      backgroundColor: tk.gray.black,
      alignItems: 'center',
      justifyContent: 'center',
    },
    videoIcon: { fontSize: rnType.display.size, color: rnCssLight.white95 },
    videoHint: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.surface.onBrand },
    videoUrl: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.badge.size,
      color: tk.surface.onBrand,
      paddingHorizontal: rnSpacing['sm-loose'],
    },
    subscribeSection: { paddingHorizontal: rnSpacing['sm-loose'], paddingVertical: rnSpacing.md },
    subscribedBox: {
      padding: rnSpacing.md,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.success.lighter,
    },
    subscribedText: { fontSize: rnType.body.size, color: tk.success.deepText },
    introSection: { paddingHorizontal: rnSpacing['sm-loose'], paddingBottom: rnSpacing.sm },
    actionRow: { paddingHorizontal: rnSpacing['sm-loose'], paddingVertical: rnSpacing.sm },
    sectionTitle: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.sm,
    },
    introText: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      lineHeight: rnType.body.lineHeight,
    },
    chatSection: { flex: 1, paddingHorizontal: rnSpacing['sm-loose'], marginTop: rnSpacing.sm },
    chatStatusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginBottom: rnSpacing.sm,
    },
    statusDot: { width: 8, height: 8, borderRadius: rnRadius.xs },
    chatStatusText: { fontSize: rnType.caption.size, color: tk.text.medium },
    chatListWrap: {
      flex: 1,
      padding: rnSpacing.sm,
      borderRadius: rnRadius.xl,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.muted,
    },
    chatListBody: { padding: rnSpacing.xs },
    chatItem: {
      marginBottom: rnSpacing.sm,
      padding: rnSpacing.sm,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.surface.card,
    },
    chatItemHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    chatNickname: {
      flex: 1,
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.medium,
      marginRight: rnSpacing.sm,
    },
    chatTime: { fontSize: rnType.badge.size, color: tk.text.medium },
    chatContent: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.primary },
    chatErrorText: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.badge.size,
      color: tk.danger.deepText,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
    },
    input: {
      flex: 1,
      borderWidth: 1,
      borderColor: tk.border.light,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['md-loose'],
      fontSize: rnType.title.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.muted,
    },
    sendBtn: { paddingHorizontal: rnSpacing['md-loose'], paddingVertical: rnSpacing.sm },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
