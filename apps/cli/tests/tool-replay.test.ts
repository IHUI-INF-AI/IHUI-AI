// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第三十九轮：工具调用幂等/续跑的锁。
 *
 * 要锁的是"同一次副作用不做第二遍"，同时**不许把真实操作吞掉**：
 * 读工具重跑、失败重试、危险工具在飞时的中间态，都必须按各自规则处理。
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'

import {
  canonicalizeToolArgs,
  createReplayToolExecutor,
  fingerprintToolArgs,
  toolCallKey,
  type ToolDanger,
} from '../src/tools/tool-replay'
import type { ToolExecutor } from '../src/tools/tool-executor'
import type { ParsedToolCall, ToolContext, ToolResult } from '../src/tools/index'

const CTX = { turnId: 'turn-1' } as unknown as ToolContext

function makeInner(result: ToolResult): { executor: ToolExecutor; calls: ParsedToolCall[] } {
  const calls: ParsedToolCall[] = []
  return {
    calls,
    executor: {
      kind: 'native',
      async execute(call) {
        calls.push(call)
        return result
      },
    },
  }
}

const dangerOf = (level: ToolDanger) => () => level

describe('参数归一化与钥匙', () => {
  it('只压键序与空白，不动值', () => {
    expect(canonicalizeToolArgs({ b: 1, a: { d: 2, c: [3, 4] } })).toBe(
      canonicalizeToolArgs({ a: { c: [3], d: 2 }, b: 1 }).replace('[3]', '[3,4]'),
    )
    // 数组顺序是语义：换了顺序就是不同调用
    expect(fingerprintToolArgs({ a: [1, 2] })).not.toBe(fingerprintToolArgs({ a: [2, 1] }))
    // 键序不是语义
    expect(fingerprintToolArgs({ a: 1, b: 2 })).toBe(fingerprintToolArgs({ b: 2, a: 1 }))
  })

  it('有 id 用 id，没 id 用参数指纹', () => {
    const byId = toolCallKey({ scope: 's', tool: 'write_file', toolCallId: 'call_a', args: { x: 1 } })
    expect(byId.by).toBe('id')
    expect(byId.key.startsWith('id:s:call_a:')).toBe(true)
    // 同一个 id 换参数 = 另一个键（不许拿上一次的结果回它）
    expect(byId.key).not.toBe(toolCallKey({ scope: 's', tool: 'write_file', toolCallId: 'call_a', args: { x: 2 } }).key)
    expect(toolCallKey({ scope: 's', tool: 'write_file', args: { path: 'a' } }).by).toBe('args')
  })
})

