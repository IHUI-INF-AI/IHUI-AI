// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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
  masterWaitText,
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

  // 等待计时（2026-12-29）：派活是同步等待，一两分钟很常见。只有一行不动的阶段话术时，
  // 用户分不清「在跑」还是「卡死」——每 5 秒把「已等 X」拼到阶段话术后面，与 Web 同一份口径
  // （@ihui/shared/master/chat 的 masterWaitText，文案键在 shared 词库 master.chatFeed 下）。
  // 答案开始流、阶段切换或本轮结束就停表，不让秒数粘在正文上。
  let waitTimer: ReturnType<typeof setInterval> | null = null
  let waitBase = ''
  let waitStart = 0
  const stopWait = () => {
    if (waitTimer) {
      clearInterval(waitTimer)
      waitTimer = null
    }
  }
  const startWait = (line: string) => {
    stopWait()
    waitBase = line.replace(/…$/, '')
    waitStart = Date.now()
    waitTimer = setInterval(() => {
      if (aborted()) return
      const span = masterWaitText(Math.round((Date.now() - waitStart) / 1000), (key, params) =>
        t(`master.chatFeed.${key}`, params),
      )
      flush(t('master.chatFeed.waiting', { base: waitBase, span }))
    }, 5000)
  }

  try {
    if (aborted()) return { handled: true, error: '' }
    flush('')
    const parser = createSseParser((evt) => {
      if (aborted()) return
      const event = parseMasterSseEvent(evt.name, evt.data, failText)
      if (!event) return
      turn = reduceMasterTurn(turn, event)
      if (event.type === 'token') {
        stopWait()
        flush(masterTurnText(turn, ''))
      } else if (event.type === 'stage') {
        if (event.stage === 'tool_call' && !turn.answer) {
          // 阶段话术走 shared 同一张 tool→词条键映射与 shared 词库（五语言），Web 同源。
          const line = masterStageText(event.tools, (key, params) =>
            t(`master.chatFeed.${key}`, params),
          )
          flush(line)
          startWait(line)
        } else if (event.stage === 'tool_result' && !turn.answer) {
          const line = t('master.chatFeed.toolRunning')
          flush(line)
          startWait(line)
        } else if (event.stage === 'summarize' && !turn.answer) {
          const line = t('master.chatFeed.organizing')
          flush(line)
          startWait(line)
        }
      } else if (event.type === 'final') {
        stopWait()
        if (turn.finalReply?.tool_calls) {
          onTools?.(toMasterToolCalls(turn.finalReply.tool_calls))
        }
        flush(masterTurnText(turn, t('master.chatHook.emptyReply')))
      } else if (event.type === 'error') {
        stopWait()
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
  } finally {
    stopWait()
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
