// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  FlatList,
  StyleSheet,
  Text,
  View,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { FileText, Music, Video } from 'lucide-react-native'
import { SearchInput } from '../../components/SearchInput'
import { EmptyState } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { PageHeader } from '../../components/PageHeader'
import { BackChevron } from '../../components/BackChevron'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'

import {
  ICON_SIZES,
  rnGeometry,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnControlHeight,
  FONT_WEIGHTS,
} from '@ihui/design-tokens'

import { CloseButton, AppImage, AppModal, Avatar, Tappable } from '@ihui/ui-native'
// ── 类型定义(强类型,禁用 any;内联定义对齐 MessageChatScreen 模式) ──

/** 媒体消息类型(对齐历史 mediaType 推断) */
type ChatRoomMediaType = 'image' | 'audio' | 'video' | 'file' | null

/** 图标按钮组点击来源(对齐历史 handleIconClick(type):camera/album/file/wxfile) */
export type ChatRoomIconType = 'camera' | 'album' | 'file' | 'wxfile'

/** 聊天消息(对齐历史 processMessages/addMessageToList 产物结构) */
export interface ChatRoomMessageItem {
  id: string
  /** user: 我方发送(右侧),seller: 对方(左侧),system: 系统提示(居中) */
  type: 'user' | 'seller' | 'system'
  content: string
  sendTime: string
  messageType: number
  mediaType: ChatRoomMediaType
  mediaUrl: string | null
  avatar: string
  read: boolean
  /** 临时消息(已 push 未收到服务端确认,对齐历史 isTemp) */
  isTemp: boolean
  /** 视频封面(可选,平台视频渲染器使用) */
  poster?: string
}

/** 聊天室列表项(对齐历史 message/index.vue chatItem) */
export interface ChatRoomItem {
  id: string
  name: string
  avatar: string
  lastMessage: string
  time: string
  unreadCount: number
}

/**
 * ChatRoomScreen props(props 注入式)
 *
 * 状态归属:mode/rooms/activeRoom/messages 在 wrapper(数据层);
 * searchKeyword/previewUrl 为本组件纯 UI 态。
 * 输入栏经 bottomBar 节点整体注入(RN 端为 BottomActionBar 聊天输入模式,
 * 输入态与发送/附件回调由平台输入栏自行接线),本组件仅负责渲染位置。
 */
interface ChatRoomScreenProps {
  t: TFunction
  /** 'list' 房间列表 | 'chat' 聊天室(路由参数直达聊天时 wrapper 置 'chat') */
  mode: 'list' | 'chat'
  rooms: ChatRoomItem[]
  activeRoom: ChatRoomItem | null
  messages: ChatRoomMessageItem[]
  /** 本机用户头像/昵称(消息流头像展示) */
  userAvatar: string
  userNickname: string
  /** 平台注入输入栏(RN 端 BottomActionBar 聊天输入模式) */
  bottomBar?: ReactNode
  onExit: () => void
  onOpenRoom: (room: ChatRoomItem) => void
  /** 聊天态返回房间列表 */
  onCloseChat: () => void
  /** 音频/文件/视频打开(wrapper 注入 Linking.openURL,对齐历史 openAudio/openFile) */
  onOpenUrl: (url: string) => void
  /** 隐藏聊天态页头(宿主已有原生导航栏时使用) */
  hideHeader?: boolean
  /** 初始加载中(不渲染空态) */
  loading?: boolean
  emptyText?: string
  /** 触顶加载更早历史(聊天态 inverted 列表滚动到顶部) */
  onLoadMore?: () => void
  /** 末条消息标识变化时滚到底部(新消息/首次历史) */
  scrollToBottomKey?: string
  /** 是否展示 AI 生成标识(默认 true) */
  showAiLabel?: boolean
  /** 输入栏为 fixed 浮层时给消息列表预留底部空间 */
  bottomBarOverlay?: boolean
  /** 平台自定义视频渲染器(可选;不传沿用链接样式) */
  renderVideo?: (url: string, poster?: string) => ReactNode
  colorScheme?: 'light' | 'dark'
}

// ── 工具:媒体类型推断(对齐历史 processMessages 的 type/URL 扩展名判定;wrapper 组装 mock 消息同走此逻辑) ──

