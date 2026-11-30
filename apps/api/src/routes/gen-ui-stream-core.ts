// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 上游 LLM SSE → 生成式 UI 专用 SSE 的纯转换器（POC 第九轮）
 *
 * 为什么不直接把 ai-service 的帧透给浏览器：
 *  - 上游帧形（`event: chunk` + `{content}` / `done` / `error`）是聊天链路的契约，
 *    改上游会波及 chat；这里只暴露「生成页面」需要的最小集：delta / done / error。
 *  - 转换器是纯函数（输入 ReadableStream，输出 write 回调），可以在单测里跑完整流，
 *    不需要起 Fastify、更不需要真模型。
 *
 * 输出帧（每条都是 `data: JSON\n\n`）：
 *  {"type":"delta","content":"..."}
 *  {"type":"done","model":"...","stub":false,"usage":{...}}
 *  {"type":"error","message":"..."}
 */

export interface GenUiSseSink {
  write: (chunk: string) => void
}

export interface GenUiStreamResult {
  text: string
  done: boolean
  error?: string
  model?: string
  stub?: boolean
  usage?: unknown
  /** 上游原始帧数（含心跳/未知帧），用于日志 */
  frames: number
}

function sseFrame(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`
}

export async function pipeLlmStreamToGenUiSse(
  body: ReadableStream<Uint8Array>,
  sink: GenUiSseSink,
): Promise<GenUiStreamResult> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  const result: GenUiStreamResult = { text: '', done: false, frames: 0 }

  let buffer = ''
  let eventName = ''
  let dataLines: string[] = []

  const flushFrame = (): void => {
    if (dataLines.length === 0) {
      eventName = ''
      return
    }
    const data = dataLines.join('\n').trim()
    dataLines = []
    const currentEvent = eventName
    eventName = ''
    if (!data || data === '[DONE]') return

    let payload: Record<string, unknown>
    try {
      payload = JSON.parse(data) as Record<string, unknown>
    } catch {
      return
    }

    result.frames += 1
    const type = currentEvent || (typeof payload.type === 'string' ? payload.type : '')

    if (type === 'chunk') {
      const content = typeof payload.content === 'string' ? payload.content : ''
      if (content) {
        result.text += content
        sink.write(sseFrame({ type: 'delta', content }))
      }
      return
    }

    if (type === 'done') {
      result.done = true
      result.model = typeof payload.model === 'string' ? payload.model : undefined
      result.stub = typeof payload.stub === 'boolean' ? payload.stub : undefined
      result.usage = payload.usage
      sink.write(
        sseFrame({ type: 'done', model: result.model, stub: result.stub, usage: result.usage }),
      )
      return
    }

    if (type === 'error') {
      const message =
        typeof payload.message === 'string'
          ? payload.message
          : typeof payload.error_message === 'string'
            ? payload.error_message
            : '上游模型调用失败'
      result.error = message
      sink.write(sseFrame({ type: 'error', message }))
    }
    // 其他命名帧（usage/heartbeat/custom）一律忽略：生成页面不需要
  }

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      let nl: number
      while ((nl = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, nl).replace(/\r$/, '')
        buffer = buffer.slice(nl + 1)

        if (line === '') {
          flushFrame()
          continue
        }
        if (line.startsWith(':')) continue // 心跳
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim()
          continue
        }
        if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).replace(/^\s/, ''))
        }
      }
    }
    // 尾帧：上游最后少一个空行时也要认领（与仓内 sse-frame-accumulator 的 salvage 同口径）
    buffer += decoder.decode()
    if (buffer.trim()) {
      const tail = buffer.trim()
      if (tail.startsWith('data:')) dataLines.push(tail.slice(5).replace(/^\s/, ''))
    }
    flushFrame()
  } finally {
    reader.releaseLock()
  }

  return result
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
