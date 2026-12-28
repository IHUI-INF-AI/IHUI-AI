// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 流式首帧探针（POC 第十轮）
 *
 * 为什么需要它：
 *  - ai-service 对「模型不存在/额度不够」这类错误，HTTP 仍是 200，错误放在 SSE 的
 *    `event: error` 首帧里。只看 response.status 会把失败当成功，等浏览器收到 error 时
 *    已经无法换模型了。
 *  - 所以提交响应前先读「第一个有意义的帧」：正文（chunk/delta）或 done 才放行；
 *    首帧就是 error 则取消这条流、换下一档。读过的字节原样缓存并回放，不丢内容。
 *
 * 边界：只探首帧，不预读整条流；一旦确认是正文就立刻提交，首 token 延迟不变。
 * 首帧前超时按「放行」处理（模型可能只是慢），避免为了降级多花一次调用。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import type { GenUiStreamProbe } from './gen-ui-model-plan.js'

interface ProbeOptions {
  signal?: AbortSignal
  /** 等首帧的上限；超时按放行处理，不换模型 */
  timeoutMs?: number
}

type FrameKind = 'ignore' | 'content' | 'done' | 'error'

interface FrameInfo {
  kind: FrameKind
  message?: string
}

/** 解析单帧：只看 event 名与 data 里的 type；解析不了的一律忽略 */
function classifyFrame(frame: string): FrameInfo {
  let event = ''
  const dataLines: string[] = []

  for (const rawLine of frame.split('\n')) {
    const line = rawLine.replace(/\r$/, '')
    if (line.startsWith(':')) continue
    if (line.startsWith('event:')) {
      event = line.slice(6).trim()
      continue
    }
    if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^\s/, ''))
  }

  if (dataLines.length === 0) return { kind: 'ignore' }
  const data = dataLines.join('\n').trim()
  if (!data || data === '[DONE]') return { kind: 'done' }

  let payload: Record<string, unknown>
  try {
    payload = JSON.parse(data) as Record<string, unknown>
  } catch {
    return { kind: 'ignore' }
  }

  const type = event || (typeof payload.type === 'string' ? payload.type : '')

  if (type === 'error' || payload.error === true) {
    const message =
      typeof payload.message === 'string'
        ? payload.message
        : typeof payload.error_message === 'string'
          ? payload.error_message
          : data.slice(0, 200)
    return { kind: 'error', message }
  }
  if (type === 'done') return { kind: 'done' }
  if (type === 'chunk' || type === 'delta') {
    return typeof payload.content === 'string' && payload.content.length > 0
      ? { kind: 'content' }
      : { kind: 'ignore' }
  }
  return { kind: 'ignore' }
}

interface StreamReadResult {
  done: boolean
  value?: Uint8Array
}

/** 把已读的原始字节 + 未读完的 reader 拼回一条流，保证探针不吞内容 */
function replayBody(
  chunks: Uint8Array[],
  reader: ReadableStreamDefaultReader<Uint8Array>,
  pendingRead?: Promise<StreamReadResult>,
): ReadableStream<Uint8Array> {
  let index = 0
  let pending = pendingRead
  let finished = false

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (finished) {
        controller.close()
        return
      }
      if (index < chunks.length) {
        controller.enqueue(chunks[index]!)
        index += 1
        return
      }
      // 超时返回时，探针那次 read 还挂在流上；必须先认领它，否则首个字节会被丢掉
      const next = pending
      pending = undefined
      try {
        const { done, value } = next ? await next : await reader.read()
        if (done) {
          finished = true
          controller.close()
        } else {
          controller.enqueue(value!)
        }
      } catch (error) {
        finished = true
        controller.error(error)
      }
    },
    cancel(reason) {
      return reader.cancel(reason).catch(() => undefined)
    },
  })
}

function readyBody(
  chunks: Uint8Array[],
  reader: ReadableStreamDefaultReader<Uint8Array>,
  firstType: GenUiStreamProbe['firstType'],
  pendingRead?: Promise<StreamReadResult>,
): GenUiStreamProbe {
  return { ok: true, body: replayBody(chunks, reader, pendingRead), firstType }
}

/**
 * 探首帧：
 * - `error` 首帧 → `{ok:false,error}`，流已取消；
 * - 正文/done 首帧 → `{ok:true,body}`，body 可被下游正常消费；
 * - 首帧前结束 → `{ok:false}`；
 * - 首帧前超时 → `{ok:true,firstType:'timeout'}`（放行，不换档）。
 */
export async function probeGenUiStream(
  body: ReadableStream<Uint8Array>,
  options: ProbeOptions = {},
): Promise<GenUiStreamProbe> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  const chunks: Uint8Array[] = []
  let buffer = ''

  const timeoutMs = options.timeoutMs ?? 10_000
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeoutPromise = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), timeoutMs)
    ;(timer as { unref?: () => void }).unref?.()
  })

  try {
    while (true) {
      const pendingRead = reader.read()
      const outcome = await Promise.race([
        pendingRead.then((result) => ({ kind: 'read' as const, result })),
        timeoutPromise.then(() => ({ kind: 'timeout' as const })),
      ])

      if (outcome.kind === 'timeout') {
        return readyBody(chunks, reader, 'timeout', pendingRead)
      }

      const { done, value } = outcome.result
      if (done) {
        buffer += decoder.decode()
        // 尾帧少空行的情况：把残留当最后一帧再认一次
        if (buffer.trim()) {
          const tail = classifyFrame(buffer)
          if (tail.kind === 'error') {
            await reader.cancel().catch(() => undefined)
            return { ok: false, error: tail.message ?? '上游首帧报错' }
          }
          if (tail.kind === 'content' || tail.kind === 'done') {
            return readyBody(chunks, reader, tail.kind)
          }
        }
        return { ok: false, error: '上游在首帧前结束' }
      }

      if (value) {
        chunks.push(value)
        buffer += decoder.decode(value, { stream: true }).replaceAll('\r\n', '\n')
      }

      let split: number
      while ((split = buffer.indexOf('\n\n')) !== -1) {
        const frame = buffer.slice(0, split)
        buffer = buffer.slice(split + 2)
        const info = classifyFrame(frame)
        if (info.kind === 'error') {
          await reader.cancel().catch(() => undefined)
          return { ok: false, error: info.message ?? '上游首帧报错' }
        }
        if (info.kind === 'content' || info.kind === 'done') {
          return readyBody(chunks, reader, info.kind)
        }
      }

      // 非 SSE 的异常长前导：不无限等，直接放行让下游按原样处理
      if (buffer.length > 65_536) {
        return readyBody(chunks, reader, 'content')
      }
    }
  } catch (error) {
    if (options.signal?.aborted) {
      await reader.cancel().catch(() => undefined)
      return { ok: false, error: '客户端已取消' }
    }
    return {
      ok: false,
      error: errorMessage(error),
    }
  } finally {
    if (timer) clearTimeout(timer)
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
