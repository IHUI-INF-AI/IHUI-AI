// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第四十轮：时效契约在**真实 agent 回合**里的闭环。
 *
 * 单测只能证明判据函数对；这条证明它真的进了模型看得到的上下文——
 * 轮 1 读文件（登记）→ 轮 2 世界被改 → 轮 2 末尾复查 → 轮 3 provider 收到的
 * messages 里必须带那条提醒。少了这一条，"时效契约"就只是模块级自证。
 */

import { describe, expect, it, beforeEach, vi, afterEach } from 'vitest'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import type * as ApiClient from '@ihui/api-client'
import { registerTools, clearTools, type Tool } from '../src/tools/index.js'

type StreamChatOpts = {
  model: string
  messages: Array<{ role: string; content: string }>
  signal?: AbortSignal
  onDelta: (delta: string) => void
}

const { streamChatMock } = vi.hoisted(() => ({
  streamChatMock: vi.fn<(opts: StreamChatOpts) => Promise<void>>(),
}))

vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClient>()
  return {
    ...actual,
    streamChat: streamChatMock,
    setBaseUrl: vi.fn(),
    setTokenProvider: vi.fn(),
    formatSSEError: (err: unknown) => ({
      severity: 'unknown' as const,
      title: 'error',
      message: err instanceof String ? String(err) : 'error',
      rawMessage: err instanceof String ? String(err) : 'error',
      requireReauth: false,
    }),
  }
})

vi.mock('../src/audit.js', () => ({ auditLog: vi.fn() }))

import { runToolLoop } from '../src/commands/agent.js'

let workDir = ''
let readCalls = 0
let mutateCalls = 0

const readFileTool: Tool = {
  name: 'read_file',
  description: '读文件（测试替身，只登记不真读）',
  parameters: { path: { type: 'string', description: 'path' } },
  required: ['path'],
  execute: async () => {
    readCalls += 1
    return { success: true, output: 'const a = 1' }
  },
}

/** 模拟"世界被改"：不在文件对象工具集里，所以不会被登记成一条观察 */
const mutateTool: Tool = {
  name: 'mutate_world',
  description: '改文件（模拟外部编辑 / 另外一条命令写了它）',
  parameters: { path: { type: 'string', description: 'path' } },
  required: ['path'],
  execute: async (args) => {
    mutateCalls += 1
    fs.writeFileSync(path.join(workDir, String(args.path)), 'const a = 1\nconst b = 2\n')
    return { success: true, output: 'mutated' }
  },
}

function setStreamResponses(responses: string[]): void {
  for (const text of responses) {
    streamChatMock.mockImplementationOnce(async (opts: StreamChatOpts) => {
      opts.onDelta(text)
    })
  }
}

const call = (name: string, args: Record<string, unknown>) =>
  '```tool_call\n' + JSON.stringify({ name, arguments: args }) + '\n```'

describe('runToolLoop + 结果时效契约', () => {
  beforeEach(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-freshwire-'))
    fs.writeFileSync(path.join(workDir, 'a.ts'), 'const a = 1\n')
    readCalls = 0
    mutateCalls = 0
    clearTools()
    registerTools([readFileTool, mutateTool])
    streamChatMock.mockReset()
  })

  afterEach(() => {
    fs.rmSync(workDir, { recursive: true, force: true })
  })

  it('轮 1 读、轮 2 世界变了 → 轮 3 的上下文里带着"结果时效"提醒', async () => {
    const seen: string[] = []
    streamChatMock.mockImplementationOnce(async (opts) => opts.onDelta(call('read_file', { path: 'a.ts' })))
    streamChatMock.mockImplementationOnce(async (opts) => {
      seen.push(opts.messages.map((m) => m.content ?? '').join('\n'))
      opts.onDelta(call('mutate_world', { path: 'a.ts' }))
    })
    streamChatMock.mockImplementationOnce(async (opts) => {
      seen.push(opts.messages.map((m) => m.content ?? '').join('\n'))
      opts.onDelta('完成。')
    })

    const result = await runToolLoop({
      modelId: 'test',
      messages: [
        { role: 'system', content: 'sys' },
        { role: 'user', content: '读 a.ts，然后改它，再告诉我该怎么做' },
      ],
      ctx: { workspacePath: workDir },
      maxIterations: 4,
    })

    expect(result.stopReason).toBe('end_turn')
    expect(readCalls).toBe(1)
    expect(mutateCalls).toBe(1)
    // 轮 3 是第一次能看见提醒的地方（轮 2 末尾才复查）
    const third = seen[1] ?? ''
    expect(third).toContain('[结果时效]')
    expect(third).toContain('a.ts')
    expect(third).toContain('重新读一次再改')
  })

  it('没人改动 → 轮 3 上下文里一个字都不许多', async () => {
    streamChatMock.mockImplementationOnce(async (opts) => opts.onDelta(call('read_file', { path: 'a.ts' })))
    const seen: string[] = []
    streamChatMock.mockImplementationOnce(async (opts) => {
      seen.push(opts.messages.map((m) => m.content ?? '').join('\n'))
      opts.onDelta('完成。')
    })

    await runToolLoop({
      modelId: 'test',
      messages: [
        { role: 'system', content: 'sys' },
        { role: 'user', content: '读 a.ts' },
      ],
      ctx: { workspacePath: workDir },
      maxIterations: 3,
    })

    expect(seen[0] ?? '').not.toContain('[结果时效]')
  })

  it('tilde 开关：IHUI_RESULT_FRESHNESS=0 时连提醒路径都不存在', async () => {
    const previous = process.env.IHUI_RESULT_FRESHNESS
    process.env.IHUI_RESULT_FRESHNESS = '0'
    try {
      streamChatMock.mockImplementationOnce(async (opts) => opts.onDelta(call('read_file', { path: 'a.ts' })))
      const seen: string[] = []
      streamChatMock.mockImplementationOnce(async (opts) => {
        seen.push(opts.messages.map((m) => m.content ?? '').join('\n'))
        opts.onDelta('完成。')
      })
      fs.writeFileSync(path.join(workDir, 'a.ts'), 'changed\n')

      await runToolLoop({
        modelId: 'test',
        messages: [
          { role: 'system', content: 'sys' },
          { role: 'user', content: '读 a.ts' },
        ],
        ctx: { workspacePath: workDir },
        maxIterations: 3,
      })
      expect(seen[0] ?? '').not.toContain('[结果时效]')
    } finally {
      if (previous === undefined) delete process.env.IHUI_RESULT_FRESHNESS
      else process.env.IHUI_RESULT_FRESHNESS = previous
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
