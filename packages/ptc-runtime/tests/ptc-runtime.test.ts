// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  NodePtcRuntime,
  NodeReplRuntime,
  PtcInvalidRequestError,
  isPtcJsonValue,
  type PtcBindingNamespace,
  type PtcJsonValue,
  type PtcRunRequest,
} from '../src/index.js'

const runtimes: NodePtcRuntime[] = []
const winCsc = process.platform === 'win32' &&
  [
    'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe',
    'C:\\Windows\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe',
  ].some((path) => existsSync(path))
const osSandboxRoot = join(
  process.env.ProgramData ?? tmpdir(),
  'IHUI-AI',
  `PTC-tests-${process.pid}`,
)

function makeRuntime(options: ConstructorParameters<typeof NodePtcRuntime>[0] = {}) {
  const runtime = new NodePtcRuntime(options)
  runtimes.push(runtime)
  return runtime
}

function run(
  runtime: NodePtcRuntime,
  request: Omit<PtcRunRequest, 'bindings'> & { bindings?: PtcBindingNamespace[] },
) {
  const spec = runtime.resolve({ bindings: [], ...request })
  return runtime.run(spec)
}

const echoTools: PtcBindingNamespace[] = [
  {
    global: 'tools',
    functions: {
      echo: async (args) => args as PtcJsonValue,
    },
  },
]

/**
 * 程序派生一个长期存活的 Node 孙进程:先把自己的 PID 写进 ready,再一直挂住。
 * 宿主必须在 worker 结束时把孙进程一起清掉;测试用 PID 存活检查,避免计时竞态。
 */
function spawnChildProgram(ready: string, hold: boolean): string {
  const childProgram =
    `const fs = require('node:fs');` +
    `fs.writeFileSync(${JSON.stringify(ready)}, String(process.pid));` +
    `setInterval(() => {}, 1000)`
  const waitForChild =
    `for (let i = 0; i < 100 && !fs.existsSync(${JSON.stringify(ready)}); i += 1) {` +
    `await new Promise((resolve) => setTimeout(resolve, 10));` +
    `}`
  return (
    `const { spawn } = await import('node:child_process');` +
    `const fs = await import('node:fs');` +
    `spawn(process.execPath, ['-e', ${JSON.stringify(childProgram)}],` +
    `{ stdio: 'ignore', windowsHide: true });` +
    waitForChild +
    (hold ? 'await new Promise(() => {});' : '') +
    `return 'ok'`
  )
}

function spawnDetachedProgram(ready: string, exitWorker: boolean): string {
  const childProgram =
    `const fs = require('node:fs');` +
    `fs.writeFileSync(${JSON.stringify(ready)}, String(process.pid));` +
    `setInterval(() => {}, 1000)`
  const waitForChild =
    `for (let i = 0; i < 100 && !fs.existsSync(${JSON.stringify(ready)}); i += 1) {` +
    `await new Promise((resolve) => setTimeout(resolve, 10));` +
    `}`
  return (
    `const { spawn } = await import('node:child_process');` +
    `const fs = await import('node:fs');` +
    `spawn(process.execPath, ['-e', ${JSON.stringify(childProgram)}],` +
    `{ detached: true, stdio: 'ignore', windowsHide: true });` +
    waitForChild +
    (exitWorker ? 'process.exit(0);' : `return 'ok'`)
  )
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function waitForFile(path: string, timeoutMs = 2_000): Promise<boolean> {
  return (async () => {
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      if (existsSync(path)) return true
      await sleep(20)
    }
    return existsSync(path)
  })()
}

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

async function waitForProcessDeath(pid: number, timeoutMs = 2_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (!isProcessAlive(pid)) return true
    await sleep(20)
  }
  return !isProcessAlive(pid)
}

function readPid(path: string): number {
  return Number(readFileSync(path, 'utf8').trim())
}

afterEach(async () => {
  await Promise.all(runtimes.splice(0).map((runtime) => runtime.dispose()))
})

describe('PTC resolve', () => {
  it('fills default timeout and cwd, null keeps no deadline', () => {
    const runtime = makeRuntime()
    const spec = runtime.resolve({ program: 'return 1', bindings: [] })
    expect(spec.timeoutMs).toBe(120_000)
    expect(spec.cwd).toBe(process.cwd())

    const noDeadline = runtime.resolve({
      program: 'return 1',
      bindings: [],
      timeoutMs: null,
    })
    expect(noDeadline.timeoutMs).toBeNull()
  })

  it('caps numeric timeout, floors sub-millisecond and rejects non-positive', () => {
    const runtime = makeRuntime({ maxTimeoutMs: 500, defaultTimeoutMs: 300 })
    expect(runtime.resolve({ program: 'return 1', bindings: [], timeoutMs: 999 }).timeoutMs).toBe(500)
    expect(runtime.resolve({ program: 'return 1', bindings: [], timeoutMs: 0.5 }).timeoutMs).toBe(1)
    expect(() =>
      runtime.resolve({ program: 'return 1', bindings: [], timeoutMs: 0 }),
    ).toThrow(PtcInvalidRequestError)
  })

  it('enforces Node permission model and allows explicit read paths', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ihui-ptc-permission-'))
    const allowedFile = join(dir, 'allowed.txt')
    writeFileSync(allowedFile, 'ok', 'utf8')
    const runtime = makeRuntime()
    try {
      expect(runtime.sandboxMode).toBe('permission')
      const denied = await run(runtime, {
        program: `const fs = await import('node:fs'); try { fs.readFileSync(${JSON.stringify(allowedFile)}, 'utf8'); return 'read' } catch (error) { return 'denied:' + error.code }`,
        cwd: dir,
      })
      expect(denied.value).toBe('denied:ERR_ACCESS_DENIED')

      const allowed = await run(runtime, {
        program: `const fs = await import('node:fs'); return fs.readFileSync(${JSON.stringify(allowedFile)}, 'utf8')`,
        cwd: dir,
        sandboxPolicy: { allowedReadPaths: [allowedFile] },
      })
      expect(allowed.value).toBe('ok')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('rejects sandbox policy when permission model is disabled', () => {
    const runtime = makeRuntime({ permissionModel: false })
    expect(runtime.sandboxMode).toBe('none')
    expect(() =>
      runtime.resolve({
        program: 'return 1',
        bindings: [],
        sandboxPolicy: { allowedReadPaths: [tmpdir()] },
      }),
    ).toThrow(/permissionModel/)
  })

  it('rejects reserved/duplicate globals and bad error metadata', () => {
    const runtime = makeRuntime()
    expect(() =>
      runtime.resolve({
        program: 'return 1',
        bindings: [{ global: 'console', functions: {} }],
      }),
    ).toThrow(/保留名/)
    expect(() =>
      runtime.resolve({
        program: 'return 1',
        bindings: [
          { global: 'tools', functions: {} },
          { global: 'tools', functions: {} },
        ],
      }),
    ).toThrow(/重复/)
    expect(() =>
      runtime.resolve({
        program: 'return 1',
        bindings: [
          {
            global: 'tools',
            functions: {},
            errorClass: { name: 'ToolCallError', memberNameProperty: 'message' },
          },
        ],
      }),
    ).toThrow(/memberNameProperty/)
  })
})

describe('PTC run', () => {
  it('returns a JSON value and captured console output', async () => {
    const runtime = makeRuntime()
    const result = await run(runtime, {
      program: 'console.log("hello", 7); return { ok: true, n: 7 }',
    })
    expect(result.error).toBeUndefined()
    expect(result.logs).toEqual(['hello 7'])
    expect(result.value).toEqual({ ok: true, n: 7 })
  })

  it('calls host bindings with async args and returns their JSON value', async () => {
    const runtime = makeRuntime()
    const result = await run(runtime, {
      program: 'const value = await tools.echo({ a: 1 }); return value',
      bindings: echoTools,
    })
    expect(result.error).toBeUndefined()
    expect(result.value).toEqual({ a: 1 })
  })

  it('supports top-level await and exposes a scrubbed environment', async () => {
    const runtime = makeRuntime()
    const previous = process.env.IHUI_PTC_SECRET
    process.env.IHUI_PTC_SECRET = 'host-only'
    try {
      const result = await run(runtime, {
        program: 'await Promise.resolve(); return process.env.IHUI_PTC_SECRET ?? null',
      })
      expect(result.error).toBeUndefined()
      expect(result.value).toBeNull()
    } finally {
      if (previous === undefined) delete process.env.IHUI_PTC_SECRET
      else process.env.IHUI_PTC_SECRET = previous
    }
  })

  it('strips erasable TypeScript syntax before execution', async () => {
    const runtime = makeRuntime()
    expect(runtime.language).toBe('typescript')
    const result = await run(runtime, {
      program: [
        'interface Row { id: number; label: string }',
        'type RowId = Row["id"]',
        'const row = { id: 7, label: "ok" } satisfies Row',
        'const id: RowId = row.id as RowId',
        'return { id, label: row.label }',
      ].join('\n'),
    })
    expect(result.error).toBeUndefined()
    expect(result.value).toEqual({ id: 7, label: 'ok' })
  })

  it('supports top-level await with TypeScript annotations', async () => {
    const runtime = makeRuntime()
    const result = await run(runtime, {
      program: [
        'const values: number[] = await Promise.all([Promise.resolve(1), Promise.resolve(2)])',
        'const first = values[0]!',
        'return { first, count: values.length as number }',
      ].join('\n'),
    })
    expect(result.error).toBeUndefined()
    expect(result.value).toEqual({ first: 1, count: 2 })
  })

  it('rejects non-erasable TypeScript syntax instead of emitting runtime code', async () => {
    const runtime = makeRuntime()
    const result = await run(runtime, {
      program: 'enum Mode { A }\nreturn Mode.A',
    })
    expect(result.error).toMatchObject({ kind: 'exception' })
    expect(result.error?.message).toMatch(/enum/i)
  })

  it('runs a TypeScript preflight and maps a type error to the program line', async () => {
    const runtime = makeRuntime()
    const result = await run(runtime, {
      program: 'const ok: number = 1\nconst bad: string = ok\nreturn bad',
      typeCheck: true,
    })
    expect(result.error?.kind).toBe('exception')
    expect(result.error?.programLine).toBe(2)
    expect(result.error?.message).toContain('程序第 2 行')
    expect(result.error?.message).toContain('类型检查失败')
  })

  it('accepts a valid program through the TypeScript preflight', async () => {
    const runtime = makeRuntime()
    const result = await run(runtime, {
      program: 'const value: number = 2\nreturn value',
      typeCheck: true,
    })
    expect(result.error).toBeUndefined()
    expect(result.value).toBe(2)
  })

  it('maps an exception line across multi-line erased TypeScript declarations', async () => {
    const runtime = makeRuntime()
    const result = await run(runtime, {
      program: [
        'interface Row {',
        '  id: number',
        '  label: string',
        '}',
        'const row: Row = { id: 1, label: "x" }',
        'throw new Error("boom")',
        'return row.id',
      ].join('\n'),
      typeCheck: true,
    })
    expect(result.error?.kind).toBe('exception')
    expect(result.error?.programLine).toBe(6)
    expect(result.error?.message).toContain('程序第 6 行')
  })

  it('runs in the resolved cwd', async () => {
    const runtime = makeRuntime()
    const dir = mkdtempSync(join(tmpdir(), 'ihui-ptc-test-'))
    try {
      const result = await run(runtime, {
        program: 'return process.cwd()',
        cwd: dir,
      })
      expect(result.error).toBeUndefined()
      expect(result.value).toBe(dir)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('turns a thrown error into an exception result', async () => {
    const runtime = makeRuntime()
    const result = await run(runtime, {
      program: 'throw new Error("boom")',
    })
    expect(result.value).toBeUndefined()
    expect(result.error).toMatchObject({ kind: 'exception' })
    expect(result.error?.message).toContain('boom')
  })

  it('maps a thrown error back to the original program line', async () => {
    const runtime = makeRuntime()
    const result = await run(runtime, {
      program: [
        'const first = 1',
        'const second = 2',
        'throw new Error("line-three")',
      ].join('\n'),
    })
    expect(result.error).toMatchObject({
      kind: 'exception',
      programLine: 3,
    })
    expect(result.error?.message).toContain('line-three')
    expect(result.error?.message).toContain('程序第 3 行')
  })

  it('maps a binding rejection back to the call-site program line', async () => {
    const runtime = makeRuntime()
    const result = await run(runtime, {
      program: [
        'const first = 1',
        'await tools.fail({})',
        'return 3',
      ].join('\n'),
      bindings: [
        {
          global: 'tools',
          functions: {
            fail: async () => {
              throw new Error('binding-boom')
            },
          },
        },
      ],
    })
    expect(result.error).toMatchObject({
      kind: 'exception',
      programLine: 2,
    })
    expect(result.error?.message).toContain('tools.fail: binding-boom')
    expect(result.error?.message).toContain('程序第 2 行')
  })

  it('terminates a hung binding at the per-call timeout', async () => {
    const runtime = makeRuntime()
    const started = Date.now()
    const result = await run(runtime, {
      program: ['const first = 1', 'await tools.hang({})'].join('\n'),
      bindingTimeoutMs: 250,
      bindings: [
        {
          global: 'tools',
          functions: {
            hang: () => new Promise(() => undefined),
          },
        },
      ],
    })
    expect(result.error).toMatchObject({
      kind: 'timeout',
      programLine: 2,
    })
    expect(result.error?.message).toContain('tools.hang')
    expect(result.error?.message).toContain('binding timed out after 250ms')
    expect(result.error?.message).toContain('程序第 2 行')
    expect(Date.now() - started).toBeLessThan(2_000)
  })

  it('treats bindingTimeoutMs 0 as disabled and rejects negative values', () => {
    const runtime = makeRuntime()
    const spec = runtime.resolve({
      program: 'return 1',
      bindings: [],
      bindingTimeoutMs: 0,
    })
    expect(spec.bindingTimeoutMs).toBeNull()
    expect(() =>
      runtime.resolve({ program: 'return 1', bindings: [], bindingTimeoutMs: -1 }),
    ).toThrow(/bindingTimeoutMs/)
  })

  it('types binding rejections with the declared error class', async () => {
    const runtime = makeRuntime()
    const result = await run(runtime, {
      program:
        'try { await tools.fail({}); return { unreachable: true } } catch (error) { return { name: error.name, tool: error.toolName, message: error.message } }',
      bindings: [
        {
          global: 'tools',
          functions: {
            fail: async () => {
              throw new Error('no such resource')
            },
          },
          errorClass: { name: 'ToolCallError', memberNameProperty: 'toolName' },
        },
      ],
    })
    expect(result.error).toBeUndefined()
    expect(result.value).toEqual({
      name: 'ToolCallError',
      tool: 'fail',
      message: 'no such resource',
    })
  })

  it('rejects a non-JSON binding return as a catchable binding error', async () => {
    const runtime = makeRuntime()
    const result = await run(runtime, {
      program:
        'try { await tools.bad({}); return "no" } catch (error) { return { message: error.message } }',
      bindings: [
        {
          global: 'tools',
          functions: {
            bad: async () => 1n as unknown as PtcJsonValue,
          },
        },
      ],
    })
    expect(result.error).toBeUndefined()
    expect(result.value).toEqual({ message: '绑定返回值不是无损 JSON' })
  })

  it('kills spawned descendants after a successful result', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ihui-ptc-tree-success-'))
    const runtime = makeRuntime({ defaultTimeoutMs: 5_000 })
    try {
      const ready = join(dir, 'success-ready.txt')
      const result = await run(runtime, {
        program: `console.log('before-tree-kill');${spawnChildProgram(ready, false)}`,
        cwd: tmpdir(),
        sandboxPolicy: {
          allowedReadPaths: [dir, tmpdir()],
          allowedWritePaths: [dir],
          allowChildProcess: true,
        },
        timeoutMs: 5_000,
      })
      expect(result.error).toBeUndefined()
      expect(result.value).toBe('ok')
      expect(result.logs).toContain('before-tree-kill')
      expect(existsSync(ready)).toBe(true)
      const childPid = readPid(ready)
      expect(await waitForProcessDeath(childPid)).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('kills detached descendants after a successful result', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ihui-ptc-job-success-'))
    const runtime = makeRuntime({ defaultTimeoutMs: 5_000 })
    try {
      const ready = join(dir, 'detached-success.txt')
      const result = await run(runtime, {
        program: spawnDetachedProgram(ready, false),
        cwd: tmpdir(),
        sandboxPolicy: {
          allowedReadPaths: [dir, tmpdir()],
          allowedWritePaths: [dir],
          allowChildProcess: true,
        },
        timeoutMs: 5_000,
      })
      expect(result.error).toBeUndefined()
      expect(result.value).toBe('ok')
      const childPid = readPid(ready)
      expect(await waitForProcessDeath(childPid)).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('kills detached descendants when worker exits before a result', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ihui-ptc-job-selfexit-'))
    const runtime = makeRuntime({ defaultTimeoutMs: 5_000 })
    try {
      const ready = join(dir, 'detached-selfexit.txt')
      const result = await run(runtime, {
        program: spawnDetachedProgram(ready, true),
        cwd: tmpdir(),
        sandboxPolicy: {
          allowedReadPaths: [dir, tmpdir()],
          allowedWritePaths: [dir],
          allowChildProcess: true,
        },
        timeoutMs: 5_000,
      })
      expect(result.error?.kind).toBe('worker-exit')
      const childPid = readPid(ready)
      expect(await waitForProcessDeath(childPid)).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('kills spawned descendants when execution aborts', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ihui-ptc-tree-abort-'))
    const runtime = makeRuntime({ defaultTimeoutMs: 5_000 })
    try {
      const ready = join(dir, 'abort-ready.txt')
      const controller = new AbortController()
      const running = run(runtime, {
        program: spawnChildProgram(ready, true),
        cwd: tmpdir(),
        sandboxPolicy: {
          allowedReadPaths: [dir, tmpdir()],
          allowedWritePaths: [dir],
          allowChildProcess: true,
        },
        timeoutMs: 5_000,
        signal: controller.signal,
      })
      expect(await waitForFile(ready)).toBe(true)
      const childPid = readPid(ready)
      controller.abort()
      const result = await running
      expect(result.error?.kind).toBe('abort')
      expect(await waitForProcessDeath(childPid)).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('distinguishes timeout from abort', async () => {
    const runtime = makeRuntime({ defaultTimeoutMs: 300 })
    const timeout = await run(runtime, {
      program: 'await new Promise(() => {}); return 1',
    })
    expect(timeout.error?.kind).toBe('timeout')

    const controller = new AbortController()
    controller.abort()
    const aborted = await run(runtime, {
      program: 'return 1',
      signal: controller.signal,
    })
    expect(aborted.error?.kind).toBe('abort')
  })

  it('reports worker exit before a result', async () => {
    const runtime = makeRuntime()
    const result = await run(runtime, { program: 'process.exit(7)' })
    expect(result.error?.kind).toBe('worker-exit')
    expect(result.error?.message).toContain('code 7')
  })

  it('rejects a non-lossless completion value', async () => {
    const runtime = makeRuntime()
    const result = await run(runtime, { program: 'return 1n' })
    expect(result.error?.kind).toBe('invalid-output')
  })

  it('stops a run whose captured logs exceed the output budget', async () => {
    const runtime = makeRuntime({ maxOutputBytes: 120 })
    const result = await run(runtime, {
      program: 'for (let i = 0; i < 20; i += 1) console.log("x".repeat(100)); return 1',
    })
    expect(result.error?.kind).toBe('output-limit')
    expect(result.logs.length).toBeGreaterThan(0)
  })

  it('keeps results ordered when independent bindings overlap', async () => {
    const runtime = makeRuntime()
    const result = await run(runtime, {
      program:
        'const [a, b] = await Promise.all([tools.echo("a"), tools.echo("b")]); return [a, b]',
      bindings: echoTools,
    })
    expect(result.error).toBeUndefined()
    expect(result.value).toEqual(['a', 'b'])
  })
})

describe('PTC lifecycle', () => {
  it('release is a no-op for the one-shot runtime', async () => {
    const runtime = makeRuntime()
    await expect(runtime.release({})).resolves.toBeUndefined()
    await expect(runtime.release(null as unknown as object)).rejects.toThrow(TypeError)
  })

  it('dispose is idempotent and blocks later runs', async () => {
    const runtime = makeRuntime()
    await runtime.dispose()
    await runtime.dispose()
    expect(() => runtime.resolve({ program: 'return 1', bindings: [] })).not.toThrow()
    await expect(run(runtime, { program: 'return 1' })).rejects.toThrow(/dispose/)
  })

  it('dispose kills descendants of an active run', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ihui-ptc-tree-dispose-'))
    const runtime = makeRuntime()
    try {
      const ready = join(dir, 'dispose-ready.txt')
      const spec = runtime.resolve({
        program: spawnChildProgram(ready, true),
        bindings: [],
        cwd: tmpdir(),
        sandboxPolicy: {
          allowedReadPaths: [dir, tmpdir()],
          allowedWritePaths: [dir],
          allowChildProcess: true,
        },
        timeoutMs: null,
      })
      const running = runtime.run(spec)
      expect(await waitForFile(ready)).toBe(true)
      const childPid = readPid(ready)
      await runtime.dispose()
      await running
      expect(await waitForProcessDeath(childPid)).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('recognizes only plain JSON values', () => {
    expect(isPtcJsonValue({ a: [1, true, null, 'x'] })).toBe(true)
    expect(isPtcJsonValue(Number.NaN)).toBe(false)
    expect(isPtcJsonValue({ a: 1n })).toBe(false)
    expect(isPtcJsonValue(new Date())).toBe(false)
  })
})

describe('PTC retained REPL', () => {  const replRuntimes: NodeReplRuntime[] = []

  function makeReplRuntime(
    options: ConstructorParameters<typeof NodeReplRuntime>[0] = {},
  ): NodeReplRuntime {
    const runtime = new NodeReplRuntime(options)
    replRuntimes.push(runtime)
    return runtime
  }

  function replRun(
    runtime: NodeReplRuntime,
    request: Omit<PtcRunRequest, 'bindings'> & { bindings?: PtcBindingNamespace[] },
  ) {
    return runtime.run(runtime.resolve({ bindings: [], programFormat: 'repl', ...request }))
  }

  afterEach(async () => {
    await Promise.all(replRuntimes.splice(0).map((runtime) => runtime.dispose()))
  })

  it('rejects function-body and defaults to repl format', () => {
    const runtime = makeReplRuntime()
    expect(runtime.retainsState).toBe(true)
    expect(runtime.isolation.retainedState).toBe(true)
    expect(runtime.resolve({ program: '1 + 1', bindings: [] }).programFormat).toBe('repl')
    expect(() =>
      runtime.resolve({ program: 'return 1', programFormat: 'function-body', bindings: [] }),
    ).toThrow(PtcInvalidRequestError)
  })

  it('keeps top-level declarations, functions and awaited values across runs', async () => {
    const runtime = makeReplRuntime()
    const owner = {}
    const first = await replRun(runtime, {
      program: 'let counter = 1; const label = "kept"; function bump() { counter += 1 }; await Promise.resolve(0); counter',
      stateOwner: owner,
    })
    expect(first.error).toBeUndefined()
    expect(first.value).toBe(1)
    const second = await replRun(runtime, {
      program: 'bump(); counter += 1; label',
      stateOwner: owner,
    })
    expect(second.error).toBeUndefined()
    expect(second.value).toBe('kept')
  })

  it('captures console output and binding calls in retained mode', async () => {
    const runtime = makeReplRuntime({ defaultTimeoutMs: 5_000 })
    const owner = {}
    const tools: PtcBindingNamespace[] = [
      {
        global: 'tools',
        functions: {
          add: async (args) => {
            const value = args as { a: number; b: number }
            return { sum: value.a + value.b }
          },
        },
      },
    ]
    const result = await replRun(runtime, {
      program: 'console.log("hello"); const sum = await tools.add({ a: 2, b: 3 }); sum',
      stateOwner: owner,
      bindings: tools,
    })
    expect(result.error).toBeUndefined()
    expect(result.logs).toEqual(['hello'])
    expect(result.value).toEqual({ sum: 5 })
  })

  it('preserves mutations that happened before an exception', async () => {
    const runtime = makeReplRuntime({ defaultTimeoutMs: 5_000 })
    const owner = {}
    await replRun(runtime, { program: 'let counter = 1', stateOwner: owner })
    const failed = await replRun(runtime, {
      program: 'counter = 3; throw new Error("boom")',
      stateOwner: owner,
    })
    expect(failed.error).toMatchObject({ kind: 'exception', programLine: 1 })
    const after = await replRun(runtime, { program: 'counter', stateOwner: owner })
    expect(after.value).toBe(3)
  })

  it('clears retained variables after a timeout', async () => {
    const runtime = makeReplRuntime({ defaultTimeoutMs: 1_000 })
    const owner = {}
    await replRun(runtime, { program: 'let counter = 1', stateOwner: owner })
    const timedOut = await replRun(runtime, {
      program: 'await new Promise(() => {})',
      stateOwner: owner,
      // CI 冷启动/杀树后新会话可能超过 250ms;超时断言显式收紧,不靠默认值。
      timeoutMs: 250,
    })
    expect(timedOut.error).toMatchObject({ kind: 'timeout' })
    const after = await replRun(runtime, { program: 'typeof counter', stateOwner: owner })
    expect(after.error).toBeUndefined()
    expect(after.value).toBe('undefined')
  })

  it('counts final value bytes toward the output budget', async () => {
    const runtime = makeReplRuntime({ defaultTimeoutMs: 5_000, maxOutputBytes: 64 })
    const result = await replRun(runtime, { program: '"x".repeat(200)' })
    expect(result.error).toMatchObject({ kind: 'output-limit' })
  })

  it('isolates distinct owners and clears state on release', async () => {
    const runtime = makeReplRuntime()
    const firstOwner = {}
    const secondOwner = {}
    await replRun(runtime, { program: 'let local = 1', stateOwner: firstOwner })
    const second = await replRun(runtime, { program: 'typeof local', stateOwner: secondOwner })
    expect(second.value).toBe('undefined')
    await runtime.release(firstOwner)
    const afterRelease = await replRun(runtime, {
      program: 'typeof local',
      stateOwner: firstOwner,
    })
    expect(afterRelease.value).toBe('undefined')
  })

  it('runs ownerless requests in a fresh REPL each time', async () => {
    const runtime = makeReplRuntime()
    await replRun(runtime, { program: 'let local = 1' })
    const next = await replRun(runtime, { program: 'typeof local' })
    expect(next.value).toBe('undefined')
  })

  it('accepts script format on the same evaluator', async () => {
    const runtime = makeReplRuntime()
    const owner = {}
    const result = await runtime.run(
      runtime.resolve({
        program: 'let value = await Promise.resolve(9); value',
        programFormat: 'script',
        stateOwner: owner,
        bindings: [],
      }),
    )
    expect(result).toMatchObject({ value: 9 })
    await runtime.release(owner)
  })
})

describe.skipIf(!winCsc)('Windows AppContainer OS kernel sandbox', () => {
  const denyRoot = join(process.env.SystemDrive ?? 'C:\\', `IHUI-PTC-DENY-${process.pid}`)

  afterAll(() => {
    rmSync(osSandboxRoot, { recursive: true, force: true })
    rmSync(denyRoot, { recursive: true, force: true })
  })

  it('runs a worker behind an AppContainer token', async () => {
    mkdirSync(osSandboxRoot, { recursive: true })
    const runtime = makeRuntime({ osSandbox: true, osSandboxRoot })
    const result = await run(runtime, { program: 'return 7 * 6', cwd: osSandboxRoot })
    expect(result).toMatchObject({ value: 42 })
  })

  it('denies filesystem access outside the AppContainer ACL', async () => {
    mkdirSync(denyRoot, { recursive: true })
    const secret = join(denyRoot, 'secret.txt')
    writeFileSync(secret, 'secret')
    const runtime = makeRuntime({
      osSandbox: true,
      osSandboxRoot,
      permissionModel: false,
    })
    const result = await run(runtime, {
      program: `const fs = await import('node:fs'); return fs.readFileSync(${JSON.stringify(secret)}, 'utf8')`,
      cwd: osSandboxRoot,
    })
    expect(result.error).toMatchObject({ kind: 'exception' })
    expect(result.error?.message).toMatch(/EPERM|EACCES/)
  })

  it('allows explicit read/write policy paths through both layers', async () => {
    mkdirSync(osSandboxRoot, { recursive: true })
    const readDir = mkdtempSync(join(osSandboxRoot, 'read-'))
    const writeDir = mkdtempSync(join(osSandboxRoot, 'write-'))
    const input = join(readDir, 'input.txt')
    const output = join(writeDir, 'output.txt')
    writeFileSync(input, 'hello-os')
    const runtime = makeRuntime({ osSandbox: true, osSandboxRoot })
    const result = await run(runtime, {
      program:
        `const fs = await import('node:fs'); ` +
        `const text = fs.readFileSync(${JSON.stringify(input)}, 'utf8'); ` +
        `fs.writeFileSync(${JSON.stringify(output)}, text.toUpperCase()); return text`,
      cwd: osSandboxRoot,
      sandboxPolicy: { allowedReadPaths: [readDir], allowedWritePaths: [writeDir] },
    })
    expect(result).toMatchObject({ value: 'hello-os' })
    expect(readFileSync(output, 'utf8')).toBe('HELLO-OS')
  })

  it('keeps REPL state across calls inside the same AppContainer worker', async () => {
    mkdirSync(osSandboxRoot, { recursive: true })
    const runtime = new NodeReplRuntime({ osSandbox: true, osSandboxRoot, defaultTimeoutMs: 5_000 })
    const owner = {}
    try {
      const first = await runtime.run(
        runtime.resolve({
          program: 'let x = 40',
          programFormat: 'repl',
          bindings: [],
          cwd: osSandboxRoot,
          stateOwner: owner,
        }),
      )
      const second = await runtime.run(
        runtime.resolve({
          program: 'x + 2',
          programFormat: 'repl',
          bindings: [],
          cwd: osSandboxRoot,
          stateOwner: owner,
        }),
      )
      expect(first.error).toBeUndefined()
      expect(second).toMatchObject({ value: 42 })
    } finally {
      await runtime.dispose()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
