// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型补全的 web 适配器：把 ai-contract 的 SpecCompletion 接到
 *   - POST /api/gen-ui/generate-spec（一次性）
 *   - POST /api/gen-ui/generate-spec/stream（逐 token）
 *
 * 为什么不把 fetch 写进页面：
 *  - 合同层要能单测，就必须与传输解耦；
 *  - 换网关/换流式时只改这个文件，页面与 ai-contract 不动。
 */

'use client'

import { apiOrThrow, getToken } from '@/lib/api'
import type { SpecCompletionResult } from '../generator/ai-contract'

export interface GenerateSpecResponse extends SpecCompletionResult {
  model: string
  stub: boolean
  usage: { promptTokens: number; completionTokens: number; totalTokens: number }
}

/** 返回一个「提示词 → 模型原文」的一次性补全函数 */
export function createRemoteCompletion(): (prompt: string) => Promise<SpecCompletionResult> {
  return async (prompt: string) => {
    const data = await apiOrThrow<GenerateSpecResponse>('/api/gen-ui/generate-spec', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
      fallbackError: '模型生成失败',
    })
    return { text: data.text, model: data.model, stub: data.stub }
  }
}

interface StreamFrame {
  type?: string
  content?: string
  model?: string
  stub?: boolean
  message?: string
  attempts?: GenUiModelAttempt[]
}

/** 服务端尝试记录（降级时用于告知页面“前几个没成”） */
export interface GenUiModelAttempt {
  model: string
  usedModel?: string
  ok: boolean
  stub?: boolean
  status?: number
  chars?: number
  error?: string
}

/** 流建连成功的首帧：模型已选定；attempts 是此前失败的档位 */
export interface GenUiStreamStart {
  model?: string
  attempts?: GenUiModelAttempt[]
}

/** 生成流失败的类型：只有 truncated/network 且零字时才值得整请求重试 */
export class GenUiSseError extends Error {
  readonly kind: 'upstream' | 'truncated' | 'network' | 'http'
  readonly receivedChars: number

  constructor(message: string, kind: GenUiSseError['kind'], receivedChars = 0) {
    super(message)
    this.name = 'GenUiSseError'
    this.kind = kind
    this.receivedChars = receivedChars
  }
}

/**
 * 消费本仓 `/api/gen-ui/generate-spec/stream` 的 SSE：
 * 帧形如 `data: {"type":"delta","content":"..."}`，以 `done` 收尾，`error` 表示失败。
 * 拆帧按 `\n\n`；跨 chunk 的半个帧留在 buffer 里等下一块。
 * `start` 帧带模型与降级记录；老服务端没有该帧时忽略即可。
 */
