import { describe, expect, it } from 'vitest'
import {
  buildFlowNodes,
  reuseFlowNodes,
  splitFlowContentBlocks,
  type FlowBuildCache,
  type FlowMessageLike,
} from '../flow-canvas-model'

describe('shared flow canvas model', () => {
  it('splitFlowContentBlocks 按空行拆框并保护代码块', () => {
    const blocks = splitFlowContentBlocks(
      '第一段\n\n```ts\nconst a = 1\n\nconst b = 2\n```\n\n第二段',
    )
    expect(blocks).toEqual(['第一段', '```ts\nconst a = 1\n\nconst b = 2\n```', '第二段'])
  })

  it('user/assistant 消息拆成输入、思考、工具、输出、错误节点', () => {
    const messages: FlowMessageLike[] = [
      { id: 'u1', role: 'user', content: '帮我写个脚本' },
      {
        id: 'a1',
        role: 'assistant',
        reasoning: '先想一下',
        content: '第一段\n\n第二段',
        error: '网络中断',
        createdAt: 1_700_000_000_000,
        toolCalls: [{ id: 't1', toolName: 'read_file', status: 'done', args: { path: 'a.ts' } }],
      },
    ]
    const nodes = buildFlowNodes(messages, false)
    expect(nodes.map((node) => node.kind)).toEqual([
      'user',
      'reasoning',
      'tool',
      'output',
      'output',
      'error',
    ])
    expect(nodes[0]?.title).toBe('你输入')
    expect(nodes[3]?.text).toBe('第一段')
    expect(nodes[4]?.text).toBe('第二段')
    expect(nodes[5]?.text).toBe('网络中断')
  })

  it('error 为布尔 true 时显示内容或失败文案,不出现字符串 true', () => {
    const fromContent = buildFlowNodes(
      [{ id: 'a1', role: 'assistant', content: '部分内容', error: true }],
      false,
    )
    expect(fromContent.map((node) => node.kind)).toEqual(['error'])
    expect(fromContent.find((node) => node.kind === 'error')?.text).toBe('部分内容')
    const empty = buildFlowNodes([{ id: 'a2', role: 'assistant', content: '', error: true }], false)
    expect(empty.map((node) => node.kind)).toEqual(['error'])
    expect(empty.find((node) => node.kind === 'error')?.text).toBe('本轮生成失败')
  })

  it('流式增长时为未增长块复用对象引用，并追加 pending 尾框', () => {
    const cache: FlowBuildCache = { byMessageId: new Map() }
    const first: FlowMessageLike[] = [
      { id: 'u1', role: 'user', content: '你好' },
      { id: 'a1', role: 'assistant', content: '第一段\n\n第二段' },
    ]
    const before = buildFlowNodes(first, true, cache)
    const next: FlowMessageLike[] = [
      first[0]!,
      { id: 'a1', role: 'assistant', content: '第一段\n\n第二段继续增长' },
    ]
    const after = buildFlowNodes(next, true, cache)
    const beforeStable = before.find((node) => node.id === 'a1-c-0')
    const afterStable = after.find((node) => node.id === 'a1-c-0')
    expect(afterStable).toBe(beforeStable)
    expect(after.find((node) => node.id === 'a1-c-1')?.text).toBe('第二段继续增长')
    expect(after.find((node) => node.id === 'a1-c-1')?.streaming).toBe(true)

    const pending = buildFlowNodes([{ id: 'a2', role: 'assistant', content: '' }], true)
    expect(pending.some((node) => node.kind === 'pending')).toBe(true)
  })

  it('reuseFlowNodes 对未变化节点返回原引用', () => {
    const nodes = buildFlowNodes([{ id: 'u1', role: 'user', content: '你好' }], false)
    expect(reuseFlowNodes(nodes, nodes)[0]).toBe(nodes[0])
  })
})
