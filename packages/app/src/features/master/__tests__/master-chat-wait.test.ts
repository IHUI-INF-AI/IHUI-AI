// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerMasterT } from '../master-i18n'
import { runStreamReply } from '../master-chat-stream'

/** 最小词表：只翻等待与阶段文案，其余回显 key（与真词库 master.chatFeed 同形）。 */
function makeT(key: string, params?: Record<string, string | number>): string {
  const table: Record<string, string> = {
    'master.chatFeed.waiting': '{base}（已等 {span}）…',
    'master.chatFeed.waitSec': '{n} 秒',
    'master.chatFeed.waitMin': '{n} 分',
    'master.chatFeed.waitMinSec': '{m} 分 {s} 秒',
    'master.chatFeed.toolRunning': '工具跑完了，正在整理结果…',
    'master.chatFeed.organizing': '正在整理结果…',
    'master.chatFeed.stageProcessing': '正在处理…',
    'master.chatFeed.stageAgentOps': '正在把这件事交给子智能体去做',
    'master.chatFeed.stageAgentRegistry': '正在查智能体注册表',
    'master.chatFeed.stageMasterMemory': '正在翻我记住的东西',
    'master.chatFeed.stageCreateArtifact': '正在把内容落成文件',
    'master.chatFeed.stageToolPack': '正在调工具做这件事',
    'master.chatFeed.stageCalling': '正在调用 {name}',
    'master.chatFeed.stageSlow': '，可能要几分钟',
    'master.chatFeed.stageJoin': '，',
  }
  let out = table[key] ?? key
  if (params) out = out.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''))
  return out
}

afterEach(() => {
  vi.useRealTimers()
  registerMasterT(null)
})

describe('runStreamReply 等待计时（与 Web 同一份口径）', () => {
  it('派活中每 5 秒把已等时长拼到阶段话术后面，答案一到就停表', async () => {
    vi.useFakeTimers()
    registerMasterT(makeT)
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const flushes: string[] = []
    const running = runStreamReply({
      apiBase: '/v1/ai/master',
      body: '{}',
      stream: async (req) => {
        req.onChunk('event: stage\ndata: {"stage":"tool_call","tools":["agent_ops"]}\n\n')
        await gate
        req.onChunk('event: token\ndata: {"text":"好了"}\n\n')
        req.onChunk('event: final\ndata: {"final_response":"好了","session_id":"s1"}\n\n')
      },
      flush: (text) => flushes.push(text),
      onSession: () => {},
      isAlive: () => true,
    })

    expect(flushes.some((t) => t.includes('交给子智能体'))).toBe(true)
    expect(flushes.some((t) => t.includes('已等'))).toBe(false)

    await vi.advanceTimersByTimeAsync(5000)
    expect(flushes.some((t) => t.includes('已等 5 秒'))).toBe(true)

    await vi.advanceTimersByTimeAsync(5000)
    expect(flushes.some((t) => t.includes('已等 10 秒'))).toBe(true)

    release()
    await running
    expect(flushes[flushes.length - 1]).toBe('好了')

    // 答案已到、流已结束：计时器必须停，不能再把「已等 X」写回气泡覆盖正文。
    const countAfterDone = flushes.length
    await vi.advanceTimersByTimeAsync(20000)
    expect(flushes.length).toBe(countAfterDone)
  })

  it('工具跑完/整理阶段各自重新起表，且只在还没有答案文字时显示', async () => {
    vi.useFakeTimers()
    registerMasterT(makeT)
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const flushes: string[] = []
    const running = runStreamReply({
      apiBase: '/v1/ai/master',
      body: '{}',
      stream: async (req) => {
        req.onChunk('event: stage\ndata: {"stage":"tool_result","tools":["agent_ops"]}\n\n')
        await gate
        req.onChunk('event: stage\ndata: {"stage":"summarize","tools":["agent_ops"]}\n\n')
        await gate
        req.onChunk('event: final\ndata: {"final_response":"放这里了","session_id":"s2"}\n\n')
      },
      flush: (text) => flushes.push(text),
      onSession: () => {},
      isAlive: () => true,
    })

    await vi.advanceTimersByTimeAsync(5000)
    expect(flushes.some((t) => t.includes('工具跑完了') && t.includes('已等 5 秒'))).toBe(true)

    release()
    await Promise.resolve()
    await Promise.resolve()
    await vi.advanceTimersByTimeAsync(5000)
    expect(flushes.some((t) => t.includes('正在整理结果') && t.includes('已等 5 秒'))).toBe(true)

    release()
    await running
    expect(flushes[flushes.length - 1]).toBe('放这里了')
  })

  it('流式失败回落时计时器也要停', async () => {
    vi.useFakeTimers()
    registerMasterT(makeT)
    const flushes: string[] = []
    const result = await runStreamReply({
      apiBase: '/v1/ai/master',
      body: '{}',
      stream: async (req) => {
        req.onChunk('event: stage\ndata: {"stage":"tool_call","tools":["agent_ops"]}\n\n')
        throw new Error('network down')
      },
      flush: (text) => flushes.push(text),
      onSession: () => {},
      isAlive: () => true,
    })
    expect(result).toEqual({ handled: false, error: '' })
    const count = flushes.length
    await vi.advanceTimersByTimeAsync(15000)
    expect(flushes.length).toBe(count)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