describe('复用判据', () => {
  let dir: string

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-replay-'))
  })
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true })
  })

  it('同一调用 id 重试三次：只真执行一次，后两次带复用标记', async () => {
    const inner = makeInner({ success: true, output: '写了 3 行' })
    const executor = createReplayToolExecutor(inner.executor, {
      stateDir: dir,
      resolveDanger: dangerOf('write'),
    })
    const call: ParsedToolCall = { name: 'write_file', arguments: { path: 'a.txt' }, id: 'call_a' }
    const first = await executor.execute(call, CTX)
    const second = await executor.execute(call, CTX)
    const third = await executor.execute(call, CTX)
    expect(inner.calls).toHaveLength(1)
    expect(first.replayed).toBeUndefined()
    expect(second.replayed?.by).toBe('id')
    expect(third.output).toBe('写了 3 行')
  })

  it('重连后上游换了新 id：同会话内同参数仍复用（写类工具）', async () => {
    const inner = makeInner({ success: true, output: 'ok' })
    const executor = createReplayToolExecutor(inner.executor, {
      stateDir: dir,
      resolveDanger: dangerOf('write'),
    })
    const sess = (turnId: string) => ({ turnId, readFileStateKey: 'sess-1' }) as unknown as ToolContext
    await executor.execute({ name: 'write_file', arguments: { path: 'a.txt', content: 'x' }, id: 'call_a' }, sess('turn-1'))
    const again = await executor.execute(
      { name: 'write_file', arguments: { content: 'x', path: 'a.txt' }, id: 'call_b' },
      sess('turn-2'),
    )
    expect(inner.calls).toHaveLength(1)
    expect(again.replayed?.by).toBe('args')
  })

  it('没有会话身份时不做参数指纹复用：同名同参很可能是两次真实意图', async () => {
    const inner = makeInner({ success: true, output: 'ok' })
    const executor = createReplayToolExecutor(inner.executor, {
      stateDir: dir,
      resolveDanger: dangerOf('write'),
    })
    await executor.execute({ name: 'write_file', arguments: { path: 'a.txt' }, id: 'call_a' }, CTX)
    await executor.execute({ name: 'write_file', arguments: { path: 'a.txt' }, id: 'call_b' }, CTX)
    expect(inner.calls).toHaveLength(2)
  })

  it('读工具不按参数复用：重跑比读一份过期缓存便宜', async () => {
    const inner = makeInner({ success: true, output: '文件内容' })
    const executor = createReplayToolExecutor(inner.executor, {
      stateDir: dir,
      resolveDanger: dangerOf('read'),
    })
    const call: ParsedToolCall = { name: 'read_file', arguments: { path: 'a.txt' }, id: 'call_a' }
    await executor.execute(call, CTX)
    await executor.execute(call, CTX)
    expect(inner.calls).toHaveLength(2)
  })

  it('危险工具同一 id 两次：第二次复用已完成结果，不重放', async () => {
    const inner = makeInner({ success: true, output: 'pushed' })
    const executor = createReplayToolExecutor(inner.executor, {
      stateDir: dir,
      resolveDanger: dangerOf('dangerous'),
    })
    const call: ParsedToolCall = { name: 'git_push', arguments: { remote: 'origin' }, id: 'call_p' }
    await executor.execute(call, CTX)
    const again = await executor.execute(call, CTX)
    expect(inner.calls).toHaveLength(1)
    expect(again.replayed?.key.startsWith('id:turn-1:call_p:')).toBe(true)
  })

  it('危险工具卡在 running（进程死在执行中途）：不猜，返回副作用不确定', async () => {
    const call: ParsedToolCall = { name: 'git_push', arguments: { remote: 'origin' }, id: 'call_p' }
    const key = toolCallKey({ scope: 'turn-1', tool: 'git_push', toolCallId: 'call_p', args: call.arguments }).key
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(
      path.join(dir, 'tool-replay.json'),
      JSON.stringify({
        version: 1,
        entries: [
          {
            key,
            tool: 'git_push',
            danger: 'dangerous',
            fingerprint: fingerprintToolArgs(call.arguments),
            scope: 'turn-1',
            status: 'running',
            startAt: Date.now(),
            pid: '999999',
          },
        ],
      }),
    )
    const inner = makeInner({ success: true, output: '不该被执行' })
    const executor = createReplayToolExecutor(inner.executor, {
      stateDir: dir,
      resolveDanger: dangerOf('dangerous'),
    })
    const result = await executor.execute(call, CTX)
    expect(inner.calls).toHaveLength(0)
    expect(result.success).toBe(false)
    expect(result.errorType).toBe('SIDE_EFFECT_UNCERTAIN')
  })

  it('失败不复用：重试是合法意图', async () => {
    const inner = makeInner({ success: false, output: '', error: '磁盘满了', errorType: 'io' })
    const executor = createReplayToolExecutor(inner.executor, {
      stateDir: dir,
      resolveDanger: dangerOf('write'),
    })
    const call: ParsedToolCall = { name: 'write_file', arguments: { path: 'a.txt' }, id: 'call_a' }
    const first = await executor.execute(call, CTX)
    const second = await executor.execute(call, CTX)
    expect(inner.calls).toHaveLength(2)
    expect(first.success).toBe(false)
    expect(second.success).toBe(false)
  })

  it('复用窗口过期后重新执行', async () => {
    let now = 1_000_000
    const inner = makeInner({ success: true, output: 'ok' })
    const executor = createReplayToolExecutor(inner.executor, {
      stateDir: dir,
      resolveDanger: dangerOf('write'),
      now: () => now,
    })
    const call: ParsedToolCall = { name: 'write_file', arguments: { path: 'a.txt' }, id: 'call_a' }
    await executor.execute(call, CTX)
    now += 11 * 60 * 1000
    await executor.execute(call, CTX)
    expect(inner.calls).toHaveLength(2)
  })

  it('账本落盘：换一个执行器实例（模拟进程重启）仍能复用', async () => {
    const innerA = makeInner({ success: true, output: '第一次' })
    const execA = createReplayToolExecutor(innerA.executor, {
      stateDir: dir,
      resolveDanger: dangerOf('write'),
    })
    const call: ParsedToolCall = { name: 'write_file', arguments: { path: 'a.txt' }, id: 'call_a' }
    await execA.execute(call, CTX)

    const innerB = makeInner({ success: true, output: '第二次（不该跑）' })
    const execB = createReplayToolExecutor(innerB.executor, {
      stateDir: dir,
      resolveDanger: dangerOf('write'),
    })
    const result = await execB.execute(call, CTX)
    expect(innerB.calls).toHaveLength(0)
    expect(result.output).toBe('第一次')
    expect(result.replayed?.truncated).toBe(false)
  })

  it('同 id 并发两条：等同一个 promise，只执行一次', async () => {
    let release: (() => void) | undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const calls: ParsedToolCall[] = []
    const inner: ToolExecutor = {
      kind: 'native',
      async execute(call) {
        calls.push(call)
        await gate
        return { success: true, output: 'done' }
      },
    }
    const executor = createReplayToolExecutor(inner, { stateDir: dir, resolveDanger: dangerOf('write') })
    const call: ParsedToolCall = { name: 'write_file', arguments: { path: 'a.txt' }, id: 'call_a' }
    const p1 = executor.execute(call, CTX)
    const p2 = executor.execute(call, CTX)
    release?.()
    const [r1, r2] = await Promise.all([p1, p2])
    expect(calls).toHaveLength(1)
    expect(r1.output).toBe('done')
    expect(r2.replayed?.by).toBe('id')
  })

  it('账本容量上限：最旧的先被淘汰', async () => {
    const inner = makeInner({ success: true, output: 'ok' })
    const executor = createReplayToolExecutor(inner.executor, {
      stateDir: dir,
      resolveDanger: dangerOf('write'),
      maxEntries: 2,
    })
    await executor.execute({ name: 'write_file', arguments: { path: 'a' }, id: 'call_a' }, CTX)
    await executor.execute({ name: 'write_file', arguments: { path: 'b' }, id: 'call_b' }, CTX)
    await executor.execute({ name: 'write_file', arguments: { path: 'c' }, id: 'call_c' }, CTX)
    // a 已被淘汰 ⇒ 再调一次要真执行
    await executor.execute({ name: 'write_file', arguments: { path: 'a' }, id: 'call_a' }, CTX)
    expect(inner.calls).toHaveLength(4)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
