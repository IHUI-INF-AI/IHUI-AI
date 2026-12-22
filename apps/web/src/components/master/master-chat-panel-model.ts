// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ChatAttachmentInput } from '@ihui/types'
import { fetchApi } from '@ihui/api-client'
import {
  buildMasterChatBody as buildMasterChatBodyShared,
  buildMasterPageContextLine,
  projectMasterHistory,
  toMasterToolCalls as toMasterToolCallsShared,
} from '@ihui/shared/master/chat'
import {
  MASTER_MAX_ATTACHMENTS_PER_TURN,
  readMasterAttachmentContext,
  type MasterAttachmentContextBlock,
} from '@ihui/shared/master/attachments'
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
/** 与 RN 共用同一份页面坐标拼法（@ihui/shared/master/chat）。 */
export const buildPageContextLine = buildMasterPageContextLine

/** 单轮最多读几个附件 —— 与 api 层 MAX_CHAT_ATTACHMENTS 同值；判据在 shared，RN 同一份。 */
export const MAX_ATTACHMENTS_PER_TURN = MASTER_MAX_ATTACHMENTS_PER_TURN

/**
 * 把附件读成正文块（Web 传输适配）。
 *
 * 转换与失败聚合都在 @ihui/shared/master/attachments；这里只把 Web 的 fetchApi
 * 注入成转换器，并把网络异常翻成人话，避免两端各写一遍读取循环。
 */
export async function readAttachmentContext(
  files: ChatAttachmentInput[],
  translate: (key: string) => string,
): Promise<MasterAttachmentContextBlock> {
  return readMasterAttachmentContext(
    files,
    async (fileId) => {
      try {
        const payload = await fetchApi<{ markdown?: string; fileName?: string }>(
          `/api/files/${encodeURIComponent(fileId)}/convert-markdown`,
          { method: 'POST', credentials: 'include' },
        )
        if (!payload.success) {
          return {
            success: false,
            error:
              typeof payload.error === 'string'
                ? describeMasterError(new Error(payload.error), translate('attachmentReadFailed'))
                : undefined,
          }
        }
        return { success: true, markdown: payload.data?.markdown }
      } catch (err) {
        return { success: false, error: describeMasterError(err, translate('attachmentReadFailed')) }
      }
    },
    translate,
  )
}

/** 总管工具记录 → 共用消息组件的工具卡数据；形状判据在共享层，Web/RN 同一份。 */
export function toMasterToolCalls(
  records: MasterToolCallRecord[] | undefined,
): NonNullable<ChatMessage['toolCalls']> {
  return toMasterToolCallsShared(records)
}

/** 后端历史 → 共用消息形状；旧会话没有 metadata 时只回放文字。 */
export function historyMessageToChat(row: MasterHistoryMessage, index: number): ChatMessage | null {
  const projected = projectMasterHistory([row])[0]
  if (!projected) return null
  return {
    id: `master-history-${projected.role}-${index}`,
    role: projected.role,
    content: projected.content,
    createdAt: projected.createdAt ?? Date.now() + index,
    ...(projected.toolCalls.length > 0 ? { toolCalls: projected.toolCalls } : {}),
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
  return buildMasterChatBodyShared(input)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
