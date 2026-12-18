// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 平台特有:依赖 RN 的 config(WS_BASE_URL)与本端日志约定,不适合共享。
// 接线本体在 `src/lib/user-broadcast`(可被用例直接驱动),跨端判据在
// `@ihui/shared/chat/user-broadcast-store`(AGENTS §3 共享层优先)—— 本文件只是挂载点。

import { useEffect, useRef } from 'react'
import { conversationMetaLedger, mcpStatusLedger } from '@ihui/shared/chat'
import { queryNotificationStates } from '@ihui/api-client'

import { WS_BASE_URL } from '../lib/config'
import { rnDirectWsOptions } from '../lib/direct-ws'
import {
  attachUserBroadcast,
  resetBroadcastNotices,
  type NotificationStateActions,
} from '../lib/user-broadcast'
import { applySnapshot, reconcileNotificationState } from '../lib/notification-state-reconcile'
import { startRnChatSyncResync, stopRnChatSyncResync } from '../lib/chat-sync-resync'
import { useNotificationStore } from '../stores/notification'
import { log } from '@ihui/ui-native'

const LOG_TAG = '[user-broadcast]'

export interface UseUserBroadcastSyncOptions {
  /** 当前 access token(与挂载者同源:谁的登录态就是唯一真相) */
  token: string | null
  /** 取词口(`useI18n().t`) */
  translate: (key: string, params?: Record<string, string | number>) => string
  /** 本端已有提示口(FloatBox `showToast` 的适配);本文件不新立界面 */
  notify: (message: string) => void
  /**
   * 新会话入列表(2026-11-25):另一端新建会话时由承载列表的屏重拉抽屉。
   * 走 optsRef 传进订阅,不进依赖数组 —— 否则每次渲染新建的回调会让 WS 反复重连。
   */
  onConversationCreated?: () => void
}

/**
 * 挂载点:`apps/mobile-rn/src/screens/ChatScreen.tsx`(真正承载会话列表的那一层)。
 *
 * 依赖数组只有 token:`useI18n()` 交回的 `t` 每次渲染都是新函数(RN 侧 context value
 * 是渲染期新建的字面量),把它们放进依赖会让订阅在**每一次渲染**上重建 ——
 * 表现是连接反复断开重连,而 typecheck 与用例全都看不出来。取词与提示口走 ref。
 *
 * 登出清两张账本:账本是设备级的,而身份不是。
 */
export function useUserBroadcastSync(opts: UseUserBroadcastSyncOptions): void {
  const { token } = opts
  const optsRef = useRef(opts)
  optsRef.current = opts

  // 通知 store 的批量 action(2026-11-24):四个都是 useCallback 稳定引用,但 store 对象
  // 每次 notifications 变化都是新 useMemo 值 —— 直接进 effect 依赖会重订阅。走 ref,
  // 与 translate/notify 同一纪律。挂载点必须在 NotificationProvider 下(RootNavigator 已裹)。
  const store = useNotificationStore()
  const notificationStateRef = useRef<NotificationStateActions>({
    markAsReadByIds: store.markAsReadByIds,
    archiveByIds: store.archiveByIds,
    restoreByIds: store.restoreByIds,
    deleteByIds: store.deleteByIds,
  })
  notificationStateRef.current = {
    markAsReadByIds: store.markAsReadByIds,
    archiveByIds: store.archiveByIds,
    restoreByIds: store.restoreByIds,
    deleteByIds: store.deleteByIds,
  }
  // 权威对账要现读本地 ids;store 对象每次通知变化都是新值,同样走 ref 不进依赖。
  const localIdsRef = useRef<string[]>([])
  localIdsRef.current = store.notifications.map((n) => n.id)
  const everConnectedRef = useRef(false)

  useEffect(() => {
    if (!token) {
      conversationMetaLedger.clear()
      mcpStatusLedger.clear()
      resetBroadcastNotices()
      // 身份面退场 ⇒ gap 待办也失去意义,泵必须同批停止(否则残留订阅会继续追问旧会话)
      stopRnChatSyncResync()
      everConnectedRef.current = false
      return
    }
    // 每次建订阅(登录/换账号)重置首连标志:首连不拉权威快照(通知加载链路负责),
    // 只有曾经连上后的再次 open 才是需要补帧的重连边沿。
    everConnectedRef.current = false
    let cancelled = false
    const sub = attachUserBroadcast({
      baseUrl: WS_BASE_URL,
      token,
      ...rnDirectWsOptions,
      translate: (key, params) => optsRef.current.translate(key, params),
      notify: (message) => optsRef.current.notify(message),
      // 新会话:只把事件交给屏(它持列表真相),本层不插行(见 deps 注释)。
      onConversationCreated: () => optsRef.current.onConversationCreated?.(),
      // 通知状态翻转投影:闭包读 ref,store 对象变化不重建订阅(见上方 ref 注释)。
      notificationStateActions: {
        markAsReadByIds: (ids) => notificationStateRef.current.markAsReadByIds(ids),
        archiveByIds: (ids) => notificationStateRef.current.archiveByIds(ids),
        restoreByIds: (ids) => notificationStateRef.current.restoreByIds(ids),
        deleteByIds: (ids) => notificationStateRef.current.deleteByIds(ids),
      },
      // 本端没有 logger 出口(与 use-ui-control-bridge 同一约定:连接类失败只 console.warn,
      // 刷屏的 toast 会把"AI 在用"读成"手机坏了")。只打事件名,不打载荷内容。
      onUndetermined: (raw) => {
        const event =
          typeof raw === 'object' && raw !== null ? (raw as { event?: unknown }).event : undefined
        log.warn(
          // 日志行写成 ASCII:守门 70 对新增硬编码中文按文件 HEAD 存量棘轮(本文件基线 0),
          // 界面文案一律走 i18n,而 console 行不是界面文案 —— 写中文等于给自己加一笔红。
          `${LOG_TAG} unrecognized frame received: event=${typeof event === 'string' ? event : '-'}`,
        )
      },
      // 重连权威对账:WS notification:state 帧不重放,服务端背压跳帧会断连制造此边沿。
      // 首连不拉;失败静默,下次重连再试,不把"查失败"冒充已对齐。
      onConnectionState: (state) => {
        const reconnect = state === 'open' && everConnectedRef.current
        everConnectedRef.current = everConnectedRef.current || state === 'open'
        if (!reconnect) return
        void reconcileNotificationState({
          getLocalIds: () => localIdsRef.current,
          query: queryNotificationStates,
          apply: applySnapshot,
          actions: notificationStateRef.current,
          isCancelled: () => cancelled,
        })
      },
    })
    // 票 B02 / 票71 phase 2:gap-resync 泵与订阅同生命周期(有登录态才建;
    // 泵只订阅共享 store,不依赖 WS 是否建成 —— 没帧就不会有 gap)。
    startRnChatSyncResync()
    return () => {
      cancelled = true
      sub?.close()
      stopRnChatSyncResync()
    }
  }, [token])
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