export async function consumeGenUiSse(
  body: ReadableStream<Uint8Array>,
  onDelta?: (delta: string) => void,
  onStart?: (start: GenUiStreamStart) => void,
): Promise<SpecCompletionResult> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let text = ''
  let model: string | undefined
  let stub: boolean | undefined
  let done = false
  let failure: string | undefined

  const handleFrame = (rawFrame: string): void => {
    const data = rawFrame
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).replace(/^\s/, ''))
      .join('\n')
      .trim()
    if (!data || data === '[DONE]') return

    let frame: StreamFrame
    try {
      frame = JSON.parse(data) as StreamFrame
    } catch {
      return
    }

    if (frame.type === 'start') {
      if (typeof frame.model === 'string') model = frame.model
      onStart?.({
        model: typeof frame.model === 'string' ? frame.model : undefined,
        attempts: Array.isArray(frame.attempts) ? frame.attempts : undefined,
      })
      return
    }
    if (frame.type === 'delta' && typeof frame.content === 'string') {
      text += frame.content
      onDelta?.(frame.content)
      return
    }
    if (frame.type === 'done') {
      done = true
      if (typeof frame.model === 'string') model = frame.model
      stub = typeof frame.stub === 'boolean' ? frame.stub : undefined
      return
    }
    if (frame.type === 'error') {
      failure = typeof frame.message === 'string' ? frame.message : '模型生成失败'
    }
  }

  let readError: unknown
  try {
    while (true) {
      const { done: streamDone, value } = await reader.read()
      if (streamDone) break
      buffer += decoder.decode(value, { stream: true }).replaceAll('\r\n', '\n')

      let split: number
      while ((split = buffer.indexOf('\n\n')) !== -1) {
        const frame = buffer.slice(0, split)
        buffer = buffer.slice(split + 2)
        handleFrame(frame)
      }
    }
  } catch (error) {
    // 连接被代理/浏览器提前掐断时，最后一块可能已经带着 done 帧在 buffer 里；
    // 先把残余帧解析完，再根据是否真的收到 done 决定报错。
    readError = error
  } finally {
    reader.releaseLock()
  }

  try {
    buffer += decoder.decode()
  } catch {
    // 流已异常关闭时 TextDecoder 也可能抛错；buffer 里已有的帧仍然有效
  }
  if (buffer.trim()) handleFrame(buffer)

  if (failure) throw new GenUiSseError(failure, 'upstream', text.length)
  if (!done && !text.trim()) {
    if (readError) {
      const message = readError instanceof Error ? readError.message : String(readError)
      throw new GenUiSseError(`生成流中断：${message}`, 'network', text.length)
    }
    throw new GenUiSseError('生成流意外结束（没有收到 done 帧）', 'truncated', text.length)
  }
  // 有正文但没收到 done：不在这里丢弃。模型可能已输出完整 JSON，只是尾帧丢了；
  // 交给 generateSpecWithRetry 的校验/修复轮处理，比整段丢弃更接近真实语义。
  return { text, model, stub }
}

async function delay(ms: number, signal?: AbortSignal): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, ms))
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
}

/**
 * 返回逐 token 的补全函数。onDelta 每收到一段正文就调用一次；
 * signal 用于「停止生成」——abort 后 fetch/reader 抛 AbortError，由页面判定为手动停止。
 *
 * 断线重试：只在**一个正文字都没收到**时整请求重试一次（truncated/network）。
 * 已经收到半截再重试会把两段模型输出拼在一起，宁可报错让用户点「重新生成」。
 */
export function createRemoteStreamingCompletion(
  onDelta: (delta: string) => void,
  signal?: AbortSignal,
  onStart?: (start: GenUiStreamStart) => void,
): (prompt: string) => Promise<SpecCompletionResult> {
  const requestOnce = async (
    prompt: string,
    deliver: (delta: string) => void,
  ): Promise<SpecCompletionResult> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    }
    const token = getToken()
    if (token) headers.Authorization = `Bearer ${token}`

    let response: Response
    try {
      response = await fetch('/api/gen-ui/generate-spec/stream', {
        method: 'POST',
        headers,
        body: JSON.stringify({ prompt }),
        credentials: 'include',
        signal,
      })
    } catch (error) {
      if (signal?.aborted) throw error
      throw new GenUiSseError(
        `网络错误：${error instanceof Error ? error.message : String(error)}`,
        'network',
      )
    }

    if (!response.ok || !response.body) {
      const detail = await response.text().catch(() => '')
      throw new GenUiSseError(
        `HTTP ${response.status}${detail ? `：${detail.slice(0, 200)}` : ''}`,
        'http',
      )
    }

    let received = 0
    try {
      return await consumeGenUiSse(
        response.body,
        (delta) => {
          received += delta.length
          deliver(delta)
        },
        onStart,
      )
    } catch (error) {
      if (signal?.aborted) throw error
      if (error instanceof GenUiSseError) throw error
      throw new GenUiSseError(
        error instanceof Error ? error.message : String(error),
        'network',
        received,
      )
    }
  }

  return async (prompt: string) => {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await requestOnce(prompt, onDelta)
      } catch (error) {
        if (signal?.aborted) throw error
        const retryable =
          error instanceof GenUiSseError &&
          (error.kind === 'truncated' || error.kind === 'network') &&
          error.receivedChars === 0
        if (attempt >= 2 || !retryable) throw error
        await delay(350, signal)
      }
    }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