const IMAGE_EXT = /\.(jpg|jpeg|png|gif|webp|bmp|svg|ico)$/i
const VIDEO_EXT = /\.(mp4|avi|mov|wmv|flv|mkv|webm|m4v|3gp|rm|rmvb)$/i
const AUDIO_EXT = /\.(mp3|wav|aac|m4a|ogg|flac|wma|amr|ape)$/i

export function detectChatRoomMediaType(
  messageType: number,
  content: string,
): { mediaType: ChatRoomMediaType; mediaUrl: string | null } {
  if (messageType === 2) return { mediaType: 'image', mediaUrl: content }
  if (messageType === 3) return { mediaType: 'audio', mediaUrl: content }
  if (messageType === 4) return { mediaType: 'file', mediaUrl: content }
  if (messageType === 5) return { mediaType: 'video', mediaUrl: content }
  if (content.startsWith('http://') || content.startsWith('https://')) {
    if (IMAGE_EXT.test(content)) return { mediaType: 'image', mediaUrl: content }
    if (VIDEO_EXT.test(content)) return { mediaType: 'video', mediaUrl: content }
    if (AUDIO_EXT.test(content)) return { mediaType: 'audio', mediaUrl: content }
    return { mediaType: 'file', mediaUrl: content }
  }
  return { mediaType: null, mediaUrl: null }
}

/**
 * ChatRoomScreen — IM 聊天室(共享层)
 *
 * 2026-09-14 承接 mobile-rn AssistantScreen 1:1 迁移,对齐历史 Uniapp
 * pagesA/assistant/index.vue(聊天室详情)+ pagesA/message/index.vue(房间列表):
 * - 聊天态:消息流(user 右金泡/seller 左灰泡/system 居中)、媒体消息(图片全屏预览、
 *   音频/文件/视频经 onOpenUrl)、已读标记、inverted 列表
 * - 列表态:搜索栏(本组件内部态)+ 聊天列表 + 未读徽章
 * - 平台特定:数据(mock/WS 待接后端)、BottomActionBar、Linking 留 wrapper
 * - 文案沿用原实现硬编码中文(mock 屏待接后端后随 i18n 一起补)
 */
