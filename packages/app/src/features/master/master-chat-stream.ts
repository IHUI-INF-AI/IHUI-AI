/**
 * 「AI 总管」会话数据层的流式路线（2026-12-10 O76 第三十刀；2026-12-22 收口共享协议）。
 *
 * 这里只做「接流、切帧、拼文本、认出会话号」；切帧与事件解码、过渡语/答案/阶段推进
 * 都走 `@ihui/shared/master/chat`，与 Web 端同一份判据，落气泡与状态仍由 hook 通过
 * flush/onSession 回灌 —— 所以本文件不 import React，也不持有任何状态。
 *
 * 语义约定：`handled=false` 表示这条端不支持流式或通道断了，调用方应撤掉占位气泡、
 * 原地回落非流式；绝不能让用户读成「这个功能坏了」。
 */
import { masterStageText } from '@ihui/shared'
import {
  INITIAL_MASTER_TURN_STATE,
  masterTurnText,
  parseMasterSseEvent,
  reduceMasterTurn,
  toMasterToolCalls,
  type MasterTurnState,
} from '@ihui/shared/master/chat'
import { createSseParser } from './sse-parse'
import { resolveMasterT } from './master-i18n'
import {
  type MasterMemoryDistilled,
  type MasterStreamStarter,
  type MasterToolCallView,
} from './master-chat-types'

export interface StreamReplyOptions {
  apiBase: string
  body: string
  stream: MasterStreamStarter
  /** 把已拼好的正文写进气泡（由 hook 提供，带索引越界守卫） */
  flush: (content: string) => void
  /** 认出新的会话号时回调（hook 负责 setSessionId + 落盘） */
  onSession: (sessionId: string) => void
  /** final 帧带回的长期记忆沉淀回执（缺省字段不回调，空回执也会通知以清旧条） */
  onMemory?: (notice: MasterMemoryDistilled | null) => void
  /** final 帧带回的工具回执（与 Web 气泡工具卡同形） */
  onTools?: (tools: MasterToolCallView[]) => void
  /** 组件是否仍挂载 */
  isAlive: () => boolean
  /** 用户点了停止：中止后不再回落非流式，也不覆盖已收到的部分回复。 */
  signal?: AbortSignal
}

export interface StreamReplyResult {
  /** 流式这条路是否走通（false = 该回落非流式） */
  handled: boolean
  /** 服务端在 error 帧里给的回执，空串表示没有 */
  error: string
}

export async function runStreamReply(options: StreamReplyOptions): Promise<StreamReplyResult> {
  const { apiBase, body, stream, flush, onSession, onMemory, onTools, isAlive, signal } = options
  const t = resolveMasterT()
  const failText = t('master.chatTypes.failText')
  let turn: MasterTurnState = INITIAL_MASTER_TURN_STATE
  let streamError = ''

  const aborted = () => signal?.aborted === true

  try {
    if (aborted()) return { handled: true, error: '' }
    flush('')
    const parser = createSseParser((evt) => {
      if (aborted()) return
      const event = parseMasterSseEvent(evt.name, evt.data, failText)
      if (!event) return
      turn = reduceMasterTurn(turn, event)
      if (event.type === 'token') {
        flush(masterTurnText(turn, ''))
      } else if (event.type === 'stage') {
        if (event.stage === 'tool_call' && !turn.answer) {
          flush(masterStageText(event.tools))
        } else if (event.stage === 'tool_result' && !turn.answer) {
          flush(t('master.chatFeed.toolRunning'))
        } else if (event.stage === 'summarize' && !turn.answer) {
          flush(t('master.chatFeed.organizing'))
        }
      } else if (event.type === 'final') {
        if (turn.finalReply?.tool_calls) {
          onTools?.(toMasterToolCalls(turn.finalReply.tool_calls))
        }
        flush(masterTurnText(turn, t('master.chatHook.emptyReply')))
      } else if (event.type === 'error') {
        streamError = event.message || failText
      }
    })

    await stream({ url: `${apiBase}/chat/stream`, body, onChunk: parser, signal })
    if (aborted() || !isAlive()) return { handled: true, error: streamError }

    if (turn.sessionId) onSession(turn.sessionId)
    if (turn.hasMemory) onMemory?.(turn.memory ?? null)
    if (!turn.finalReply && !streamError) flush(t('master.chatHook.emptyReply'))
    return { handled: true, error: streamError }
  } catch (err) {
    // 用户主动停止：这是正常收尾，不是通道故障，不能再回落非流式重发一遍。
    if (aborted() || (err instanceof Error && err.name === 'AbortError')) {
      return { handled: true, error: '' }
    }
    // 流式通道不可用(该端不支持/网络中断) ⇒ 交给调用方撤占位并回落非流式。
    return { handled: false, error: '' }
  }
}
