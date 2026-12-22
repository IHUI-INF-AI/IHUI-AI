// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」会话数据层的流式路线（2026-12-10 O76 第三十刀），从 use-master-chat 内原样抽出。
 *
 * 这里只做"接流、切帧、拼文本、认出会话号"，落气泡与状态仍由 hook 通过 flush/onSession 回灌 ——
 * 所以本文件不 import React，也不持有任何状态。
 *
 * 语义约定：`handled=false` 表示这条端不支持流式或通道断了，调用方应撤掉占位气泡、
 * 原地回落非流式；绝不能让用户读成"这个功能坏了"。
 */
import { createSseParser } from './sse-parse'
import {
  failText,
  type ChatPayload,
  type MasterMemoryDistilled,
  type MasterStreamStarter,
} from './master-chat-types'
import { resolveMasterT } from './master-i18n'

interface StreamReplyOptions {
  apiBase: string
  body: string
  stream: MasterStreamStarter
  /** 把已拼好的正文写进气泡（由 hook 提供，带索引越界守卫） */
  flush: (content: string) => void
  /** 认出新的会话号时回调（hook 负责 setSessionId + 落盘） */
  onSession: (sessionId: string) => void
  /** final 帧带回的长期记忆沉淀回执（缺省字段不回调，空回执也会通知以清旧条） */
  onMemory?: (notice: MasterMemoryDistilled | null) => void
  /** 组件是否仍挂载 */
  isAlive: () => boolean
  /** 用户点了停止：中止后不再回落非流式，也不覆盖已收到的部分回复。 */
  signal?: AbortSignal
}

interface StreamReplyResult {
  /** 流式这条路是否走通（false = 该回落非流式） */
  handled: boolean
  /** 服务端在 error 帧里给的回执，空串表示没有 */
  error: string
}

export async function runStreamReply(options: StreamReplyOptions): Promise<StreamReplyResult> {
  const { apiBase, body, stream, flush, onSession, onMemory, isAlive, signal } = options
  let assembled = ''
  let finalSid: string | undefined
  let finalMemory: MasterMemoryDistilled | null | undefined
  let streamError = ''

  const aborted = () => signal?.aborted === true

  try {
    if (aborted()) return { handled: true, error: '' }
    flush('')
    const parser = createSseParser((evt) => {
      if (aborted()) return
      try {
        if (evt.name === 'token') {
          const piece = String(JSON.parse(evt.data)?.text ?? '')
          if (piece) {
            assembled += piece
            flush(assembled)
          }
        } else if (evt.name === 'final') {
          const data = JSON.parse(evt.data) as ChatPayload
          if (data?.session_id) finalSid = data.session_id
          if (data?.memory_distilled !== undefined) {
            finalMemory = (data.memory_distilled ?? null) as MasterMemoryDistilled | null
          }
          const answer = String(data?.final_response ?? '').trim()
          // final 是权威形态:它比 token 拼起来的更完整,直接覆盖
          if (answer) {
            assembled = answer
            flush(answer)
          }
        } else if (evt.name === 'error') {
          const payload = JSON.parse(evt.data) as { message?: string }
          streamError = String(payload?.message ?? '').trim() || failText()
        }
      } catch {
        // 单帧坏掉不该打断整段:跳过它,后面的 token 继续落气泡
      }
    })

    await stream({ url: `${apiBase}/chat/stream`, body, onChunk: parser, signal })
    if (aborted() || !isAlive()) return { handled: true, error: streamError }

    if (finalSid) onSession(finalSid)
    if (finalMemory !== undefined) onMemory?.(finalMemory)
    if (!assembled && !streamError) flush(resolveMasterT()('master.chatHook.emptyReply'))
    return { handled: true, error: streamError }
  } catch (err) {
    // 用户主动停止：这是正常收尾，不是通道故障，不能再回落非流式重发一遍。
    if (aborted() || (err instanceof Error && err.name === 'AbortError')) {
      return { handled: true, error: '' }
    }
    // 流式通道不可用(该端不支持/网络中断)⇒ 交给调用方撤占位并回落非流式。
    return { handled: false, error: '' }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