export function ChatRoomScreen({
  t,
  mode,
  rooms,
  activeRoom,
  messages,
  userAvatar,
  userNickname,
  bottomBar,
  onExit,
  onOpenRoom,
  onCloseChat,
  onOpenUrl,
  hideHeader = false,
  loading = false,
  emptyText,
  onLoadMore,
  scrollToBottomKey,
  showAiLabel = true,
  bottomBarOverlay = false,
  renderVideo,
  colorScheme = 'light',
}: ChatRoomScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const [searchKeyword, setSearchKeyword] = useState('')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const listRef = useRef<FlatList<ChatRoomMessageItem> | null>(null)

  useEffect(() => {
    if (scrollToBottomKey === undefined) return
    listRef.current?.scrollToOffset({ offset: 0, animated: false })
  }, [scrollToBottomKey])

  /** 按关键词过滤房间列表(对齐历史 message/index.vue 搜索栏) */
  const filteredRooms = useMemo(() => {
    const kw = searchKeyword.trim()
    if (!kw) return rooms
    return rooms.filter((r) => r.name.includes(kw) || r.lastMessage.includes(kw))
  }, [rooms, searchKeyword])

  // ── 聊天态渲染 ──

  const renderMessage = useCallback(
    ({ item }: { item: ChatRoomMessageItem }) => {
      if (item.type === 'system') {
        return (
          <View style={styles.systemRow}>
            <Text style={styles.systemText}>{item.content}</Text>
          </View>
        )
      }
      const isUser = item.type === 'user'
      const media = item.mediaType
      // const 局部变量:条件窄化可进入回调闭包(TS 对属性访问窄化不进回调)
      const mediaUrl = item.mediaUrl
      return (
        <View style={[styles.messageRow, isUser ? styles.rowUser : styles.rowSeller]}>
          {!isUser && (
            <Avatar
              name={activeRoom?.name ?? t('chatRoom.defaultFriend')}
              source={item.avatar ? { uri: item.avatar } : undefined}
              size="md"
            />
          )}
          <View
            style={[
              styles.bubble,
              isUser ? styles.bubbleUser : styles.bubbleSeller,
              media && styles.bubbleMedia,
            ]}
          >
            {media === 'image' && mediaUrl ? (
              <Tappable
                onPress={() => setPreviewUrl(mediaUrl)}
                accessibilityRole="imagebutton"
                accessibilityLabel={t('chatRoom.imagePreview')}
              >
                <AppImage source={{ uri: mediaUrl }} style={styles.messageImage} />
              </Tappable>
            ) : media === 'video' && mediaUrl ? (
              renderVideo ? (
                renderVideo(mediaUrl, item.poster)
              ) : (
                <Tappable
                  accessibilityRole="button"
                  style={styles.mediaRow}
                  onPress={() => onOpenUrl(mediaUrl)}
                >
                  <Video size={ICON_SIZES.md} color={tk.text.secondary} />
                  <Text style={styles.mediaLink}>{t('chatRoom.videoMessage')}</Text>
                </Tappable>
              )
            ) : media === 'audio' && mediaUrl ? (
              <Tappable
                accessibilityRole="button"
                style={styles.mediaRow}
                onPress={() => onOpenUrl(mediaUrl)}
              >
                <Music size={ICON_SIZES.md} color={tk.text.secondary} />
                <Text style={styles.mediaLink}>{t('chatRoom.audioMessage')}</Text>
              </Tappable>
            ) : media === 'file' && mediaUrl ? (
              <Tappable
                accessibilityRole="button"
                style={styles.mediaRow}
                onPress={() => onOpenUrl(mediaUrl)}
              >
                <FileText size={ICON_SIZES.md} color={tk.text.secondary} />
                <Text style={styles.mediaLink}>{t('chatRoom.fileMessage')}</Text>
              </Tappable>
            ) : (
              <Text style={styles.bubbleText}>{item.content}</Text>
            )}
            {/* AI 生成内容显式标识(《人工智能生成合成内容标识办法》要求;对齐 OPPO 深度合成资质审核) */}
            {showAiLabel && !isUser && (
              <Text style={styles.aiLabel}>{t('chatRoom.aiGenerated')}</Text>
            )}
            {isUser && item.read && !media ? (
              <Text style={styles.readStatus}>{t('chatRoom.read')}</Text>
            ) : null}
          </View>
          {isUser && (
            <Avatar
              name={userNickname}
              source={userAvatar ? { uri: userAvatar } : undefined}
              size="md"
            />
          )}
        </View>
      )
    },
    [activeRoom, onOpenUrl, renderVideo, showAiLabel, t, userAvatar, userNickname, tk, styles],
  )

  if (mode === 'chat' && activeRoom) {
    return (
      <View style={styles.shell}>
        {!hideHeader && (
          <Header
            title={activeRoom.name}
            onBack={onCloseChat}
            backLabel={t('chatRoom.back')}
            colorScheme={colorScheme}
            styles={styles}
          />
        )}
        <FlatList
          ref={(r) => {
            listRef.current = r
          }}
          style={styles.chatList}
          contentContainerStyle={[
            styles.chatListContent,
            bottomBarOverlay ? styles.chatListContentOverlay : null,
          ]}
          data={messages}
          inverted
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          onEndReached={onLoadMore}
          onEndReachedThreshold={0.2}
          ListEmptyComponent={
            loading ? null : (
              <EmptyState title={emptyText ?? t('chatRoom.noResults')} colorScheme={colorScheme} />
            )
          }
        />
        {bottomBar}
        {/* 图片全屏预览(对应 uni.previewImage;历史支持整组滑动预览,先单张) */}
        <AppModal
          visible={previewUrl !== null}
          variant="fade"
          onRequestClose={() => setPreviewUrl(null)}
        >
          <View
            style={styles.previewOverlay}
            accessibilityViewIsModal
            onAccessibilityEscape={() => setPreviewUrl(null)}
          >
            <CloseButton
              tone="onDark"
              size="xl"
              style={styles.previewClose}
              accessibilityLabel={t('chatRoom.closePreview')}
              onPress={() => setPreviewUrl(null)}
            />
            {previewUrl ? (
              <AppImage
                source={{ uri: previewUrl }}
                style={styles.previewImage}
                resizeMode="contain"
              />
            ) : null}
          </View>
        </AppModal>
      </View>
    )
  }

  // ── 列表态(对齐 message/index.vue:搜索栏 + 聊天列表 + 未读徽章) ──

  return (
    <PageShell
      style={styles.shell}
      onBack={onExit}
      backLabel={t('chatRoom.back')}
      title={t('chatRoom.messagesTitle')}
      colorScheme={colorScheme}
    >
      <View style={styles.searchBar}>
        <SearchInput
          value={searchKeyword}
          onChangeText={setSearchKeyword}
          placeholder={t('chatRoom.searchPlaceholder')}
          colorScheme={colorScheme}
        />
      </View>
      <FlatList
        style={styles.roomList}
        data={filteredRooms}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Tappable
            accessibilityRole="button"
            style={styles.roomItem}
            onPress={() => onOpenRoom(item)}
          >
            <Avatar
              name={item.name}
              source={item.avatar ? { uri: item.avatar } : undefined}
              size="md"
            />
            <View style={styles.roomContent}>
              <View style={styles.roomHeader}>
                <Text style={styles.roomName} numberOfLines={1}>
                  {item.name}
                </Text>
                {item.unreadCount > 0 ? (
                  <View style={styles.unreadBadge}>
                    <Text style={styles.unreadText}>
                      {item.unreadCount > 99 ? '99+' : item.unreadCount}
                    </Text>
                  </View>
                ) : null}
                <Text style={styles.roomTime}>{item.time}</Text>
              </View>
              <Text style={styles.roomPreview} numberOfLines={1}>
                {item.lastMessage || t('chatRoom.noMessages')}
              </Text>
            </View>
          </Tappable>
        )}
        ListEmptyComponent={
          <EmptyState title={t('chatRoom.noResults')} colorScheme={colorScheme} />
        }
      />
    </PageShell>
  )
}

// ── 样式 ──

function Header({
  title,
  onBack,
  backLabel,
  colorScheme,
  styles,
}: {
  title: string
  onBack: () => void
  backLabel: string
  colorScheme: 'light' | 'dark'
  styles: ReturnType<typeof createStyles>
}) {
  return (
    <PageHeader colorScheme={colorScheme}>
      <BackChevron onPress={onBack} label={backLabel} colorScheme={colorScheme} />
      <Text numberOfLines={1}>{title}</Text>
      <View style={styles.headerSidePlaceholder} />
    </PageHeader>
  )
}

/**
 * 样式:750 设计稿 rpx 值 / 2 转 dp(共享层惯例);全部颜色走 AppThemeTokens
 * 语义 token,零 hex,支持深浅主题(原 mobile-rn 版为固定 light tokens)。
 */
function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    shell: {
      flex: 1,
      backgroundColor: tk.surface.bg, // 历史 .container background #fff → 主题化
    },
    // 顶部导航行
    headerBar: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 44,
      paddingHorizontal: rnSpacing['sm-loose'],
      backgroundColor: tk.surface.card,
    },
    headerBackBtn: {
      width: rnGeometry.tapBox,
      height: rnGeometry.tapBox,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerIcon: {
      color: tk.brand.DEFAULT,
    },
    headerTitle: {
      flex: 1,
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.DEFAULT,
      textAlign: 'center',
    },
    headerSidePlaceholder: {
      width: 32,
    },
    // 聊天态
    chatList: {
      flex: 1,
    },
    chatListContent: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom, // rpx(60)
    },
    chatListContentOverlay: {
      paddingBottom: rnSpacing['6xl'] + rnSpacing['3xl'],
    },
    messageRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      marginBottom: rnSpacing.md, // 历史 .message-item margin-bottom 24rpx
    },
    rowUser: {
      justifyContent: 'flex-end',
    },
    rowSeller: {
      justifyContent: 'flex-start',
    },
    bubble: {
      maxWidth: 240, // 历史 .message-bubble max-width 480rpx
      paddingVertical: rnSpacing['sm-loose'], // rpx(20)
      paddingHorizontal: rnSpacing.md, // rpx(24)
      borderRadius: rnRadiusFor.bubble,
    },
    bubbleUser: {
      backgroundColor: tk.vip.gold, // 历史 #FFD700
      borderTopRightRadius: rnRadiusFor.tiny, // rpx(4)
      marginHorizontal: rnSpacing.sm, // spacing-role-exempt: 历史 avatar margin 16rpx(气泡局部对齐,非页面级区块)
    },
    bubbleSeller: {
      backgroundColor: tk.surface.muted, // 历史 #f0f0f0
      borderTopLeftRadius: rnRadiusFor.tiny, // rpx(4)
      marginHorizontal: rnSpacing.sm, // spacing-role-exempt: 历史 avatar margin 16rpx(气泡局部对齐,非页面级区块)
    },
    bubbleMedia: {
      paddingVertical: rnSpacing.none,
      paddingHorizontal: rnSpacing.none,
      backgroundColor: 'transparent',
      marginHorizontal: 0,
    },
    bubbleText: {
      fontSize: rnType.body.size, // 历史 28rpx
      lineHeight: rnType.body.lineHeight, // rpx(42)
      color: tk.text.medium, // 历史 #333
    },
    readStatus: {
      fontSize: rnType.badge.size, // rpx(20)
      color: tk.text.medium, // 历史 #999
      marginTop: rnSpacing.xs, // rpx(8)
      textAlign: 'right',
    },
    aiLabel: {
      fontSize: rnType.badge.size, // rpx(20)
      color: tk.text.secondary,
      marginTop: rnSpacing.xs, // rpx(8)
    },
    messageImage: {
      width: 160, // rpx(320)
      height: 160, // rpx(320)
      minWidth: 100, // rpx(200)
      minHeight: 100, // rpx(200)
      borderRadius: rnRadiusFor.popover, // 历史 8rpx
      backgroundColor: tk.gray[100],
    },
    mediaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs, // rpx(8)
      paddingVertical: rnSpacing.xs, // rpx(8)
    },
    mediaLink: {
      fontSize: rnType.label.size, // rpx(24)
      color: tk.brandAccent.deep, // 历史链接色(全项目统一强调色 brandAccent)
      textDecorationLine: 'underline',
    },
    systemRow: {
      alignItems: 'center',
      marginVertical: rnSpacing.md, // rpx(24)
    },
    systemText: {
      fontSize: rnType.label.size, // rpx(24)
      color: tk.text.medium, // 历史 #999
    },
    // 图片预览
    previewOverlay: {
      flex: 1,
      backgroundColor: tk.gray.black,
      alignItems: 'center',
      justifyContent: 'center',
    },
    previewImage: {
      width: '100%',
      height: '80%',
    },
    previewClose: {
      position: 'absolute',
      top: 50, // rpx(100)
      right: 20, // rpx(40)
      zIndex: 10,
    },
    // 列表态
    searchBar: {
      paddingVertical: rnSpacing.sm, // rpx(16)
    },
    searchInput: {
      height: rnControlHeight.compact, // rpx(64)
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.inputBg,
      paddingHorizontal: rnSpacing.md, // rpx(24)
      fontSize: rnType.body.size, // rpx(28)
      color: tk.text.primary,
    },
    roomList: {
      flex: 1,
    },
    roomItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'], // rpx(20)
      paddingVertical: rnSpacing['sm-loose'], // rpx(20)
    },
    roomContent: {
      flex: 1,
      marginLeft: rnSpacing['sm-loose'], // rpx(20)
    },
    roomHeader: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    roomName: {
      fontSize: rnType.strong.size, // rpx(30)
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      maxWidth: 150, // rpx(300)
    },
    unreadBadge: {
      minWidth: 16, // rpx(32)
      height: 16, // rpx(32)
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.danger.DEFAULT,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: rnSpacing.xs, // rpx(8)
      marginLeft: rnSpacing['xs-loose'], // rpx(12)
    },
    unreadText: {
      fontSize: rnType.badge.size, // rpx(20)
      color: tk.surface.light,
    },
    roomTime: {
      marginLeft: 'auto',
      fontSize: rnType.caption.size, // rpx(22)
      color: tk.text.medium,
    },
    roomPreview: {
      fontSize: rnType.bodySm.size, // rpx(26)
      color: tk.text.secondary,
      marginTop: rnSpacing.xs, // rpx(8)
    },
  } satisfies Record<string, ViewStyle | TextStyle | ImageStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
