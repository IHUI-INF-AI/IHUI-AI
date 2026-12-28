// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 上游 SSE → 生成式 UI SSE 的转换器测试。
 *
 * 用假 ReadableStream 逐块喂，重点覆盖：
 *  - 命名帧与 data-only（type 字段）两种上游形态；
 *  - 帧被切断（半个 JSON）时不能丢内容；
 *  - 心跳 / 垃圾行过滤；
 *  - 尾帧（最后少一个空行）认领；
 *  - error 帧不冒充 done。
 */

import { describe, expect, it } from 'vitest'
import { pipeLlmStreamToGenUiSse } from '../gen-ui-stream-core'

function streamOf(parts: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const part of parts) controller.enqueue(new TextEncoder().encode(part))
      controller.close()
    },
  })
}

function collect() {
  const chunks: string[] = []
  return { chunks, sink: { write: (chunk: string) => chunks.push(chunk) } }
}

function framesOf(chunks: string[]): Record<string, unknown>[] {
  return chunks
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.startsWith('data:'))
    .map((chunk) => JSON.parse(chunk.slice(5).trim()) as Record<string, unknown>)
}

describe('pipeLlmStreamToGenUiSse', () => {
  it('event: chunk + done → 原文聚合，输出 delta/done 帧', async () => {
    const { chunks, sink } = collect()
    const upstream = streamOf([
      'event: chunk\ndata: {"content":"{\\"version\\":"}\n\n',
      'event: chunk\ndata: {"content":"\\"1.0\\"}"}\n\n',
      'event: done\ndata: {"model":"agnes-3.0-flash","usage":{"total_tokens":42},"stub":false}\n\n',
    ])

    const result = await pipeLlmStreamToGenUiSse(upstream, sink)

    expect(result.text).toBe('{"version":"1.0"}')
    expect(result.done).toBe(true)
    expect(result.error).toBeUndefined()
    expect(result.model).toBe('agnes-3.0-flash')
    expect(result.usage).toEqual({ total_tokens: 42 })
    const frames = framesOf(chunks)
    expect(frames.map((frame) => frame.type)).toEqual(['delta', 'delta', 'done'])
  })

  it('data-only 帧（type 在 JSON 里）也能识别', async () => {
    const { chunks, sink } = collect()
    const upstream = streamOf([
      'data: {"type":"chunk","content":"a"}\n\n',
      'data: {"type":"chunk","content":"b"}\n\n',
      'data: {"type":"done","model":"m","stub":true}\n\n',
    ])

    const result = await pipeLlmStreamToGenUiSse(upstream, sink)

    expect(result.text).toBe('ab')
    expect(result.done).toBe(true)
    expect(result.stub).toBe(true)
    expect(framesOf(chunks).map((frame) => frame.type)).toEqual(['delta', 'delta', 'done'])
  })

  it('error 帧 → 只回 error，不冒充 done', async () => {
    const { chunks, sink } = collect()
    const upstream = streamOf([
      'event: chunk\ndata: {"content":"半"}\n\n',
      'event: error\ndata: {"message":"上游超时","errorCode":"LLM_TIMEOUT"}\n\n',
    ])

    const result = await pipeLlmStreamToGenUiSse(upstream, sink)

    expect(result.text).toBe('半')
    expect(result.done).toBe(false)
    expect(result.error).toBe('上游超时')
    expect(framesOf(chunks).at(-1)).toEqual({ type: 'error', message: '上游超时' })
  })

  it('心跳与坏 JSON 被忽略，不影响后续帧', async () => {
    const { sink } = collect()
    const upstream = streamOf([
      ': keepalive\n\n',
      'data: {this is not json}\n\n',
      'event: chunk\ndata: {"content":"ok"}\n\n',
      'event: done\ndata: {"model":"m"}\n\n',
    ])

    const result = await pipeLlmStreamToGenUiSse(upstream, sink)

    expect(result.text).toBe('ok')
    expect(result.done).toBe(true)
    expect(result.frames).toBe(2)
  })

  it('尾帧没有空行结尾也能认领', async () => {
    const { sink } = collect()
    const upstream = streamOf([
      'event: chunk\ndata: {"content":"tail"}\n\n',
      'event: done\ndata: {"model":"m"}',
    ])

    const result = await pipeLlmStreamToGenUiSse(upstream, sink)

    expect(result.text).toBe('tail')
    expect(result.done).toBe(true)
    expect(result.model).toBe('m')
  })

  it('帧在任意位置被切断也不丢内容', async () => {
    const { chunks, sink } = collect()
    const raw =
      'event: chunk\ndata: {"content":"0123456789"}\n\nevent: done\ndata: {"model":"m"}\n\n'
    const parts = [raw.slice(0, 11), raw.slice(11, 30), raw.slice(30, 45), raw.slice(45)]

    const result = await pipeLlmStreamToGenUiSse(streamOf(parts), sink)

    expect(result.text).toBe('0123456789')
    expect(result.done).toBe(true)
    expect(framesOf(chunks).map((frame) => frame.type)).toEqual(['delta', 'done'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
