// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」会话数据层的取数层（2026-12-10 O76 第二十八刀），从 hook 内原样抽出。
 *
 * 三件事：历史回放折行、会话列表折行、删除一条会话。都不碰 React 状态，
 * 只把后端的 payload 折成屏能直接渲染的形状，失败回一句可直接展示的中文。
 */
import {
  projectMasterHistory,
  toMasterToolCalls,
  type MasterHistoryRow,
} from '@ihui/shared/master/chat'
import { resolveMasterT } from './master-i18n'
import type { MasterChatMessage, MasterSessionSummary } from './MasterScreen'
import type {
  ChatPayload,
  HistoryPayload,
  MasterMemoryDistilled,
  MasterRequest,
  SessionsPayload,
} from './master-chat-types'

/** 把历史消息折成气泡：只认 user/assistant 两种角色，空内容直接丢。 */
export function projectHistory(rows: HistoryPayload['messages']): MasterChatMessage[] {
  const out: MasterChatMessage[] = []
  for (const [i, turn] of projectMasterHistory(rows as MasterHistoryRow[] | undefined).entries()) {
    const content = turn.content.trim()
    if (!content) continue
    out.push({
      id: `h-${i}`,
      role: turn.role,
      content,
      ...(turn.createdAt !== null && turn.createdAt !== undefined
        ? { createdAt: turn.createdAt }
        : {}),
      ...(turn.toolCalls && turn.toolCalls.length > 0 ? { toolCalls: turn.toolCalls } : {}),
      ...(turn.acceptance ? { acceptance: turn.acceptance } : {}),
    })
  }
  return out
}

type Outcome<T> = { ok: true; value: T } | { ok: false; message: string }

/** 读一段会话历史（服务端最多给 60 条）。失败时把 message 交回给调用方决定是否上屏。 */
export async function fetchSessionHistory(
  request: MasterRequest,
  apiBase: string,
  sessionId: string,
): Promise<Outcome<MasterChatMessage[]>> {
  const t = resolveMasterT()
  try {
    const res = await request<HistoryPayload>(`${apiBase}/chat/history`, {
      params: { session_id: sessionId, limit: 60 },
    })
    if (!res.success) return { ok: false, message: t('master.chatFeed.historyFailed') }
    return { ok: true, value: projectHistory(res.data?.messages) }
  } catch {
    return { ok: false, message: t('master.chatFeed.network') }
  }
}

/** 取会话列表。读失败不上屏：抽屉给空态就够，别为了一个侧栏打断主对话。 */
export async function fetchSessionList(
  request: MasterRequest,
  apiBase: string,
): Promise<MasterSessionSummary[]> {
  const t = resolveMasterT()
  try {
    const res = await request<SessionsPayload>(`${apiBase}/chat/sessions`, {
      params: { limit: 50 },
    })
    if (!res.success) return []
    const rows = res.data?.sessions ?? []
    const out: MasterSessionSummary[] = []
    for (const row of rows) {
      const sid = String(row?.session_id ?? '')
      if (!sid) continue
      out.push({
        sessionId: sid,
        title: String(row?.title ?? '').trim() || t('master.chatFeed.untitledSession'),
        lastMessage: String(row?.last_message ?? '').trim(),
        ...(row?.updated_at ? { updatedAt: String(row.updated_at) } : {}),
      })
    }
    return out
  } catch {
    return []
  }
}

/** 删一条会话。返回 ok=false 时调用方上屏一句回执，其它情况安静处理。 */
export async function deleteSessionById(
  request: MasterRequest,
  apiBase: string,
  sessionId: string,
): Promise<Outcome<undefined>> {
  const t = resolveMasterT()
  try {
    const res = await request<{ session_id?: string }>(
      `${apiBase}/chat/sessions/${encodeURIComponent(sessionId)}`,
      { method: 'DELETE' },
    )
    if (!res.success) return { ok: false, message: t('master.chatFeed.deleteFailed') }
    return { ok: true, value: undefined }
  } catch {
    return { ok: false, message: t('master.chatFeed.network') }
  }
}

/** 改一条会话标题（总管与单聊同一条 PATCH 端点，Q4-01 chat_rename 直连入口）。 */
export async function renameSessionById(
  request: MasterRequest,
  apiBase: string,
  sessionId: string,
  title: string,
): Promise<Outcome<string>> {
  const t = resolveMasterT()
  const trimmed = title.trim()
  if (!trimmed) return { ok: false, message: t('master.chatFeed.renameFailed') }
  try {
    const res = await request<{ session_id?: string; title?: string }>(
      `${apiBase}/chat/sessions/${encodeURIComponent(sessionId)}`,
      { method: 'PATCH', body: JSON.stringify({ title: trimmed }) },
    )
    if (!res.success) return { ok: false, message: t('master.chatFeed.renameFailed') }
    return { ok: true, value: String(res.data?.title ?? trimmed).trim() || trimmed }
  } catch {
    return { ok: false, message: t('master.chatFeed.network') }
  }
}

/** 非流式发一轮（也是流式不可用时的兜底）。失败时同时给出侧栏回执与气泡文案。 */
export async function postChatOnce(
  request: MasterRequest,
  apiBase: string,
  body: string,
): Promise<
  | {
      ok: true
      value: {
        sessionId?: string
        answer: string
        memory?: MasterMemoryDistilled | null
        toolCalls?: ReturnType<typeof toMasterToolCalls>
      }
    }
  | { ok: false; message: string; bubble: string }
> {
  const t = resolveMasterT()
  try {
    const res = await request<ChatPayload>(`${apiBase}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    })
    if (!res.success) {
      return {
        ok: false,
        message: t('master.chatFeed.masterUnavailable'),
        bubble: t('master.chatFeed.bubbleUnavailable'),
      }
    }
    const data = res.data
    return {
      ok: true,
      value: {
        ...(data?.session_id ? { sessionId: data.session_id } : {}),
        answer: (data?.final_response ?? '').trim(),
        ...(data?.memory_distilled !== undefined ? { memory: data.memory_distilled ?? null } : {}),
        ...(data?.tool_calls ? { toolCalls: toMasterToolCalls(data.tool_calls) } : {}),
      },
    }
  } catch {
    return {
      ok: false,
      message: t('master.chatFeed.network'),
      bubble: t('master.chatFeed.bubbleNetwork'),
    }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
