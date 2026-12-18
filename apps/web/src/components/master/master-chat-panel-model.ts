// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ChatAttachmentInput } from '@ihui/types'
import { fetchApi } from '@ihui/api-client'
import type { ChatMessage } from '@/stores/chat'
import { describeMasterError } from './master-error-text'
import type { MasterHistoryMessage, MasterToolCallRecord } from './master-chat-panel-types'

/**
 * 总管对话的取数与翻译层（2026-12-10 O76 第三十七刀），从 MasterChatPanel 原样抽出。
 *
 * 三件事：pane 身份常量、页面坐标拼文本、附件读成正文；再加两个"后端形状 → 共用消息形状"
 * 的翻译器。它们与 UI 状态无关，单独放一层才看得出面板本体到底在管什么。
 */

/** 总管对话专属的 pane 身份:让共用 MessageInput 的草稿/附件态与主聊天互不串扰。 */
export const MASTER_CHAT_PANE_ID = 'master-chat-panel'

/**
 * 把页面坐标拼成一段纯文本(2026-12-05 立)。
 *
 * 三行分别回答三个问题:我在哪一页、这一页叫什么、这一页现在写着什么。
 * 空行整行省略 —— 采集不到标题/提示时不写"页面标题:"这种空壳,免得模型以为
 * 那是一个空字符串的事实。
 */
export function buildPageContextLine(ctx: {
  pageName: string
  pathname: string
  heading?: string | null
  alert?: string | null
}): string {
  const lines = [`当前页面：${ctx.pageName}（${ctx.pathname}）`]
  if (ctx.heading) lines.push(`页面标题：${ctx.heading}`)
  if (ctx.alert) lines.push(`页面提示：${ctx.alert}`)
  return lines.join('\n')
}

/** 单轮最多读几个附件 —— 与 api 层 MAX_CHAT_ATTACHMENTS 同值,超出直接不读、不静默截号。 */
export const MAX_ATTACHMENTS_PER_TURN = 10

/**
 * 附件正文总预算:与 api 的 MAX_CHAT_ATTACHMENT_CHARS 同值(60k 字符,约 1.5 万 token)。
 * 超预算时截断并在正文末尾显式标注 —— 宁可让总管知道"后面还有",也不能让它以为读全了。
 */
const MAX_ATTACHMENT_CONTEXT_CHARS = 60_000

interface AttachmentContextBlock {
  context: string
  failures: string[]
}

/**
 * 把附件读成正文块(2026-12-04 立)。
 *
 * 为什么走 `/api/files/:id/convert-markdown` 而不是前端硬解:
 * PDF / 旧版 Office 在前端没有稳定的文本层,主聊天早就把抽取放在服务端
 * (`apps/api/src/services/chat-attachment-context.ts`),总管这里复用同一套,
 * 不再造第二份解析器 —— 两份解析器的结果迟早会漂。
 *
 * 失败不阻断本轮:每个没读成的文件写一条原因,由调用方作为系统消息显示,
 * 避免用户以为总管"看过了"。
 */
export async function readAttachmentContext(
  files: ChatAttachmentInput[],
  translate: (key: string) => string,
): Promise<AttachmentContextBlock> {
  const chunks: string[] = []
  const failures: string[] = []

  for (const file of files) {
    const isImage = (file.mimeType ?? '').startsWith('image/')
    if (isImage) {
      // 总管这条链是纯文本 tool loop,图片正文进不来;如实说清并给出可走的路,
      // 比塞一句"已收到图片"然后让模型瞎猜要诚实。
      failures.push(`${file.name}:${translate('attachmentImageUnreadable')}`)
      continue
    }
    try {
      const payload = await fetchApi<{ markdown?: string; fileName?: string }>(
        `/api/files/${encodeURIComponent(file.fileId)}/convert-markdown`,
        { method: 'POST', credentials: 'include' },
      )
      const markdown = payload.success ? payload.data?.markdown : undefined
      if (!payload.success || typeof markdown !== 'string' || !markdown.trim()) {
        const why = payload.success ? undefined : payload.error
        failures.push(`${file.name}:${why || translate('attachmentParseFailed')}`)
        continue
      }
      chunks.push(`【附件:${file.name}】\n${markdown.trim()}`)
    } catch (err) {
      failures.push(`${file.name}:${describeMasterError(err, translate('attachmentReadFailed'))}`)
    }
  }

  let context = chunks.join('\n\n')
  if (context.length > MAX_ATTACHMENT_CONTEXT_CHARS) {
    context = `${context.slice(0, MAX_ATTACHMENT_CONTEXT_CHARS)}\n\n(附件正文过长,已截断)`
  }
  return { context, failures }
}

/** 总管工具记录 → 共用消息组件的工具卡数据；让用户在气泡里看到真实调用，而不是只看到总结。 */
export function toMasterToolCalls(
  records: MasterToolCallRecord[] | undefined,
): NonNullable<ChatMessage['toolCalls']> {
  return (records ?? []).map((record, index) => {
    const status: 'success' | 'error' = record.ok ? 'success' : 'error'
    return {
      id: `master-tool-${index}-${record.tool ?? 'tool'}`,
      toolName: record.tool ?? 'unknown',
      args: record.arguments ?? {},
      result: record.result,
      status,
      isError: !record.ok,
      iteration: index + 1,
      durationMs: record.duration_ms,
      serverSource: 'builtin',
    }
  })
}

/** 后端历史 → 共用消息形状；旧会话没有 metadata 时只回放文字。 */
export function historyMessageToChat(row: MasterHistoryMessage, index: number): ChatMessage | null {
  if (row.role !== 'user' && row.role !== 'assistant') return null
  const toolCalls = toMasterToolCalls(Array.isArray(row.tool_calls) ? row.tool_calls : undefined)
  const parsed = row.created_at ? Date.parse(row.created_at) : Number.NaN
  return {
    id: `master-history-${row.role}-${index}`,
    role: row.role,
    content: row.content ?? '',
    createdAt: Number.isFinite(parsed) ? parsed : Date.now() + index,
    ...(toolCalls.length > 0 ? { toolCalls } : {}),
  }
}

/**
 * 一轮请求的请求体（2026-12-10 O76 第三十七刀）。
 *
 * 轮次预算只由服务端决定（master_chat.py 的 Field 默认值）。这里再写一份 6，
 * 调预算就变成两处改，前端漏改会静默把总管拉回旧上限。
 * 附件正文走 attachment_context 而不是拼进 message：message 上限 8000 字，
 * 一份 PDF 动辄数万字，拼进去只会被截掉。
 */
export function buildMasterChatBody(input: {
  message: string
  sessionId?: string
  masterName: string
  attachmentContext?: string
  pageContext?: {
    pageName: string
    pathname: string
    heading?: string | null
    alert?: string | null
  } | null
  model: string
}): string {
  const { message, sessionId, masterName, attachmentContext, pageContext, model } = input
  return JSON.stringify({
    message,
    session_id: sessionId,
    master_name: masterName,
    ...(attachmentContext ? { attachment_context: attachmentContext } : {}),
    ...(pageContext ? { page_context: buildPageContextLine(pageContext) } : {}),
    ...(model && model !== 'auto' ? { model } : {}),
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
