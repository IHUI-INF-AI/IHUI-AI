// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it } from 'vitest'
import {
  CONTEXT_BREAKDOWN_MAX_ENTRIES,
  analyzeContextRequest,
  contextEfficiencyScore,
  getContextBreakdownView,
  getRecentContextEntries,
  recordContextRequest,
  resetContextBreakdownForTest,
  summarizeContextByAgent,
} from '../relay-context-breakdown.js'

beforeEach(() => {
  resetContextBreakdownForTest()
})

describe('contextEfficiencyScore', () => {
  it('8k token 以内满分,128k 及以上归 0,中间线性', () => {
    expect(contextEfficiencyScore(0)).toBe(100)
    expect(contextEfficiencyScore(8_000)).toBe(100)
    expect(contextEfficiencyScore(68_000)).toBe(50)
    expect(contextEfficiencyScore(128_000)).toBe(0)
    expect(contextEfficiencyScore(500_000)).toBe(0)
  })
})

describe('analyzeContextRequest', () => {
  it('按六个桶拆解:系统提示词 / 工具定义 / 指令与技能 / 文件 / 工具输出 / 对话', () => {
    const entry = analyzeContextRequest({
      model: 'gpt-5.1',
      agent: 'claude-code',
      system: 'You are a helpful assistant.',
      tools: [
        {
          type: 'function',
          function: { name: 'read_file', description: 'read a file', parameters: {} },
        },
      ],
      messages: [
        { role: 'system', content: 'Read AGENTS.md first. # Skills available skills ...' },
        { role: 'user', content: 'please check <file_path>src/index.ts</file_path>' },
        { role: 'assistant', content: 'sure' },
        { role: 'tool', tool_call_id: 'c1', content: 'command output here' },
        { role: 'user', content: 'hello there, please explain this function' },
      ],
    })
    const byCat = Object.fromEntries(entry.buckets.map((b) => [b.category, b.tokens]))
    expect(byCat['system']).toBeGreaterThan(0)
    expect(byCat['tools']).toBeGreaterThan(0)
    expect(byCat['instructions']).toBeGreaterThan(0)
    expect(byCat['files']).toBeGreaterThan(0)
    expect(byCat['toolOutputs']).toBeGreaterThan(0)
    expect(byCat['conversation']).toBeGreaterThan(0)
    const sum = entry.buckets.reduce((acc, b) => acc + b.tokens, 0)
    expect(entry.totalTokens).toBe(sum)
    expect(entry.agent).toBe('claude-code')
    expect(entry.score).toBeGreaterThan(0)
    expect(entry.topItems.length).toBeGreaterThan(0)
    expect(entry.labels.length).toBeGreaterThan(0)
  })

  it('Anthropic 原生块:tool_result → 工具输出,image → 文件,top-level system → 系统提示词', () => {
    const entry = analyzeContextRequest({
      model: 'claude-opus-5-5',
      endpoint: 'anthropic-messages',
      system: [{ type: 'text', text: 'You are Claude Code.' }],
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'look at this' },
            { type: 'image', source: { type: 'base64', data: 'xxx' } },
            { type: 'tool_result', tool_use_id: 't1', content: 'result text' },
          ],
        },
      ],
    })
    const byCat = Object.fromEntries(entry.buckets.map((b) => [b.category, b.tokens]))
    expect(byCat['system']).toBeGreaterThan(0)
    expect(byCat['files']).toBe(800)
    expect(byCat['toolOutputs']).toBeGreaterThan(0)
    expect(byCat['conversation']).toBeGreaterThan(0)
  })

  it('空请求为 0 token、满分、无异常', () => {
    const entry = analyzeContextRequest({ model: 'm', messages: [] })
    expect(entry.totalTokens).toBe(0)
    expect(entry.score).toBe(100)
    expect(entry.labels).toEqual([])
    expect(entry.agent).toBe('未标识智能体')
  })

  it('占比主导桶与超 10 万 token 会打标签', () => {
    const big = 'x'.repeat(600_000) // 非 CJK 4 字符/token → 15 万 token
    const entry = analyzeContextRequest({
      model: 'm',
      messages: [{ role: 'user', content: big }],
    })
    expect(entry.totalTokens).toBeGreaterThanOrEqual(100_000)
    expect(entry.labels).toContain('上下文超 10 万 token')
    expect(entry.labels).toContain('对话为主')
    expect(entry.score).toBe(0)
  })
})

describe('ring buffer 与按智能体汇总', () => {
  it('只保留最近 10 条,最新的在最前', () => {
    for (let i = 0; i < 13; i++) {
      recordContextRequest({
        model: `m-${i}`,
        agent: 'codex',
        messages: [{ role: 'user', content: `hi ${i}` }],
      })
    }
    const entries = getRecentContextEntries()
    expect(entries).toHaveLength(CONTEXT_BREAKDOWN_MAX_ENTRIES)
    expect(entries[0]?.model).toBe('m-12')
    expect(entries[9]?.model).toBe('m-3')
  })

  it('按智能体汇总请求数、均值、峰值与最近时间', () => {
    recordContextRequest({
      model: 'a',
      agent: 'claude-code',
      messages: [{ role: 'user', content: 'a'.repeat(400) }],
    })
    recordContextRequest({
      model: 'b',
      agent: 'claude-code',
      messages: [{ role: 'user', content: 'a'.repeat(800) }],
    })
    recordContextRequest({
      model: 'c',
      agent: 'codex',
      messages: [{ role: 'user', content: 'b'.repeat(1200) }],
    })
    const rows = summarizeContextByAgent()
    const claude = rows.find((r) => r.agent === 'claude-code')
    expect(claude?.requests).toBe(2)
    expect(claude?.maxTokens).toBe(200)
    expect(claude?.avgTokens).toBe(150)
    expect(rows.find((r) => r.agent === 'codex')?.requests).toBe(1)
  })

  it('getContextBreakdownView 带六个分类标签', () => {
    const view = getContextBreakdownView()
    expect(view.categories).toHaveLength(6)
    expect(view.maxEntries).toBe(10)
    expect(view.entries).toEqual([])
    expect(view.agents).toEqual([])
  })

  it('按用户隔离：各保留最近 10 条，公开结果不泄露 userId，无记录用户不回落全局', () => {
    for (let i = 0; i < 12; i++) {
      recordContextRequest({
        userId: 'uid-aaa',
        model: `a-${i}`,
        agent: 'agent-aaa',
        messages: [{ role: 'user', content: `aaa ${i}` }],
      })
    }
    for (let i = 0; i < 3; i++) {
      recordContextRequest({
        userId: 'uid-bbb',
        model: `b-${i}`,
        agent: 'agent-bbb',
        messages: [{ role: 'user', content: `bbb ${i}` }],
      })
    }
    const a = getRecentContextEntries('uid-aaa')
    expect(a).toHaveLength(CONTEXT_BREAKDOWN_MAX_ENTRIES)
    expect(a[0]?.model).toBe('a-11')
    expect(a.every((e) => !('userId' in e))).toBe(true)
    const b = getRecentContextEntries('uid-bbb')
    expect(b).toHaveLength(3)
    expect(b[0]?.model).toBe('b-2')
    const viewA = getContextBreakdownView({ userId: 'uid-aaa' })
    expect(viewA.entries).toHaveLength(10)
    expect(viewA.agents.map((x) => x.agent)).toEqual(['agent-aaa'])
    const missing = getContextBreakdownView({ userId: 'uid-none' })
    expect(missing.entries).toEqual([])
    expect(missing.agents).toEqual([])
  })
})
