// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 个人中枢端点(2026-11-30 立,个人智能体批次 1c)。
//
// 契约对齐 apps/api/src/routes/hub.ts(prefix /api/hub):
//   GET  /api/hub/inbox       → HubInboxView(只读,按四档分组)
//   POST /api/hub/inbox/sync  → HubInboxView(读引擎面板后幂等投影)
//   POST /api/hub/turn        → HubTurnResult(一句话:建单/记一笔/压着/云机未上线)
//
// 为什么放在 @ihui/api-client 而不是 web 里裸 fetch:三端(web / RN / 桌面)要共用同一份
// 契约。这一层只要多一个端它就能复用,少一个端它也不会骗人。
//
// 时间字段一律 string(ISO):库里的 Date 过 JSON 就成字符串,端上别再当 Date 用。

import { ApiError } from '../api-error.js'
import { fetchApi } from '../client.js'

export type HubWorkItemStage = 'person' | 'working' | 'idle' | 'ended'
export type HubWorkItemChannel = 'web' | 'mobile' | 'desktop' | 'im' | 'cron' | 'github' | 'api'
export type HubWorkItemExecutor = 'local' | 'cloud'
/** 四档去向。与后端 hub-intent.ts 的 HUB_DESTINATIONS 同义。 */
export type HubDestination = 'self' | 'cloud' | 'record' | 'defer'
export type HubTurnChannel = 'web' | 'mobile' | 'desktop'

/** 一行工作项(与 packages/database work_items 同形,日期为 ISO 字符串)。 */
export interface HubWorkItem {
  id: string
  ownerUserId: string
  ticketId: string
  parentId: string | null
  title: string
  goal: string
  stage: HubWorkItemStage
  attention: string | null
  channel: HubWorkItemChannel
  workspaceId: string | null
  workspacePath: string | null
  executor: HubWorkItemExecutor
  machineId: string | null
  conversationId: string | null
  resultSummary: string | null
  artifacts: unknown[]
  unread: boolean
  createdAt: string
  startedAt: string | null
  endedAt: string | null
  updatedAt: string
}

export interface HubInboxCounts {
  needsPerson: number
  working: number
  idle: number
  ended: number
  unread: number
  total: number
}

/** 收件箱四档。组内已按创建时间倒序,端上不要再排一次。 */
export interface HubInboxView {
  needsPerson: HubWorkItem[]
  working: HubWorkItem[]
  idle: HubWorkItem[]
  ended: HubWorkItem[]
  counts: HubInboxCounts
}

export interface HubTurnInput {
  text: string
  channel?: HubTurnChannel
  /** 客户端轮次号:带上它,重发同一句不会建第二张票/第二条笔记。 */
  clientTurnId?: string
  threadId?: string
}

export interface HubTurnResult {
  disposition: string
  reason: string | null
  destination: HubDestination
  /** 命中的分流词,最多 3 个;为空表示走默认档(自己做)。 */
  matched: string[]
  ticketId: string | null
  item: HubWorkItem | null
  counts: HubInboxCounts
  dispatched: { sessionId: string; dispatchId?: string; error?: string }[]
}

async function api<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetchApi<T>(url, options)
  if (!res.success) throw new ApiError(res.error || '请求失败', res.status, res.errorCode)
  return res.data
}

/** 读收件箱(只读,不写库)。 */
export function getHubInbox(): Promise<HubInboxView> {
  return api<HubInboxView>('/api/hub/inbox')
}

/** 读引擎面板并幂等投影进工作项,返回最新四档。 */
export function syncHubInbox(): Promise<HubInboxView> {
  return api<HubInboxView>('/api/hub/inbox/sync', { method: 'POST', body: JSON.stringify({}) })
}

/**
 * 统一入口:一句话交给中枢。
 *
 * 云工作机未上线时后端回 409,message 是可以直接给人看的一句中文;
 * 端上按 status 判分支,不要按 message 文本分支(文案会改,status 不会)。
 */
export function sendHubTurn(input: HubTurnInput): Promise<HubTurnResult> {
  return api<HubTurnResult>('/api/hub/turn', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 标记已读的返回:被改的那一行 + 最新读数(端上不用再拉一次全量)。 */
export interface HubMarkReadResult {
  item: HubWorkItem
  counts: HubInboxCounts
}

/**
 * 把一条工作项标为已读(POST /api/hub/items/:id/read)。
 *
 * 只改 unread,不改 stage —— 人看过了,不等于这件事结束了。
 * 不是自己的行会拿到 404,端上按 status 分支,别按文案分支。
 */
export function markHubItemRead(itemId: string): Promise<HubMarkReadResult> {
  return api<HubMarkReadResult>(`/api/hub/items/${encodeURIComponent(itemId)}/read`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}
