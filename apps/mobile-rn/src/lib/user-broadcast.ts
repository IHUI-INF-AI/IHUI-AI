// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 平台适配层(D153b / D154,2026-09-30 立)—— App(RN)端接 per-user 广播的最小可用链路。
//
// 与小程序端同一分层:跨端判据住在 `@ihui/shared/chat/user-broadcast-store`,
// 本文件只做「把共享订阅出口接到账本 + 通过 deps 交回的提示口说话」,
// 挂载点在 `hooks/use-user-broadcast-sync.ts`。
// 分成两层的理由:用例必须在 vitest 下驱动**同一条接线**,所以这一层不 import
// 导航 / 认证 store / FloatBox —— 那些由调用方注入。
//
// 票面拍板(V4 §11.3 D153 第 6 栏 / D154 第 8 栏③):
//  - 会话元数据:收到 `conversation:updated` ⇒ 就地改掉本端已知的行值(抽屉里的会话标题),
//    并明示 `chat.meta.pullOnly`。**这一端不能照抄"小程序端…"的措辞**(所以语包
//    `packages/i18n/messages/mobile-rn/*` 里有 override):App 不会被切后台挂起,
//    但抽屉是**懒加载**的(没打开过就没有行 ⇒ 账本无从覆盖),而且分页/排序不是一条推送能重算的,
//    所以同样不得声明"实时完备" —— 把没判到说成已同步是本仓最高频的失效型。
//  - MCP 状态:收到 `mcp:status` ⇒ 状态行(`chat.mcp.state.*`)+ `chat.mcp.mobileSettingsHint`
//    (本端没有 MCP 管理面,只给话不给按钮)。
//
// 三条不可漂的写法:
//  ① 连接只走共享出口 `subscribeUserBroadcast`(设备级单例 + 引用计数);端内不得
//    `new WebSocket` 再解析一遍帧,也不得抄第二份事件名清单;
//  ② 提示出口**复用本端已有的 FloatBox**(由调用方注入 `notify`),不新立 UI 面 ——
//    新立一面会触发 AGENTS §17 的运行时 DOM 自验,而 RN 界面本机渲染不了,
//    那条验收就会变成"写了但没人验过"的第二格;
//  ③ 未登录不建连(返回 null 而不是"假装已订阅")。

import {
  subscribeUserBroadcast,
  type UserBroadcastConnectionState,
  type UserBroadcastSubscription,
} from '@ihui/api-client'
import type { WebSocketLike } from '@ihui/api-client'
import {
  CHAT_SYNC_EVENT_NAMES,
  type ChatMessageCreatedEvent,
  type ChatMessagePatchedEvent,
  type ChatMessageTerminalEvent,
  type ConversationCreatedData,
  type ConversationUpdatedEvent,
  type McpStatusEvent,
  type NotificationStateEvent,
} from '@ihui/types'
import {
  conversationMetaLedger,
  mcpStatusLedger,
  mcpStatusMessage,
  MCP_MOBILE_SETTINGS_HINT_KEY,
} from '@ihui/shared/chat'

import { chatSyncRnStoreApi } from '../stores/chat-sync'

/** 已提示过的帧指纹上限:RN 前台可连续数小时,不得无界增长 */
const NOTICE_SEEN_LIMIT = 200
const noticeSeen = new Set<string>()

function rememberNotice(key: string): boolean {
  if (noticeSeen.has(key)) return false
  noticeSeen.add(key)
  if (noticeSeen.size > NOTICE_SEEN_LIMIT) {
    for (const old of Array.from(noticeSeen).slice(0, noticeSeen.size - NOTICE_SEEN_LIMIT)) {
      noticeSeen.delete(old)
    }
  }
  return true
}

/** 用例隔离与显式复位用(业务路径不调) */
export function resetBroadcastNotices(): void {
  noticeSeen.clear()
}

export interface UserBroadcastAdapterDeps {
  /** WS 换票/广播基址(真机取 `src/lib/config` 的 WS_BASE_URL,与 REST 分域) */
  baseUrl: string
  /** 当前 access token;为空 ⇒ 一条连接都不建 */
  token: string | null
  /** 取词口(真机 = `useI18n().t`) */
  translate: (key: string, params?: Record<string, string | number>) => string
  /** 提示出口:调用方交进本端已有的 FloatBox,本文件不新立界面 */
  notify: (message: string) => void
  /**
   * WS 工厂。默认不注入 ⇒ 共享层用全局 `WebSocket`(RN 环境具备)。
   * 形参存在是为了用例可以注入假 socket;本端用例不建连,帧一律经
   * `feedUserBroadcastFrame` 从共享 hub 打进来。
   */
  webSocketFactory?: (url: string) => WebSocketLike
  /** WS 换票实现；真机传直连优先换票（RN 侧 rnDirectWsOptions.ticketProvider） */
  ticketProvider?: (accessToken: string) => Promise<string | null | undefined>
  /** 诊断出口:认不下来的帧在这里点名(真机 = console.warn,与本端桥接层同一约定) */
  onUndetermined?: (raw: unknown) => void
  /**
   * 新会话入列表(2026-11-25):另一端新建了会话 ⇒ 宿主屏自己决定怎么刷抽屉列表。
   * 本层不持列表真相(抽屉是懒加载 + 分页/排序由服务端算),乐观插行会渲染出
   * 缺字段/错排序的行 —— 所以只把事件交出去,由承载列表的那一层重拉。
   */
  onConversationCreated?: (data: ConversationCreatedData) => void
  /**
   * 连接状态出口(2026-11-24):挂载层用它识别重连边沿,拉通知权威快照对账。
   * 首连不触发对账(由通知加载链路负责),只有 everConnected 后的 open 才是重连。
   */
  onConnectionState?: (state: UserBroadcastConnectionState) => void
  /**
   * 通知状态翻转投影出口(2026-11-24):由挂载层从通知 store 取四个批量 action 注入。
   * 本文件不 import Context store(模块级函数拿不到 hook),判据零复算——六档 op 的
   * 精确分派只在下面的 applyNotificationStateFrame 里做一次,action 本身按 ids 幂等。
   */
  notificationStateActions?: NotificationStateActions
}

/** 与 shared notification store 批量 API 同形(按确切 ids、幂等、不猜不新增) */
export interface NotificationStateActions {
  markAsReadByIds: (ids: string[]) => void
  archiveByIds: (ids: string[]) => void
  restoreByIds: (ids: string[]) => void
  deleteByIds: (ids: string[]) => void
}

/**
 * notification:state 六档 → 通知 store 的精确投影。
 *
 * 只按载荷 `ids`(服务端落库结果)改本地已有条目,不重算角标、不猜不新增。
 * `read-all` 也带确切 ids,故与 read 同口径(不用无条件全量置读洗掉本地尚未收到的新通知)。
 * `changedBy` 本端回声同样应用(幂等),不在这里判身份——判身份需要 userId,会引入反向依赖;
 * 幂等 action 让回声与远端翻转走同一条路径,结果一致。
 */
function applyNotificationStateFrame(
  evt: NotificationStateEvent,
  actions: NotificationStateActions | undefined,
  onUndetermined: ((raw: unknown) => void) | undefined,
): void {
  if (!actions) {
    // 没注入投影出口 = 端点形态不支持(例如调用方还没接通知面板):点名,不静默丢弃。
    onUndetermined?.({ event: evt.event, reason: 'notification-state-no-sink' })
    return
  }
  const { op, ids } = evt.data
  switch (op) {
    case 'read':
    case 'read-all':
      actions.markAsReadByIds(ids)
      return
    case 'archive':
      actions.archiveByIds(ids)
      return
    case 'restore':
      actions.restoreByIds(ids)
      return
    case 'delete':
    case 'delete-all':
      actions.deleteByIds(ids)
      return
    default:
      // 契约构造器已拒未知 op;走到这里说明载荷被绕过伪造 ⇒ 点名,不静默。
      onUndetermined?.({ event: evt.event, reason: 'notification-state-unknown-op' })
  }
}

/**
 * chat 消息面帧 → 共享 store(票 #71 RN 端接线,2026-10-31)。
 *
 * 判据零复算:`(messageId, rev)` 幂等、duplicate/stale/gap 四态、待 resync 全在
 * `@ihui/shared/chat` 的 chat-sync-store(它引用 `@ihui/types` 的契约内核)。
 * 本函数只做一件事:把**未判定 / 未接线**帧的原因交回诊断口(§0.3:认不出的帧必须
 * 点名,静默丢弃与静默分叉在用户侧是同一个症状)。
 */
function applyChatSyncFrame(
  eventName: string,
  payload: ChatMessageCreatedEvent | ChatMessagePatchedEvent | ChatMessageTerminalEvent,
  onUndetermined: ((raw: unknown) => void) | undefined,
): void {
  const outcome = chatSyncRnStoreApi.getState().applyEvent(payload)
  // 端点只打事件名与原因,不打载荷(载荷是用户消息内容)
  if (outcome.undetermined) onUndetermined?.({ event: eventName, reason: outcome.undetermined })
  if (outcome.unwired) onUndetermined?.({ event: eventName, reason: outcome.unwired })
}

/**
 * 挂上广播订阅:帧落到共享账本(列表值就地变,零 HTTP 请求),并按票面给一次性明示。
 *
 * @returns null = 没有 token(未登录)。调用方不得把 null 读成"已订阅"。
 */
export function attachUserBroadcast(
  deps: UserBroadcastAdapterDeps,
): UserBroadcastSubscription | null {
  if (!deps.token) return null

  const sub = subscribeUserBroadcast(
    {
      baseUrl: deps.baseUrl,
      tokenProvider: () => deps.token,
      ...(deps.webSocketFactory ? { webSocketFactory: deps.webSocketFactory } : {}),
      ...(deps.ticketProvider ? { ticketProvider: deps.ticketProvider } : {}),
    },
    {
      'conversation:created': (evt) => {
        deps.onConversationCreated?.((evt as { data: ConversationCreatedData }).data)
      },
      'conversation:updated': (evt) => {
        const e = evt as ConversationUpdatedEvent
        const { changed, known } = conversationMetaLedger.apply(e)
        if (known && changed.length === 0) return
        const message = deps.translate('chat.meta.pullOnly')
        if (message && rememberNotice(`meta|${e.data.conversationId}|${e.data.at}`))
          deps.notify(message)
      },
      'mcp:status': (evt) => {
        const e = evt as McpStatusEvent
        if (!mcpStatusLedger.apply(e)) return
        const line = mcpStatusMessage(e)
        // 连上 / 未知档 ⇒ 没有要说的话(未知档由 onUndetermined 点名,不在这里静默)
        if (!line) return
        const text = deps.translate(line.key, line.params)
        const hint = deps.translate(MCP_MOBILE_SETTINGS_HINT_KEY)
        const message = [text, hint].filter((s) => s.length > 0).join(' · ')
        const attempt = e.data.attempt ?? '-'
        if (message && rememberNotice(`mcp|${e.data.server}|${e.data.state}|${attempt}`))
          deps.notify(message)
      },
      // 票 #71(2026-10-31):chat 消息面房间广播 → 共享 store。
      // 键位用 @ihui/types 的契约常量做计算属性 ⇒ 端内不出现帧名字面量(§0.6 单一真相源)。
      [CHAT_SYNC_EVENT_NAMES.MESSAGE_CREATED]: (evt) => {
        applyChatSyncFrame(evt.event, evt.data, deps.onUndetermined)
      },
      [CHAT_SYNC_EVENT_NAMES.MESSAGE_PATCHED]: (evt) => {
        applyChatSyncFrame(evt.event, evt.data, deps.onUndetermined)
      },
      // 终态帧本票**不投影**;但未接线的帧必须被点名,不得静默 —— 只计数不写状态。
      [CHAT_SYNC_EVENT_NAMES.MESSAGE_TERMINAL]: (evt) => {
        applyChatSyncFrame(evt.event, evt.data, deps.onUndetermined)
      },
      // 通知状态翻转(2026-11-24):键位用契约封闭集的字面量(与 web 消费端同款;
      // USER_BROADCAST_EVENT_NAMES 无逐项常量键),分派只走上面一个出口,端内零复算。
      'notification:state': (evt) => {
        applyNotificationStateFrame(evt, deps.notificationStateActions, deps.onUndetermined)
      },
      onUndetermined: (raw) => deps.onUndetermined?.(raw),
      onState: (state) => deps.onConnectionState?.(state),
    },
  )
  // 一次订阅 = 一份账本:`use-user-broadcast-sync` 只在 token 变化时重建订阅(重新登录/换账号),
  // 所以此处清空对齐"身份面重建"。上一位用户的会话消息不得留给下一位 ——
  // store 是设备级的,身份不是。清空发生在订阅建立之后:订阅没建成时不动既有账本。
  chatSyncRnStoreApi.getState().clear()
  return sub
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
