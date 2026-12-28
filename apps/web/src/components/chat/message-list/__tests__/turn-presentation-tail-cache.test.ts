// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import type { ChatMessage, ToolCall } from '@/stores/chat'
import {
  buildPresentationRows,
  createPresentationCache,
  type PresentationRow,
} from '@/components/chat/message-list/turn-presentation'

function userMsg(id: string, content = '问题'): ChatMessage {
  return { id, role: 'user', content, createdAt: 1 }
}

function assistantMsg(id: string, overrides: Partial<ChatMessage> = {}): ChatMessage {
  return { id, role: 'assistant', content: '', createdAt: 2, ...overrides }
}

function tool(id: string, status: ToolCall['status'] = 'running'): ToolCall {
  return { id, toolName: 'read_file', status, args: {} }
}

/** 比较缓存投影与纯函数投影的行结构/行内字段（不看对象引用）。 */
function expectSameRows(cached: readonly PresentationRow[], plain: readonly PresentationRow[]): void {
  expect(cached.map((r) => ({ ...r }))).toEqual(plain.map((r) => ({ ...r })))
}

describe('投影缓存尾消息快路径 · 与纯函数逐帧等价', () => {
  it('单条纯回答连续流式 appendToMessage:前缀行引用不变,每帧结果与纯函数等值', () => {
    const cache = createPresentationCache()
    const u1 = userMsg('u1')
    const a1 = assistantMsg('a1', { content: '甲' })
    const before = cache.project([u1, a1])
    expect(before.rows).toHaveLength(2) // 用户行 + 纯回答单条（不套容器）
    const prefixRow = before.rows[0]

    let current = a1
    let prevRevision = before.presentationStructureRevision
    for (const delta of ['乙', '丙', '丁']) {
      current = { ...current, content: current.content + delta }
      const nextMessages = [u1, current]
      const cached = cache.project(nextMessages)
      const plain = buildPresentationRows(nextMessages)
      expectSameRows(cached.rows, plain)
      expect(cached.rows[0]).toBe(prefixRow)
      expect(cached.presentationStructureRevision).toBe(prevRevision + 1)
      prevRevision = cached.presentationStructureRevision
      expect(cached.stats.recomputedRows).toBe(1)
      expect(cached.stats.reusedRows).toBe(1)
    }
  })

  it('带中间过程容器连续流式:前缀用户行复用,末段容器与活动组重算且与纯函数等值', () => {
    const cache = createPresentationCache()
    const u1 = userMsg('u1')
    const a0 = assistantMsg('a0', { content: '前置回答', toolCalls: [tool('t0')] })
    const u2 = userMsg('u2')
    const a2Base = assistantMsg('a2', {
      reasoning: '思考',
      toolCalls: [tool('t1', 'running')],
      content: '开',
    })
    const first = cache.project([u1, a0, u2, a2Base])
    const prefixRows = first.rows.slice(0, first.rows.length - 2)

    const a2Next = { ...a2Base, content: '开始输出' }
    const nextMessages = [u1, a0, u2, a2Next]
    const cached = cache.project(nextMessages)
    const plain = buildPresentationRows(nextMessages)
    expectSameRows(cached.rows, plain)
    // 前缀行引用逐格复用
    for (let i = 0; i < prefixRows.length; i += 1) {
      expect(cached.rows[i]).toBe(prefixRows[i])
    }
    expect(cached.stats.reusedRows).toBe(prefixRows.length)
    expect(cached.stats.recomputedRows).toBe(cached.rows.length - prefixRows.length)
    expect(cached.presentationStructureRevision).toBe(
      first.presentationStructureRevision + 1,
    )
  })

  it('结构翻转(纯回答→出现推理/工具、运行→失败)走全量路径且结果仍与纯函数等值', () => {
    const cache = createPresentationCache()
    const u1 = userMsg('u1')
    const a1 = assistantMsg('a1', { content: '纯回答' })
    cache.project([u1, a1])

    // 纯回答 → 带推理：single 段翻为助手容器段
    const withReasoning = { ...a1, reasoning: '开始思考' }
    let cached = cache.project([u1, withReasoning])
    expectSameRows(cached.rows, buildPresentationRows([u1, withReasoning]))

    // 容器内继续流式
    const withMore = { ...withReasoning, content: '纯回答，继续' }
    cached = cache.project([u1, withMore])
    expectSameRows(cached.rows, buildPresentationRows([u1, withMore]))

    // 失败态出现：容器段翻回逐条独行
    const failed = { ...withMore, error: true }
    cached = cache.project([u1, failed])
    expectSameRows(cached.rows, buildPresentationRows([u1, failed]))
  })

  it('用户消息内容改写(尾消息同 id 换对象)同样与纯函数等值', () => {
    const cache = createPresentationCache()
    const u1 = userMsg('u1')
    const a1 = assistantMsg('a1', { toolCalls: [tool('t1')], content: '答复' })
    const u2 = userMsg('u2', '旧问题')
    cache.project([u1, a1, u2])

    const u2Edited = { ...u2, content: '新问题' }
    const nextMessages = [u1, a1, u2Edited]
    const cached = cache.project(nextMessages)
    expectSameRows(cached.rows, buildPresentationRows(nextMessages))
  })
})