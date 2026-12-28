// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

/**
 * AssistantScreen — IM 聊天室 (mobile-rn 端 wrapper)
 *
 * 数据全部来自真实后端：
 * - 房间列表   GET  /chat-room/rooms
 * - 房间历史   GET  /chat-room/rooms/{roomId}/messages
 * - 收发通道   WS   /ws/room/{roomId}
 *
 * 入口:mobile-rn 原生导航;小程序 pkg-user/assistant 经 @rn-shells 壳承载镜像。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { appAlert } from '../components/BottomPops'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
import { useI18n } from '../i18n'
import {
  ChatRoomScreen,
  type ChatRoomItem,
  type ChatRoomMessageItem,
} from '@ihui/rn-app'
import { safeDecodeURIComponent } from '@ihui/shared'
import { ChatInputBar } from '../components/chat/ChatInputBar'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'

import { KeyboardAware, openExternal } from '@ihui/ui-native'
import { WS_BASE_URL } from '../lib/config'
import {
  buildChatRoomWsUrl,
  mapChatRoom,
  mapChatRoomMessage,
  type ChatRoomApiMessage,
  type ChatRoomApiRoom,
} from '../lib/chat-room'

type Nav = NativeStackNavigationProp<RootStackParamList, 'Assistant'>
type AssistantRoute = RouteProp<RootStackParamList, 'Assistant'>

const SENDABLE_TYPES = new Set(['text', 'image', 'file', 'system'])

export default function AssistantScreen() {
  const navigation = useNavigation<Nav>()
  const route = useRoute<AssistantRoute>()
  const { user, token } = useAuth()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()

  const params = route.params
  const initialRoom = params?.roomId
    ? {
        id: params.roomId,
        name: params.roomName ? safeDecodeURIComponent(params.roomName) : '聊天室',
        avatar: params.avatar ? safeDecodeURIComponent(params.avatar) : '',
        lastMessage: '',
        time: '',
        unreadCount: 0,
      }
    : null

  const [mode, setMode] = useState<'list' | 'chat'>(params?.roomId ? 'chat' : 'list')
  const [rooms, setRooms] = useState<ChatRoomItem[]>([])
  const [activeRoom, setActiveRoom] = useState<ChatRoomItem | null>(initialRoom)
  const [messages, setMessages] = useState<ChatRoomMessageItem[]>([])
  const [inputContent, setInputContent] = useState('')
  const wsRef = useRef<WebSocket | null>(null)
  const messageSeqRef = useRef(0)
  const aliveRef = useRef(true)

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  const userUuid = user?.id ?? ''
  const userAvatar = resolveContentCoverUrl(user?.avatar) ?? ''
  const userNickname = user?.nickname ?? '我'

  useEffect(() => {
    if (!token) {
      setRooms([])
      return
    }
    let alive = true
    void (async () => {
      try {
        const res = await fetchApi<{ items?: ChatRoomApiRoom[] }>('/chat-room/rooms')
        if (!alive) return
        if (!res.success) {
          setRooms([])
          return
        }
        setRooms((res.data?.items ?? []).map(mapChatRoom).filter((r): r is ChatRoomItem => r !== null))
      } catch {
        if (alive) setRooms([])
      }
    })()
    return () => {
      alive = false
    }
  }, [token])

  useEffect(() => {
    if (mode !== 'chat' || !activeRoom?.id || !token) return
    let alive = true
    void (async () => {
      try {
        const res = await fetchApi<{ items?: ChatRoomApiMessage[] }>(
          `/chat-room/rooms/${encodeURIComponent(activeRoom.id)}/messages?limit=50`,
        )
        if (!alive || !res.success) return
        setMessages((res.data?.items ?? []).map((m) => mapChatRoomMessage(m, userUuid)))
      } catch {
        // 历史加载失败保持空消息流，不注入假消息
      }
    })()
    return () => {
      alive = false
    }
  }, [mode, activeRoom?.id, token, userUuid])

  useEffect(() => {
    if (mode !== 'chat' || !activeRoom?.id || !token) return
    const ws = new WebSocket(
      buildChatRoomWsUrl(WS_BASE_URL, activeRoom.id, token, userNickname),
    )
    wsRef.current = ws
    ws.onmessage = (event) => {
      if (!aliveRef.current || typeof event.data !== 'string') return
      let payload: ChatRoomApiMessage
      try {
        payload = JSON.parse(event.data) as ChatRoomApiMessage
      } catch {
        return
      }
      if (!payload || !payload.type || !SENDABLE_TYPES.has(payload.type)) return
      const incoming = mapChatRoomMessage(payload, userUuid)
      setMessages((prev) => {
        if (prev.some((m) => m.id === incoming.id)) return prev
        if (incoming.type === 'user') {
          const pendingIndex = prev.findIndex(
            (m) => m.isTemp && m.type === 'user' && m.content === incoming.content,
          )
          if (pendingIndex >= 0) {
            const next = [...prev]
            next[pendingIndex] = incoming
            return next
          }
        }
        return [...prev, incoming]
      })
    }
    return () => {
      if (wsRef.current === ws) wsRef.current = null
      try {
        ws.close()
      } catch {
        // 连接可能尚未建立
      }
    }
  }, [mode, activeRoom?.id, token, userUuid, userNickname])

  const openRoom = useCallback((room: ChatRoomItem) => {
    setActiveRoom(room)
    setMessages([])
    setMode('chat')
  }, [])

  const handleSend = useCallback(() => {
    const content = inputContent.trim()
    if (!content) return
    if (!userUuid) {
      appAlert(t('chatRoom.incompleteUserInfo'))
      return
    }
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      appAlert(t('chat.connectFailRetry'))
      return
    }
    messageSeqRef.current += 1
    const clientMessageId = `m_${Date.now().toString(36)}_${messageSeqRef.current}`
    const tempId = `temp_${clientMessageId}`
    const userMessage: ChatRoomMessageItem = {
      id: tempId,
      type: 'user',
      content,
      sendTime: new Date().toISOString(),
      messageType: 1,
      mediaType: null,
      mediaUrl: null,
      avatar: userAvatar,
      read: false,
      isTemp: true,
    }
    setMessages((prev) => [...prev, userMessage])
    setInputContent('')
    try {
      ws.send(JSON.stringify({ type: 'text', text: content, clientMessageId }))
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId))
      setInputContent(content)
      appAlert(t('common.failed'))
    }
  }, [inputContent, userUuid, userAvatar, t])

  const handleOpenUrl = useCallback(
    (url: string) => {
      void openExternal(url, () => appAlert(t('chatRoom.cannotOpenLink')))
    },
    [t],
  )

  const chat = mode === 'chat' && activeRoom !== null
  const content = (
    <ChatRoomScreen
      t={t}
      mode={mode}
      rooms={rooms}
      activeRoom={activeRoom}
      messages={messages}
      userAvatar={userAvatar}
      userNickname={userNickname}
      bottomBar={
        chat ? (
          <ChatInputBar
            prompt={inputContent}
            onPromptChange={setInputContent}
            onSend={handleSend}
          />
        ) : undefined
      }
      onExit={() => navigation.goBack()}
      onOpenRoom={openRoom}
      onCloseChat={() => setMode('list')}
      onOpenUrl={handleOpenUrl}
      colorScheme={resolvedTheme}
    />
  )

  if (chat) {
    return <KeyboardAware style={styles.flex}>{content}</KeyboardAware>
  }
  return <View style={styles.flex}>{content}</View>
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
})
