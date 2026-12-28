// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * WebSocket 通知客户端(共享 hook,各端通用)。
 *
 * 使用共享层 @ihui/api-client 的 WebSocketClient(框架无关),
 * 此处仅做 React hook 薄包装,由各端注入自己的 token 获取函数和 baseUrl。
 *
 * 功能:
 * - 登录后自动连接 ws://host/ws/notifications?token=<access_token>
 * - 心跳:30s ping,服务端回 pong
 * - 断线重连:指数退避(1s → 2s → 4s → ... → 30s 上限)
 * - 组件卸载时关闭连接
 * - token 变化(登录/登出)自动重连
 *
 * 引用计数单连接(2026-12-15 立):
 *   本 hook 有 6 个消费方(全局通知 / 响铃 / 任务接收 / 通知中心 / AI 侧栏 /
 *   AI 提问自动弹窗)。改造前每个消费方各建一条 socket ⇒ 一次页面加载打 6~7 次
 *   `/ws/ticket` 换票、6 条连接各自触发一次未读/列表补拉,把按用户限流桶
 *   (默认 600/min)几十秒内撑爆,页面表现为「请求过于频繁/运行账本读不到」。
 *   现在按 `(baseUrl, token)` 共享同一条连接:首次挂载才 `connect()`,其余消费者
 *   只登记监听;最后一个消费者卸载后延迟 1s 才断开(React 严格模式的
 *   mount→unmount→mount 抖动因此不会制造重连与重复换票)。
 *
 * 用法:在已登录的组件中调用
 * `const { connected, lastMessage } = useNotificationWebSocket(token, config)`
 */
import { useEffect, useRef, useState } from 'react'
import {
  createNotificationClient,
  type WebSocketClient,
  type WebSocketClientOptions,
  type WebSocketLike,
  type WSNotification,
} from '@ihui/api-client'

export interface UseWebSocketReturn {
  /** 当前连接状态 */
  connected: boolean
  /** 最近收到的通知(每次更新触发依赖重渲染) */
  lastMessage: WSNotification | null
}

export interface NotificationWebSocketConfig {
  baseUrl: string
  tokenProvider: () => string | null
  /** 可选：端内自定义 WebSocket 工厂（如 RN 的直连优先 + 自动回退）；不传沿用全局 WebSocket。 */
  webSocketFactory?: (url: string) => WebSocketLike
  /** 可选：端内自定义换票实现（如 RN 走 REST 传输层直连优先）；不传沿用 fetchWsTicket。 */
  ticketProvider?: (accessToken: string) => Promise<string | null | undefined>
}

interface SocketListener {
  onConnected: (connected: boolean) => void
  onMessage: (message: WSNotification) => void
}

interface SharedSocket {
  client: WebSocketClient<WSNotification> | null
  /** 在册消费者数:归零才安排断开 */
  refs: number
  connected: boolean
  listeners: Set<SocketListener>
  /** 归零后的延迟断开定时器(宽限期内重新挂载即复用同一条连接) */
  disposeTimer: ReturnType<typeof setTimeout> | null
}

/** 最后一个消费者卸载后等这么久再真断,挡住严格模式的双挂载抖动 */
const DISPOSE_GRACE_MS = 1000

const sockets = new Map<string, SharedSocket>()

function keyOf(baseUrl: string, token: string): string {
  // \u0000 不会出现在 URL 或 JWT 里,避免 baseUrl 与 token 拼接歧义
  return `${baseUrl}\u0000${token}`
}

function setConnected(socket: SharedSocket, connected: boolean): void {
  if (socket.connected === connected) return
  socket.connected = connected
  for (const listener of socket.listeners) listener.onConnected(connected)
}

function publish(socket: SharedSocket, message: WSNotification): void {
  for (const listener of socket.listeners) listener.onMessage(message)
}

function acquire(
  key: string,
  baseUrl: string,
  tokenProvider: () => string | null,
  providers: Pick<NotificationWebSocketConfig, 'webSocketFactory' | 'ticketProvider'>,
): SharedSocket {
  const existing = sockets.get(key)
  if (existing) {
    if (existing.disposeTimer) {
      clearTimeout(existing.disposeTimer)
      existing.disposeTimer = null
    }
    existing.refs += 1
    return existing
  }

  const socket: SharedSocket = {
    client: null,
    refs: 1,
    connected: false,
    listeners: new Set(),
    disposeTimer: null,
  }
  sockets.set(key, socket)
  const overrides: Partial<WebSocketClientOptions<WSNotification>> = {}
  if (providers.webSocketFactory) overrides.webSocketFactory = providers.webSocketFactory
  const ticketProvider = providers.ticketProvider
  if (ticketProvider) {
    overrides.ticketProvider = (accessToken) => ticketProvider(accessToken)
  }
  const client = createNotificationClient(
    { baseUrl, tokenProvider },
    {
      onOpen: () => setConnected(socket, true),
      onClose: () => setConnected(socket, false),
      onMessage: (message) => publish(socket, message),
    },
    overrides,
  )
  socket.client = client
  client.connect()
  return socket
}

function release(key: string): void {
  const socket = sockets.get(key)
  if (!socket) return
  socket.refs -= 1
  if (socket.refs > 0) return
  socket.disposeTimer = setTimeout(() => {
    const current = sockets.get(key)
    if (!current || current.refs > 0) return
    sockets.delete(key)
    try {
      current.client?.disconnect()
    } catch {
      // 断开失败不影响后续重连(客户端自己带退避)
    }
  }, DISPOSE_GRACE_MS)
}

export function useNotificationWebSocket(
  token: string | null,
  config: NotificationWebSocketConfig,
): UseWebSocketReturn {
  const [connected, setConnectedState] = useState(false)
  const [lastMessage, setLastMessage] = useState<WSNotification | null>(null)
  const configRef = useRef(config)
  configRef.current = config
  const baseUrl = config.baseUrl

  useEffect(() => {
    if (!token) {
      setConnectedState(false)
      return
    }
    const key = keyOf(baseUrl, token)
    const socket = acquire(key, baseUrl, () => configRef.current.tokenProvider(), {
      webSocketFactory: configRef.current.webSocketFactory,
      ticketProvider: configRef.current.ticketProvider,
    })
    const listener: SocketListener = {
      onConnected: setConnectedState,
      onMessage: (message) => setLastMessage(message),
    }
    socket.listeners.add(listener)
    // 后挂载的消费者直接继承当前连接态;lastMessage 不从共享态回放,
    // 语义与改造前一致(只有本次挂载之后到达的帧才算"最新一条")。
    setConnectedState(socket.connected)
    return () => {
      socket.listeners.delete(listener)
      release(key)
    }
  }, [token, baseUrl])

  return { connected, lastMessage }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
