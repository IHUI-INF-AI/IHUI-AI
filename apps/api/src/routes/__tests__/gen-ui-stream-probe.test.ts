// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 流式首帧探针测试（POC 第十轮）
 * 覆盖：首帧 error（含 data-only）、首帧正文、心跳/切帧、done、空流、超时放行。
 */

import { describe, expect, it } from 'vitest'
import { probeGenUiStream } from '../gen-ui-stream-probe'

function streamOf(parts: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const part of parts) controller.enqueue(new TextEncoder().encode(part))
      controller.close()
    },
  })
}

async function collect(body: ReadableStream<Uint8Array> | undefined): Promise<string> {
  if (!body) return ''
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    text += decoder.decode(value, { stream: true })
  }
  return text + decoder.decode()
}

const errorFrame = (message: string) =>
  `event: error\ndata: ${JSON.stringify({ type: 'error', message })}\n\n`
const chunkFrame = (content: string) => `event: chunk\ndata: ${JSON.stringify({ content })}\n\n`
const doneFrame = 'event: done\ndata: {}\n\n'

describe('probeGenUiStream', () => {
  it('首帧 event: error → 判定失败，并带出上游原因', async () => {
    const result = await probeGenUiStream(streamOf([errorFrame('模型不存在')]))
    expect(result.ok).toBe(false)
    expect(result.error).toContain('模型不存在')
  })

  it('首帧 data-only 的 error（无 event 名）也能识别', async () => {
    const result = await probeGenUiStream(
      streamOf([`data: ${JSON.stringify({ type: 'error', message: '额度不足' })}\n\n`]),
    )
    expect(result.ok).toBe(false)
    expect(result.error).toContain('额度不足')
  })

  it('首帧正文 → 放行；回放流内容与原始字节一致（含后续 done）', async () => {
    const source = chunkFrame('{"version":') + chunkFrame('"1.0"}') + doneFrame
    const result = await probeGenUiStream(streamOf([source]))

    expect(result.ok).toBe(true)
    expect(result.firstType).toBe('content')
    expect(await collect(result.body)).toBe(source)
  })

  it('心跳注释与跨块切帧不影响识别', async () => {
    const source = `: ping\n\n${chunkFrame('ok')}${doneFrame}`
    const cut = source.indexOf('data: {"content"')
    const result = await probeGenUiStream(
      streamOf([source.slice(0, cut + 7), source.slice(cut + 7)]),
    )

    expect(result.ok).toBe(true)
    expect(result.firstType).toBe('content')
    expect(await collect(result.body)).toBe(source)
  })

  it('首帧就是 done → 放行（空输出交给校验器，不在这里换档）', async () => {
    const result = await probeGenUiStream(streamOf([doneFrame]))
    expect(result.ok).toBe(true)
    expect(result.firstType).toBe('done')
  })

  it('首帧前就结束 → 失败，不当作成功空输出', async () => {
    const result = await probeGenUiStream(streamOf([]))
    expect(result.ok).toBe(false)
    expect(result.error).toContain('首帧前结束')
  })

  it('首帧前超时 → 按放行处理（模型可能只是慢，不重复调用）', async () => {
    const never = new ReadableStream<Uint8Array>({})
    const result = await probeGenUiStream(never, { timeoutMs: 5 })
    expect(result.ok).toBe(true)
    expect(result.firstType).toBe('timeout')
    await result.body?.cancel().catch(() => undefined)
  })

  it('尾帧少空行也能认领 error', async () => {
    const result = await probeGenUiStream(
      streamOf([`event: error\ndata: ${JSON.stringify({ message: '尾帧错误' })}`]),
    )
    expect(result.ok).toBe(false)
    expect(result.error).toContain('尾帧错误')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
