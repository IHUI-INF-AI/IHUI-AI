// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」会话数据层的类型与常量（2026-12-10 O76 第二十八刀），从 hook 内原样抽出。
 */
import type { MasterChatMessage, MasterSessionSummary } from './MasterScreen'
import type { ChatAttachmentInput } from '@ihui/types'
import type {
  MasterHistoryRow,
  MasterMemoryDistilled,
  MasterPageContext,
  MasterReply,
  MasterToolCallView,
  MasterUndoChange,
} from '@ihui/shared/master/chat'

export type {
  MasterHistoryRow,
  MasterMemoryDistilled,
  MasterPageContext,
  MasterToolCallView,
  MasterUndoChange,
}

/**
 * 会话列表里的一条沿用屏体的同名类型(定义在 MasterScreen.tsx)。
 * 不在本文件另立一份:两处同名同形必然漂移,而屏要拿它渲染抽屉。
 */
export type { MasterSessionSummary }

/** 一轮发送的可选附件上下文（与 Web 总管同一份 attachment_context 字段）。 */
export interface MasterSendOptions {
  /** 已上传附件（只取名字拼进用户气泡；缺省不带） */
  attachments?: ChatAttachmentInput[]
  /** 附件正文块（发送前由 readMasterAttachmentContext 生成） */
  attachmentContext?: string
  /** 附件读取失败的系统提示（有则在用户气泡后追加一条 system 消息） */
  attachmentFailuresText?: string
}

/** 存储适配器。RN 的 AsyncStorage 与 Taro storage 都是同步/异步混用,统一成 Promise 口径。 */
export interface MasterChatStorage {
  getItem(key: string): Promise<string | null>
  setItem(key: string, value: string): Promise<void>
  removeItem(key: string): Promise<void>
}

export type MasterRequest = <T>(
  url: string,
  init?: {
    method?: string
    headers?: Record<string, string>
    body?: string
    params?: Record<string, string | number>
  },
) => Promise<{ success: boolean; data?: T; message?: string; status?: number }>

/**
 * 流式通道的注入口(2026-12-04)。
 *
 * 为什么要注入而不是在共享层直接 fetch:RN 的 fetch 没有 response.body(读不了增量),
 * 小程序要走 Taro.request 的 enableChunked —— 两端的"怎么读"天然不同。
 * 但"读到之后怎么切帧"是同一件事,已抽到 sse-parse.ts,所以这里只要一个
 * "给我 URL 和 body,我给你丢文本块"的最小契约。
 *
 * 实现方只管把每个文本块交给 onChunk;解析、落气泡、收尾都在本 hook 内完成。
 * 抛异常 = 这条端不支持流式,hook 会自动回落到非流式,不是功能不可用。
 */
export interface MasterStreamRequest {
  url: string
  body: string
  onChunk: (text: string) => void
  /** 共享层取消本轮时传入；实现方应中止底层连接（不支持则忽略，状态层仍按轮次号丢弃旧结果）。 */
  signal?: AbortSignal
}

export type MasterStreamStarter = (req: MasterStreamRequest) => Promise<void>

/** 本轮长期记忆沉淀回执（与 Web 同形，类型来自共享层）。 */
export type ChatPayload = MasterReply

export interface SessionsPayload {
  sessions?: Array<{
    session_id?: string
    title?: string
    last_message?: string
    updated_at?: string
  }>
}

export interface HistoryPayload {
  session_id?: string
  messages?: MasterHistoryRow[]
}

export interface UseMasterChatOptions {
  request: MasterRequest
  /** 可选流式通道。缺省或不支持时 send 自动走非流式,调用方不必分两套。 */
  stream?: MasterStreamStarter
  storage?: MasterChatStorage
  /** 上次会话 ID 的落盘键;两端共用同一个键名,便于将来做跨端互通 */
  storageKey?: string
  /** 总管接口前缀;少了它,后面接 web 同款网关时不必改三处 */
  apiBase?: string
  /**
   * 历史回放前缀（默认同 apiBase）。
   * 单聊的会话列表/流式在 `/api/master/chat/{id}/chat` 下，而历史接口是三端共用的
   * `/api/master/chat/history`，故单独留一个可覆盖的前缀，不在业务层写特判。
   */
  historyBase?: string
  /** 总管名字：随请求体一起送给后端（与 Web 同字段，缺省仍按后端默认）。 */
  masterName?: string
  /** 显式模型；`auto` 或缺省不落请求体，由后端按 persona 档位选。 */
  model?: string
  /** 当前页面坐标（RN 取进入总管前的来源页）；缺省不带上。 */
  pageContext?: MasterPageContext | null
}

export interface UseMasterChatResult {
  messages: MasterChatMessage[]
  sending: boolean
  errorText: string
  sessionId: string | null
  /** 挂载即回放上次会话时为 true,宿主可借此显示骨架而不误判空态 */
  restoring: boolean
  sessions: MasterSessionSummary[]
  sessionsLoading: boolean
  send: (text: string, options?: MasterSendOptions) => Promise<void>
  /** 停止当前流式回复（已收到的部分保留；随后可立刻再次 send）。 */
  stop: () => void
  newSession: () => void
  openSession: (sessionId: string) => Promise<void>
  deleteSession: (sessionId: string) => Promise<void>
  /** 改会话标题（总管与单聊都走同一条 PATCH，失败返回可直接展示的提示）。 */
  renameSession: (sessionId: string, title: string) => Promise<{ ok: boolean; message?: string }>
  refreshSessions: () => Promise<void>
  /** 本轮长期记忆沉淀回执；null 表示这轮没有沉淀或已被收起 */
  memoryNotice: MasterMemoryDistilled | null
  dismissMemoryNotice: () => void
  /** 按 added_ids 逐条撤销刚新增的记忆；返回成功条数供宿主提示 */
  undoMemoryNotice: () => Promise<{ ok: boolean; undone: number; error?: string }>
  /** 本会话可撤回改动（与 Web 同一份 /chat/undo 台账，2026-12-30 撤回条） */
  undoChanges: MasterUndoChange[]
  undoManual?: MasterUndoChange | null
  undoing: boolean
  /** 点「撤回」：撤最近一条（或指定 changeId），返回结果供宿主提示 */
  undoLatest: (changeId?: string) => Promise<{ ok: boolean; message: string }>
}
