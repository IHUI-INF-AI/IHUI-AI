// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 格②生产者侧接线回归(2026-09-26):clawdbot 生产者裸 Date.now()-start → utils/elapsed-ms.ts 出口。
// 证明链:
//  ① 时钟回拨/分歧 ⇒ 生产者样本 latencyTrusted:false,analytics 不计 avg/p95 且 untrustedLatencyExcluded +1
//  ② 正常路径与旧算法同量级(假时钟 perf/wall 同步推进 ⇒ duration === 墙钟差值,即旧 Date.now()-start 的值)
//  ③ admin 探测展示面拿到 null 时序列化为 null,不得显示成 0(源码锁 + 真实序列化器断言)
//  ④ 变异对照由人工执行:把任一迁移动点改回裸 Date.now()-x,用例①必红(见各分支对 latencyTrusted 的严格断言)。
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve, dirname } from 'node:path'
// consistent-type-imports 禁止 `typeof import('…')` 内联注解 ⇒ 用 type-only 命名空间导入(零运行时副作用)
import type * as elapsedMsType from '../src/utils/elapsed-ms.js'

const { clock } = vi.hoisted(() => ({ clock: { perf: 0, wall: 0 } }))

// 把生产者内部 startStopwatch() 的时钟换成假时钟(唯一出口模块本身不 mock 判据,只注入 clocks)
vi.mock('../src/utils/elapsed-ms.js', async (importOriginal) => {
  const actual =
    await importOriginal<typeof elapsedMsType>()
  return {
    ...actual,
    startStopwatch: (opts?: Parameters<typeof actual.startStopwatch>[0]) =>
      actual.startStopwatch({
        ...opts,
        clocks: { perfNow: () => clock.perf, wallNow: () => clock.wall },
      }),
  }
})

const { ToolExecutor } = await import('../src/services/clawdbot/tools.js')
const { ToolRunner } = await import('../src/services/clawdbot/tool-executor.js')
const { success } = await import('../src/utils/response.js')

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

beforeEach(() => {
  clock.perf = 0
  clock.wall = 0
})

describe('格② clawdbot 生产者走 elapsed-ms 出口', () => {
  it('②等价回归:双钟同步推进时,duration 与旧 Date.now()-start 同值', async () => {
    const tools = new ToolExecutor()
    tools.register(
      {
        name: 't1',
        description: '',
        category: 'test',
        parameters: {},
        enabled: true,
      },
      async () => {
        clock.perf += 120
        clock.wall += 120
        return { success: true, output: 'ok', duration: 0 }
      },
    )
    const tr = await tools.execute('t1', {})
    expect(tr.duration).toBe(120)
    expect(tr.latencyTrusted).toBe(true)

    const runner = new ToolRunner()
    runner.register(
      { name: 'r1', description: '', category: 'test', timeout: 5_000, requiredPermissions: [] },
      async () => {
        clock.perf += 80
        clock.wall += 80
        return 'done'
      },
    )
    const rr = await runner.execute('r1', {}, { userId: 'u', permissions: [] })
    expect(rr.durationMs).toBe(80)
    expect(rr.latencyTrusted).toBe(true)
  })

  it('catch 分支同样带 trusted 标记(handler 抛错 + 回拨)', async () => {
    const tools = new ToolExecutor()
    tools.register(
      {
        name: 'boom',
        description: '',
        category: 'test',
        parameters: {},
        enabled: true,
      },
      async () => {
        clock.perf += 50
        clock.wall -= 9_000
        throw new Error('kaboom')
      },
    )
    const r = await tools.execute('boom', {})
    expect(r.success).toBe(false)
    expect(r.latencyTrusted).toBe(false)
    expect(r.duration).toBe(50)
  })
})

describe('格② admin 探测延迟(展示面对 null 显式)', () => {
  const src = readFileSync(resolve(ROOT, 'src/routes/admin/relay-channels.ts'), 'utf8')

  it('③两把探测函数已走出口且返回类型放宽为 number | null', () => {
    expect(src).toContain('startStopwatch')
    expect(src).toContain('latencyMs: number | null')
    expect(src).not.toMatch(/Date\.now\(\) - startedAt/)
  })

  it('③展示面透出 null(真实序列化器:渲染串含 "latencyMs":null,不得是 0)', () => {
    // 探测函数不可达外部 fetch(本票禁真发外部 HTTP),按响应装配的同一形态渲染:
    const payload = success({ ok: false, latencyMs: null as number | null, httpStatus: 0 })
    const json = JSON.stringify(payload)
    expect(json).toContain('"latencyMs":null')
    expect(json).not.toContain('"latencyMs":0')
  })

  it('③写库面兜底一律经 persistableLatency,手写 ?? 0 / !== null 归零(展示响应仍透 null)', () => {
    // 判据方向 2026-09-26 反转,并如实写明理由:原先钉的是"手写 ?? 0 只允许出现在 llm_call_logs
    // 写入处,恰好 1 处" —— 那等于把**第二份实现**当契约钉住。relay-channels 的写库兜底已收进
    // utils/latency-persistence.ts 的 persistableLatency()(本仓同一约定的唯一实现),
    // 所以正确不变量是"手写形态 0 处 + 写库处必须调用出口",比旧判据更严而非更松。
    // 旧判据的合理内核(展示响应不得套 0)保留在下面第三条断言。
    const handWrittenZeroFallback = src.match(/latencyMs: result\.latencyMs \?\? 0/g) ?? []
    const handWrittenFlag = src.match(/latencyTrusted: result\.latencyMs !== null/g) ?? []
    expect(handWrittenZeroFallback).toEqual([])
    expect(handWrittenFlag).toEqual([])
    expect(src).toContain('const latency = persistableLatency(result.elapsedSample)')
    expect(src).toContain('latencyMs: latency.latencyMs,')
    expect(src).toContain('latencyTrusted: latency.latencyTrusted,')
    // 响应面:不可信样本必须透出 null,不得被写库面的兜底污染
    expect(src).toContain('latencyMs: result.latencyMs,')
  })
})

describe('格② clawdbot 生产面无裸耗时差值(剩余登记面)', () => {
  const files = [
    'tools.ts',
    'tool-executor.ts',
    'gateway.ts',
    'canvas.ts',
    'skills.ts',
    'integrations.ts',
    'browser.ts',
  ]
  for (const f of files) {
    it(`${f} 不再含 Date.now() - start`, () => {
      const src = readFileSync(resolve(ROOT, 'src/services/clawdbot', f), 'utf8')
      expect(src).not.toMatch(/Date\.now\(\) - start\b/)
    })
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
