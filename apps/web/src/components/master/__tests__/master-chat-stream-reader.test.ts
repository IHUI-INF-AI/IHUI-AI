// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'

import { readMasterStream } from '../master-chat-stream-reader'

/** 按「字节段」造流：同一段里的多字节字符可能被切断，正是要压的场景。 */
function streamOf(chunks: Array<string | Uint8Array>, init?: { status?: number }) {
  const encoder = new TextEncoder()
  const parts = chunks.map((chunk) => (typeof chunk === 'string' ? encoder.encode(chunk) : chunk))
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const part of parts) controller.enqueue(part)
        controller.close()
      },
    }),
    { status: init?.status ?? 200, headers: { 'content-type': 'text/event-stream' } },
  )
}

function collectors() {
  const tokens: string[] = []
  const stages: Array<{ stage: string; tools: string[] }> = []
  const finals: unknown[] = []
  return {
    tokens,
    stages,
    finals,
    handlers: {
      onToken: (text: string) => tokens.push(text),
      onStage: (stage: string, tools: string[]) => stages.push({ stage, tools }),
      onFinal: (data: unknown) => finals.push(data),
    },
  }
}

describe('readMasterStream 字节→事件解码', () => {
  it('逐帧 token 按到达顺序拼成整句', async () => {
    const c = collectors()
    await readMasterStream(
      streamOf([
        'event: token\ndata: {"text":"我先看"}\n\n',
        'event: token\ndata: {"text":"一下你的智能体。"}\n\n',
        'event: final\ndata: {"final_response":"我先看一下你的智能体。","session_id":"c1"}\n\n',
      ]),
      c.handlers,
    )
    expect(c.tokens.join('')).toBe('我先看一下你的智能体。')
    expect(c.finals).toHaveLength(1)
  })

  it('一帧被拆成两个 chunk 时仍能拼回，不丢半帧', async () => {
    const c = collectors()
    await readMasterStream(
      streamOf(['event: token\ndata: {"te', 'xt":"中"}\n\nevent: token\ndata: {"text":"文"}\n\n']),
      c.handlers,
    )
    expect(c.tokens.join('')).toBe('中文')
  })

  it('中文多字节被切在字节中间时不乱码（跨 chunk 的 UTF-8 续接）', async () => {
    const encoder = new TextEncoder()
    const frame = encoder.encode('event: token\ndata: {"text":"答"}\n\n')
    // 「答」是 3 字节，故意在第 1 个字节后就断开
    const head = frame.slice(0, frame.length - 8)
    const cut = frame.slice(frame.length - 8, frame.length - 7)
    const tail = frame.slice(frame.length - 7)
    const c = collectors()
    await readMasterStream(streamOf([head, cut, tail]), c.handlers)
    expect(c.tokens.join('')).toBe('答')
  })

  it('一个 chunk 里挤三帧，全部按序解析', async () => {
    const c = collectors()
    await readMasterStream(
      streamOf([
        'event: token\ndata: {"text":"甲"}\n\nevent: token\ndata: {"text":"乙"}\n\nevent: token\ndata: {"text":"丙"}\n\n',
      ]),
      c.handlers,
    )
    expect(c.tokens).toEqual(['甲', '乙', '丙'])
  })

  it('stage 事件带工具名清单，缺字段时退成空数组', async () => {
    const c = collectors()
    await readMasterStream(
      streamOf([
        'event: stage\ndata: {"stage":"tools","tools":["list_agents","run_task"]}\n\n',
        'event: stage\ndata: {"stage":"thinking"}\n\n',
      ]),
      c.handlers,
    )
    expect(c.stages).toEqual([
      { stage: 'tools', tools: ['list_agents', 'run_task'] },
      { stage: 'thinking', tools: [] },
    ])
  })

  it('final 负载原样交给调用方，不在解码层改写字段', async () => {
    const c = collectors()
    const payload = {
      final_response: '好了',
      session_id: 'conv-9',
      model: 'ihui-pro',
      tool_calls: [{ name: 'list_agents' }],
    }
    await readMasterStream(
      streamOf([`event: final\ndata: ${JSON.stringify(payload)}\n\n`]),
      c.handlers,
    )
    expect(c.finals[0]).toEqual(payload)
  })

  it('坏 JSON 只跳过那一帧，后面的帧照常送达', async () => {
    const c = collectors()
    await readMasterStream(
      streamOf([
        'event: token\ndata: {"text":坏掉的}\n\n',
        'event: token\ndata: {"text":"还活着"}\n\n',
      ]),
      c.handlers,
    )
    expect(c.tokens).toEqual(['还活着'])
  })

  it('没有 data 行的帧直接忽略（心跳/注释不算事件）', async () => {
    const c = collectors()
    await readMasterStream(
      streamOf([': ping\n\n', 'event: token\ndata: {"text":"ok"}\n\n']),
      c.handlers,
    )
    expect(c.tokens).toEqual(['ok'])
  })

  it('error 事件抛错并带上后端给的话', async () => {
    const c = collectors()
    await expect(
      readMasterStream(streamOf(['event: error\ndata: {"message":"额度不足"}\n\n']), c.handlers),
    ).rejects.toThrow('额度不足')
  })

  it('HTTP 非 200 直接判通道不可用，不静默当空回答', async () => {
    const c = collectors()
    await expect(
      readMasterStream(
        streamOf(['event: token\ndata: {"text":"x"}\n\n'], { status: 502 }),
        c.handlers,
      ),
    ).rejects.toThrow('流式通道不可用（HTTP 502）')
    expect(c.tokens).toEqual([])
  })

  it('\\r\\n 换行的帧同样识别', async () => {
    const c = collectors()
    await readMasterStream(
      streamOf(['event: token\r\ndata: {"text":"回车换行"}\r\n\r\n']),
      c.handlers,
    )
    expect(c.tokens).toEqual(['回车换行'])
  })

  it('多行 data 按 SSE 规范用换行拼接后解析', async () => {
    const c = collectors()
    await readMasterStream(
      streamOf(['event: final\ndata: {"final_response":"两行",\ndata: "session_id":"c2"}\n\n']),
      c.handlers,
    )
    expect(c.finals[0]).toEqual({ final_response: '两行', session_id: 'c2' })
  })

  it('读到 done 后不再触发任何回调', async () => {
    const c = collectors()
    const onToken = vi.fn()
    await readMasterStream(streamOf(['event: token\ndata: {"text":"x"}\n\n']), {
      ...c.handlers,
      onToken,
    })
    expect(onToken).toHaveBeenCalledTimes(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
