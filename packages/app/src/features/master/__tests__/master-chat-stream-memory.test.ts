// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'
import { runStreamReply } from '../master-chat-stream'
import type { MasterMemoryDistilled } from '../master-chat-types'

function streamOf(frames: string[]) {
  return async (req: { onChunk: (text: string) => void }) => {
    for (const frame of frames) req.onChunk(frame)
  }
}

describe('runStreamReply 记忆沉淀回执', () => {
  it('final 帧带 memory_distilled 时原样回调给 hook', async () => {
    const memories: Array<MasterMemoryDistilled | null> = []
    const result = await runStreamReply({
      apiBase: '/v1/ai/master',
      body: '{}',
      stream: streamOf([
        'event: final\ndata: {"session_id":"s1","final_response":"好的","memory_distilled":{"added":1,"merged":0,"skipped":0,"total":1,"added_ids":["m1"]}}\n\n',
      ]),
      flush: () => {},
      onSession: () => {},
      onMemory: (notice) => memories.push(notice),
      isAlive: () => true,
    })
    expect(result).toEqual({ handled: true, error: '' })
    expect(memories).toEqual([{ added: 1, merged: 0, skipped: 0, total: 1, added_ids: ['m1'] }])
  })

  it('final 帧没有 memory_distilled 字段时不回调（老后端不受影响）', async () => {
    let calls = 0
    await runStreamReply({
      apiBase: '/v1/ai/master',
      body: '{}',
      stream: streamOf(['event: final\ndata: {"session_id":"s2","final_response":"嗯"}\n\n']),
      flush: () => {},
      onSession: () => {},
      onMemory: () => {
        calls += 1
      },
      isAlive: () => true,
    })
    expect(calls).toBe(0)
  })

  it('final 帧给 null 也回调，用于清掉上一轮残留提示', async () => {
    const memories: Array<MasterMemoryDistilled | null> = []
    await runStreamReply({
      apiBase: '/v1/ai/master',
      body: '{}',
      stream: streamOf([
        'event: final\ndata: {"session_id":"s3","final_response":"嗯","memory_distilled":null}\n\n',
      ]),
      flush: () => {},
      onSession: () => {},
      onMemory: (notice) => memories.push(notice),
      isAlive: () => true,
    })
    expect(memories).toEqual([null])
  })

  it('用户停止（signal 已中止）按正常收尾返回，不再回落非流式或写回内容', async () => {
    const controller = new AbortController()
    controller.abort()
    let streamed = 0
    let flushed = 0
    const result = await runStreamReply({
      apiBase: '/v1/ai/master',
      body: '{}',
      stream: async () => {
        streamed += 1
      },
      flush: () => {
        flushed += 1
      },
      onSession: () => {},
      isAlive: () => true,
      signal: controller.signal,
    })
    expect(result).toEqual({ handled: true, error: '' })
    expect(streamed).toBe(0)
    expect(flushed).toBe(0)
  })

  it('流式请求中途被停止时，透传 signal 给流实现并吞掉 AbortError', async () => {
    const controller = new AbortController()
    let receivedSignal: AbortSignal | undefined
    const result = await runStreamReply({
      apiBase: '/v1/ai/master',
      body: '{}',
      stream: async (req) => {
        receivedSignal = req.signal
        controller.abort()
        const err = new Error('aborted')
        err.name = 'AbortError'
        throw err
      },
      flush: () => {},
      onSession: () => {},
      isAlive: () => true,
      signal: controller.signal,
    })
    expect(receivedSignal).toBe(controller.signal)
    expect(result).toEqual({ handled: true, error: '' })
  })

  it('与 Web 同一份推进：工具阶段显示人话进度，token 接答案，final 覆盖权威正文', async () => {
    const flushes: string[] = []
    const result = await runStreamReply({
      apiBase: '/v1/ai/master',
      body: '{}',
      stream: streamOf([
        'event: token\ndata: {"text":"我先看看"}\n\n',
        'event: stage\ndata: {"stage":"tool_call","tools":["agent_ops"]}\n\n',
        'event: token\ndata: {"text":"答案一"}\n\n',
        'event: token\ndata: {"text":"答案二"}\n\n',
        'event: final\ndata: {"final_response":"权威答案","session_id":"s9"}\n\n',
      ]),
      flush: (text) => flushes.push(text),
      onSession: () => {},
      isAlive: () => true,
    })
    expect(result).toEqual({ handled: true, error: '' })
    expect(flushes[0]).toBe('')
    expect(flushes).toContain('我先看看')
    expect(flushes.some((text) => text.includes('交给子智能体'))).toBe(true)
    expect(flushes).toContain('答案一')
    expect(flushes).toContain('答案一答案二')
    expect(flushes[flushes.length - 1]).toBe('权威答案')
  })

  it('final 没给正文时显示兜底话术，不留空气泡', async () => {
    const flushes: string[] = []
    await runStreamReply({
      apiBase: '/v1/ai/master',
      body: '{}',
      stream: streamOf(['event: final\ndata: {"session_id":"s10"}\n\n']),
      flush: (text) => flushes.push(text),
      onSession: () => {},
      isAlive: () => true,
    })
    expect(flushes[flushes.length - 1]).toBe('这次没有拿到回复内容。')
  })
})
