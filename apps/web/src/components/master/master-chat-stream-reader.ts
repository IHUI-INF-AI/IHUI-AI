// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管流式通道的「字节 → 事件」解码（2026-12-10 O76 第三十七刀），从发一轮的逻辑里抽出。
 *
 * 这一层只认协议：SSE 帧以空行结束、事件名在 `event:`、负载在 `data:`（可能多行）。
 * 它不知道"过渡语"和"答案"的区别 —— 那是业务语义，留给调用方按 stage 判定。
 * 分出来之后，发一轮那段的 else-缩进少了三层，主链才读得出来。
 */
import { runResumableSSEStream } from '@ihui/api-client'
import type { MasterReply } from './master-chat-panel-types'
import { masterErrorText } from './master-error-text'

export interface MasterStreamHandlers {
  onToken: (text: string) => void
  /** stage 事件：stage 名 + 工具名清单（调用方决定怎么翻译成人话）。 */
  onStage: (stage: string, tools: string[]) => void
  onFinal: (data: MasterReply) => void
}

/**
 * 单帧解析（不抛错）：协议错误交给调用方决定「立刻抛」还是「记下来最后抛」。
 *
 * 2026-12-12 门 73 抽出这一层的原因：直连 fetch + reader 的那条腿归并到 @ihui/api-client 的
 * runResumableSSEStream 之后，回调里抛错会被 runner 当成「本次尝试失败」触发重连 ——
 * 而 error 事件是**业务结论**，重连没有意义。所以解析层不允许抛。
 */
export function parseMasterFrame(
  frame: string,
  handlers: MasterStreamHandlers,
  onProtocolError: (message: string) => void,
): void {
  let name = 'message'
  const dataLines: string[] = []
  for (const line of frame.split(/\r?\n/)) {
    if (line.startsWith('event:')) name = line.slice(6).trim()
    else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart())
  }
  if (dataLines.length === 0) return
  let payload: Record<string, unknown>
  try {
    payload = JSON.parse(dataLines.join('\n')) as Record<string, unknown>
  } catch {
    return
  }

  if (name === 'token') {
    handlers.onToken(String(payload.text ?? ''))
    return
  }
  if (name === 'stage') {
    const tools = Array.isArray(payload.tools) ? payload.tools.map((tool) => String(tool)) : []
    handlers.onStage(String(payload.stage ?? ''), tools)
    return
  }
  if (name === 'final') {
    handlers.onFinal(payload as MasterReply)
    return
  }
  if (name === 'error') {
    onProtocolError(String(payload.message ?? masterErrorText('streamFailed')))
  }
}

/**
 * 读完整个流。协议错误（error 事件）直接抛，由调用方决定是否回落非流式；
 * 帧内 JSON 坏掉只跳过该帧 —— 一个坏帧不该废掉整轮回答。
 */
export async function readMasterStream(response: Response, handlers: MasterStreamHandlers) {
  if (!response.ok || !response.body) {
    throw new Error(masterErrorText('streamUnavailable', undefined, { status: response.status }))
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    // SSE 帧以空行结束；兼容 \r\n 的写法
    for (;;) {
      const match = /\r?\n\r?\n/.exec(buffer)
      if (!match) break
      const frame = buffer.slice(0, match.index)
      buffer = buffer.slice(match.index + match[0].length)
      parseMasterFrame(frame, handlers, (message) => {
        throw new Error(message)
      })
    }
  }
}

/**
 * 发起总管流式请求并读完整条流（2026-12-12 门 73）。
 *
 * 端内不再自己 fetch：走 @ihui/api-client 的 runResumableSSEStream —— Bearer、CSRF、
 * 401 续期、断线指数退避全由客户端库承担；本层只把逐行回调重新攒成 SSE 帧。
 * protocolError 先记后抛：在 onLine 里抛会被 runner 判成尝试失败而重连，业务错误不该重连。
 */
export async function runMasterChatStream(options: {
  path: string
  body: string
  signal?: AbortSignal
  handlers: MasterStreamHandlers
}): Promise<void> {
  let buffer = ''
  const state = { error: null as string | null }
  const flush = () => {
    if (!buffer) return
    const frame = buffer
    buffer = ''
    parseMasterFrame(frame, options.handlers, (message) => {
      state.error = message
    })
  }
  await runResumableSSEStream({
    url: options.path,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: options.body,
    signal: options.signal,
    credentials: 'include',
    onLine: (line) => {
      if (line === '') {
        flush()
        return
      }
      buffer += `${line}\n`
    },
  })
  flush()
  if (state.error !== null) throw new Error(state.error)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
