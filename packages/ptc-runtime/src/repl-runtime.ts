// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve as resolvePath } from 'node:path'
import { Buffer } from 'node:buffer'

import { PtcInvalidRequestError } from './errors.js'
import { PTC_JOB_GUARD_SCRIPT, startWindowsJobGuard, type WindowsJobGuard } from './job-guard.js'
import { killProcessTree } from './process-tree.js'
import { WindowsAppContainerSandbox } from './appcontainer.js'
import { spawnWorker, type WorkerChannel } from './worker-transport.js'
import { PTC_REPL_WORKER_SOURCE } from './repl-worker-source.js'
import {
  PTC_DEFAULT_BINDING_TIMEOUT_MS,
  PTC_DEFAULT_TIMEOUT_MS,
  PTC_HEAP_LIMIT_MB,
  PTC_MAX_BINDING_TIMEOUT_MS,
  PTC_MAX_MESSAGE_BYTES,
  PTC_MAX_OUTPUT_BYTES,
  PTC_MAX_PENDING_CALLS,
  PTC_MAX_TIMEOUT_MS,
  childEnvironment,
  delay,
  isPtcJsonValue,
  permissionModelArgs,
  positiveIntegerOption,
  resolveSandboxPaths,
  validateBindings,
  validateRunSpec,
  waitForExit,
  zeroOrPositiveIntegerOption,
} from './runtime.js'
import type {
  PtcBindingNamespace,
  PtcFailureKind,
  PtcJsonValue,
  PtcRunRequest,
  PtcRunResult,
  PtcRunSpec,
  PtcRuntime,
  PtcSandboxPolicy,
} from './types.js'

export interface NodeReplRuntimeOptions {
  defaultTimeoutMs?: number
  maxTimeoutMs?: number
  /** 单绑定默认上限;0 表示关闭。 */
  defaultBindingTimeoutMs?: number
  /** 单绑定上限的封顶;缺省 600000。 */
  maxBindingTimeoutMs?: number
  maxOutputBytes?: number
  maxMessageBytes?: number
  maxPendingCalls?: number
  heapLimitMb?: number
  /** 是否启用 Node permission-model;缺省 true,仅 Node >=22.13 可用。 */
  permissionModel?: boolean
  /** Windows 是否启用 Job Object 看守;缺省 true,非 Windows 无效果。 */
  jobObject?: boolean
  /** 测试注入用;缺省 process.execPath。 */
  executablePath?: string
  /** 可选 Windows AppContainer 内核沙箱，默认关闭。 */
  osSandbox?: boolean
  /** AppContainer 的 worker 根目录;缺省 %ProgramData%\IHUI-AI\PTC。 */
  osSandboxRoot?: string
}

interface RunContext {
  readonly id: number
  readonly logs: string[]
  logsBytes: number
  pendingCalls: number
  timer: NodeJS.Timeout | null
  settled: boolean
  removeAbort?: () => void
  readonly resolve: (result: PtcRunResult) => void
}

interface ReplMessage {
  type?: unknown
  [key: string]: unknown
}

interface BindingCall {
  readonly fn: (args: unknown) => Promise<PtcJsonValue>
}

/**
 * 保留式 PTC runtime:一个 stateOwner 对应一个 Node REPL 子进程。
 * REPL 的顶层变量、函数和对象身份跨 run 保留;异常/超时/abort 的清理
 * 规则见 README。没有 stateOwner 时退化为一次性 REPL 进程。
 */
export class NodeReplRuntime implements PtcRuntime {
  readonly language = 'typescript' as const
  readonly isolation = {
    kind: 'child-process' as const,
    retainedState: true,
  }
  readonly retainsState = true
  readonly sandboxMode: 'permission' | 'none'
  readonly timeout: { defaultMs: number; maxMs: number }
  readonly executionInstructions =
    'run_code runs REPL/script statements, not an async function body. Top-level declarations, await and a final expression are supported; top-level return is rejected. Use `await tools.<name>(args)` for host bindings; every binding argument and result must be lossless JSON. The final JSON expression becomes the completion value and `console.log` is captured. With a stateOwner, top-level variables, functions and object identities survive later run_code calls; omit stateOwner for a fresh environment. An exception preserves mutations that happened before it. A timeout, abort or output overflow terminates the retained process and clears its variables. The child runs under Node permission-model confinement: no direct filesystem writes, child processes or worker threads unless the caller grants them; use bindings for files. The child process starts with a fresh environment; retained state never survives process exit or release.'

  private readonly maxOutputBytes: number
  private readonly maxMessageBytes: number
  private readonly maxPendingCalls: number
  private readonly maxBindingTimeoutMs: number
  private readonly defaultBindingTimeoutMs: number
  private readonly heapLimitMb: number
  private readonly permissionModel: boolean
  private readonly jobObject: boolean
  private readonly executablePath: string
  private readonly osSandbox: WindowsAppContainerSandbox | undefined
  private readonly workerDir: string
  private readonly workerPath: string
  private readonly jobGuardPath: string
  private readonly sessions = new Map<object, ReplSession>()
  private readonly ephemeral = new Set<ReplSession>()
  private disposed = false

  constructor(options: NodeReplRuntimeOptions = {}) {
    this.maxOutputBytes = positiveIntegerOption(
      options.maxOutputBytes,
      PTC_MAX_OUTPUT_BYTES,
      'maxOutputBytes',
    )
    this.maxMessageBytes = positiveIntegerOption(
      options.maxMessageBytes,
      PTC_MAX_MESSAGE_BYTES,
      'maxMessageBytes',
    )
    this.maxPendingCalls = positiveIntegerOption(
      options.maxPendingCalls,
      PTC_MAX_PENDING_CALLS,
      'maxPendingCalls',
    )
    this.heapLimitMb = positiveIntegerOption(
      options.heapLimitMb,
      PTC_HEAP_LIMIT_MB,
      'heapLimitMb',
    )
    this.defaultBindingTimeoutMs = zeroOrPositiveIntegerOption(
      options.defaultBindingTimeoutMs,
      PTC_DEFAULT_BINDING_TIMEOUT_MS,
      'defaultBindingTimeoutMs',
    )
    this.maxBindingTimeoutMs = positiveIntegerOption(
      options.maxBindingTimeoutMs,
      PTC_MAX_BINDING_TIMEOUT_MS,
      'maxBindingTimeoutMs',
    )
    const defaultTimeoutMs = positiveIntegerOption(
      options.defaultTimeoutMs,
      PTC_DEFAULT_TIMEOUT_MS,
      'defaultTimeoutMs',
    )
    const maxTimeoutMs = positiveIntegerOption(
      options.maxTimeoutMs,
      PTC_MAX_TIMEOUT_MS,
      'maxTimeoutMs',
    )
    if (defaultTimeoutMs > maxTimeoutMs) {
      throw new PtcInvalidRequestError('defaultTimeoutMs 不能大于 maxTimeoutMs')
    }
    this.timeout = { defaultMs: defaultTimeoutMs, maxMs: maxTimeoutMs }
    this.permissionModel = options.permissionModel !== false
    this.jobObject = options.jobObject !== false
    this.sandboxMode = this.permissionModel ? 'permission' : 'none'
    this.executablePath = options.executablePath ?? process.execPath
    const sandboxRoot = options.osSandboxRoot ??
      join(process.env.ProgramData ?? 'C:\\ProgramData', 'IHUI-AI', 'PTC')
    if (options.osSandbox === true) {
      try {
        mkdirSync(sandboxRoot, { recursive: true })
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error)
        throw new PtcInvalidRequestError(`osSandbox 根目录不可用: ${sandboxRoot} (${detail})`)
      }
    }
    this.workerDir = options.osSandbox === true
      ? mkdtempSync(join(sandboxRoot, 'run-'))
      : mkdtempSync(join(tmpdir(), 'ihui-ptc-repl-'))
    this.workerPath = join(this.workerDir, 'repl-worker.cjs')
    this.jobGuardPath = join(this.workerDir, 'job-guard.ps1')
    writeFileSync(this.workerPath, PTC_REPL_WORKER_SOURCE, { encoding: 'utf8', mode: 0o600 })
    if (this.jobObject && process.platform === 'win32') {
      writeFileSync(this.jobGuardPath, PTC_JOB_GUARD_SCRIPT, {
        encoding: 'utf8',
        mode: 0o600,
      })
    }
    this.osSandbox = options.osSandbox === true
      ? new WindowsAppContainerSandbox({
          workerDir: this.workerDir,
          executablePath: this.executablePath,
        })
      : undefined
  }

  resolve(request: PtcRunRequest): PtcRunSpec {
    if (!request || typeof request.program !== 'string' || request.program.trim() === '') {
      throw new PtcInvalidRequestError('program 必须是非空字符串')
    }
    const format = request.programFormat ?? 'repl'
    if (format !== 'repl' && format !== 'script') {
      throw new PtcInvalidRequestError('NodeReplRuntime 只支持 programFormat=repl/script')
    }
    if (request.stateOwner !== undefined) {
      if (
        typeof request.stateOwner !== 'object' ||
        request.stateOwner === null ||
        Array.isArray(request.stateOwner)
      ) {
        throw new PtcInvalidRequestError('stateOwner 必须是对象')
      }
    }
    const messageBytes = Buffer.byteLength(request.program, 'utf8')
    if (messageBytes > this.maxMessageBytes) {
      throw new PtcInvalidRequestError(
        `program 超过 maxMessageBytes=${this.maxMessageBytes}`,
      )
    }
    if (request.sandboxPolicy !== undefined && !this.permissionModel) {
      throw new PtcInvalidRequestError('permissionModel 已关闭,不能接受 sandboxPolicy')
    }
    validateBindings(request.bindings)
    const cwd = resolvePath(request.cwd ?? process.cwd())
    if (!existsSync(cwd) || !statSync(cwd).isDirectory()) {
      throw new PtcInvalidRequestError(`cwd 不是已存在目录: ${cwd}`)
    }
    return {
      ...request,
      programFormat: format,
      cwd,
      sandboxPolicy: resolveSandboxPolicy(request.sandboxPolicy),
      timeoutMs: this.resolveTimeout(request.timeoutMs),
      bindingTimeoutMs: this.resolveBindingTimeout(request.bindingTimeoutMs),
      // REPL 只做 strip-only 语法擦除;不拿函数体类型预检去误判顶层声明。
      typeCheck: false,
    }
  }

  async run(spec: PtcRunSpec): Promise<PtcRunResult> {
    if (this.disposed) throw new PtcInvalidRequestError('runtime 已 dispose')
    validateRunSpec(spec, this.timeout.maxMs)
    if (spec.signal?.aborted === true) {
      return { logs: [], error: { kind: 'abort', message: 'execution aborted before start' } }
    }
    const owner = spec.stateOwner
    let session = owner === undefined ? undefined : this.sessions.get(owner)
    if (owner !== undefined && session !== undefined && session.isDead) {
      this.sessions.delete(owner)
      session = undefined
    }
    if (session === undefined) {
      session = new ReplSession(this, spec)
      if (owner === undefined) this.ephemeral.add(session)
      else this.sessions.set(owner, session)
    } else {
      session.assertCompatible(spec)
    }
    try {
      return await session.run(spec)
    } finally {
      if (owner === undefined) {
        this.ephemeral.delete(session)
        await session.close()
      }
      if (session.isDead && owner !== undefined) {
        this.sessions.delete(owner)
      }
    }
  }

  async release(owner: object): Promise<void> {
    if (typeof owner !== 'object' || owner === null || Array.isArray(owner)) {
      throw new TypeError('stateOwner 必须是对象')
    }
    const session = this.sessions.get(owner)
    if (session === undefined) return
    this.sessions.delete(owner)
    await session.close()
  }

  async dispose(): Promise<void> {
    if (this.disposed) return
    this.disposed = true
    const sessions = [...this.sessions.values(), ...this.ephemeral.values()]
    this.sessions.clear()
    this.ephemeral.clear()
    await Promise.all(sessions.map(async (session) => session.close()))
    this.osSandbox?.dispose()
    try {
      rmSync(this.workerDir, { recursive: true, force: true })
    } catch {
      // 临时目录清理失败不影响已经完成的终止。
    }
  }

  private resolveTimeout(value: number | null | undefined): number | null {
    if (value === undefined) return this.timeout.defaultMs
    if (value === null) return null
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
      throw new PtcInvalidRequestError('timeoutMs 必须是正数或 null')
    }
    return Math.max(1, Math.min(Math.floor(value), this.timeout.maxMs))
  }

  private resolveBindingTimeout(value: number | null | undefined): number | null {
    if (value === undefined) {
      return this.defaultBindingTimeoutMs === 0 ? null : this.defaultBindingTimeoutMs
    }
    if (value === null) return null
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new PtcInvalidRequestError('bindingTimeoutMs 必须是非负数或 null')
    }
    if (value === 0) return null
    return Math.max(1, Math.min(Math.floor(value), this.maxBindingTimeoutMs))
  }

  /** @internal */
  get options(): {
    readonly maxOutputBytes: number
    readonly maxMessageBytes: number
    readonly maxPendingCalls: number
    readonly heapLimitMb: number
    readonly permissionModel: boolean
    readonly jobObject: boolean
    readonly executablePath: string
    readonly workerPath: string
    readonly jobGuardPath: string
    readonly osSandbox: WindowsAppContainerSandbox | undefined
  } {
    return {
      maxOutputBytes: this.maxOutputBytes,
      maxMessageBytes: this.maxMessageBytes,
      maxPendingCalls: this.maxPendingCalls,
      heapLimitMb: this.heapLimitMb,
      permissionModel: this.permissionModel,
      jobObject: this.jobObject,
      executablePath: this.executablePath,
      workerPath: this.workerPath,
      jobGuardPath: this.jobGuardPath,
      osSandbox: this.osSandbox,
    }
  }
}

class ReplSession {
  private readonly runtime: NodeReplRuntime
  private readonly child: ChildProcess
  private readonly worker: WorkerChannel
  private readonly jobGuard: WindowsJobGuard | undefined
  private readonly policyKey: string
  readonly cwd: string
  private readonly ready: Promise<void>
  private resolveReady: (() => void) | null = null
  private rejectReady: ((error: Error) => void) | null = null
  private readonly inited: Promise<void>
  private resolveInited: (() => void) | null = null
  private rejectInited: ((error: Error) => void) | null = null
  private initSent = false
  private closed = false
  private current: RunContext | null = null
  private nextRunId = 1
  private stderrTail = ''
  private bindings = new Map<string, BindingCall>()

  constructor(runtime: NodeReplRuntime, spec: PtcRunSpec) {
    this.runtime = runtime
    this.cwd = spec.cwd
    this.policyKey = JSON.stringify(spec.sandboxPolicy ?? null)
    const options = runtime.options
    options.osSandbox?.prepare(spec.cwd, spec.sandboxPolicy)
    const env = childEnvironment()
    if (options.osSandbox !== undefined) {
      env.TEMP = options.osSandbox.workerDir
      env.TMP = options.osSandbox.workerDir
    }
    this.worker = spawnWorker({
      workerPath: options.workerPath,
      cwd: spec.cwd,
      env,
      executablePath: options.executablePath,
      execArgv: [
        `--max-old-space-size=${options.heapLimitMb}`,
        '--disable-warning=ExperimentalWarning',
        // AppContainer 下 Module 加载主脚本会 realpathSync 逐级到盘符根,内核按 ACL
        // 直接 EPERM lstat 'C:\'(2026-12-06 实测);保留符号链接形态即跳过该 realpath。
        ...(options.osSandbox === undefined ? [] : ['--preserve-symlinks-main']),
        ...(options.permissionModel
          ? permissionModelArgs(options.workerPath, spec.sandboxPolicy)
          : []),
      ],
      detached: process.platform !== 'win32' && options.osSandbox === undefined,
      ...(options.osSandbox === undefined
        ? {}
        : {
            sandbox: {
              helperPath: options.osSandbox.helperPath,
              profileName: options.osSandbox.profileName,
            },
          }),
    })
    this.child = this.worker.child
    this.jobGuard =
      options.jobObject && process.platform === 'win32'
        ? startWindowsJobGuard(this.child, options.jobGuardPath)
        : undefined
    this.ready = new Promise<void>((resolveReady, rejectReady) => {
      this.resolveReady = resolveReady
      this.rejectReady = rejectReady
    })
    this.inited = new Promise<void>((resolveInited, rejectInited) => {
      this.resolveInited = resolveInited
      this.rejectInited = rejectInited
    })
    this.worker.onLog((text) => {
      // worker 自己的 stdout 已被重定向;这里保留尾部诊断,不进入程序日志。
      this.stderrTail = (this.stderrTail + text).slice(-2_000)
    })
    this.worker.onStderr((text) => {
      this.stderrTail = (this.stderrTail + text).slice(-2_000)
    })
    this.worker.onMessage((message: unknown) => this.onMessage(message))
    this.child.once('error', (error: Error) => this.failReady(error))
    this.child.once('exit', (code, signal) => {
      const status = code === null ? `signal ${String(signal)}` : `code ${code}`
      const message = `保留式 worker 在结果前退出(${status})` +
        (this.stderrTail === '' ? '' : `; stderr=${this.stderrTail}`)
      this.closed = true
      this.failReady(new Error(message))
      this.failInited(new Error(message))
      if (this.current !== null) {
        this.finishCurrent({
          logs: this.current.logs,
          error: { kind: 'worker-exit', message },
        })
      }
    })
  }

  get isDead(): boolean {
    return this.closed
  }

  assertCompatible(spec: PtcRunSpec): void {
    if (this.cwd !== spec.cwd) {
      throw new PtcInvalidRequestError('同一 stateOwner 不能改变 cwd')
    }
    if (this.policyKey !== JSON.stringify(spec.sandboxPolicy ?? null)) {
      throw new PtcInvalidRequestError('同一 stateOwner 不能改变 sandboxPolicy')
    }
  }

  async run(spec: PtcRunSpec): Promise<PtcRunResult> {
    if (this.closed) {
      return { logs: [], error: { kind: 'worker-exit', message: '保留式 worker 已退出' } }
    }
    if (this.current !== null) {
      throw new PtcInvalidRequestError('同一 stateOwner 已有执行在飞')
    }
    await this.start(spec)
    if (this.closed) {
      return { logs: [], error: { kind: 'worker-exit', message: '保留式 worker 初始化失败' } }
    }
    this.bindings = buildBindingMap(spec.bindings)
    this.send({
      type: 'bindings',
      bindings: serializeBindings(spec.bindings),
    })
    const id = this.nextRunId
    this.nextRunId += 1
    return await new Promise<PtcRunResult>((resolveRun) => {
      const context: RunContext = {
        id,
        logs: [],
        logsBytes: 0,
        pendingCalls: 0,
        timer: null,
        settled: false,
        resolve: resolveRun,
      }
      this.current = context
      const onAbort = (): void => {
        this.finishFailure(context, 'abort', 'execution aborted', true)
      }
      spec.signal?.addEventListener('abort', onAbort, { once: true })
      context.removeAbort = () => spec.signal?.removeEventListener('abort', onAbort)
      if (spec.timeoutMs !== null) {
        context.timer = setTimeout(() => {
          this.finishFailure(
            context,
            'timeout',
            `execution timed out after ${spec.timeoutMs}ms`,
            true,
          )
        }, spec.timeoutMs)
      }
      this.send({ type: 'run', id, program: spec.program })
      if (spec.signal?.aborted === true) onAbort()
    })
  }

  private async start(spec: PtcRunSpec): Promise<void> {
    if (this.initSent) {
      await this.inited
      return
    }
    this.initSent = true
    await this.ready
    if (this.jobGuard !== undefined) await this.jobGuard.assigned
    if (this.closed) return
    this.send({
      type: 'init',
      bindings: serializeBindings(spec.bindings),
      maxPendingCalls: this.runtime.options.maxPendingCalls,
      bindingTimeoutMs: spec.bindingTimeoutMs ?? 0,
    })
    await this.inited
  }

  private onMessage(value: unknown): void {
    if (this.closed) return
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      this.protocolFailure('子进程发送了非对象控制帧')
      return
    }
    const message = value as ReplMessage
    if (typeof message.type !== 'string') {
      this.protocolFailure('子进程发送了无类型控制帧')
      return
    }
    try {
      const serialized = JSON.stringify(message)
      const limit =
        message.type === 'done'
          ? Math.max(this.runtime.options.maxMessageBytes, this.runtime.options.maxOutputBytes)
          : this.runtime.options.maxMessageBytes
      if (Buffer.byteLength(serialized, 'utf8') > limit) {
        this.protocolFailure(`控制帧超过 maxMessageBytes=${limit}`)
        return
      }
    } catch {
      this.protocolFailure('控制帧无法序列化')
      return
    }
    const current = this.current
    switch (message.type) {
      case 'ready':
        this.resolveReady?.()
        this.resolveReady = null
        this.rejectReady = null
        return
      case 'inited':
        this.resolveInited?.()
        this.resolveInited = null
        this.rejectInited = null
        return
      case 'bindings-installed':
        return
      case 'log':
        if (current === null) return
        if (typeof message.text !== 'string') {
          this.finishFailure(current, 'protocol', '日志帧缺少 text', true)
          return
        }
        this.appendLog(current, message.text)
        return
      case 'call':
        if (current === null) return
        void this.handleBinding(current, message)
        return
      case 'done':
        if (current === null) return
        this.finishDone(current, message)
        return
      default:
        this.protocolFailure(`未知控制帧: ${message.type}`)
    }
  }

  private appendLog(context: RunContext, text: string): void {
    context.logs.push(text)
    context.logsBytes += Buffer.byteLength(text, 'utf8')
    if (context.logsBytes > this.runtime.options.maxOutputBytes) {
      this.finishFailure(
        context,
        'output-limit',
        `输出超过 maxOutputBytes=${this.runtime.options.maxOutputBytes}`,
        true,
      )
    }
  }

  private async handleBinding(context: RunContext, message: ReplMessage): Promise<void> {
    if (
      typeof message.id !== 'string' ||
      typeof message.ns !== 'string' ||
      typeof message.fn !== 'string'
    ) {
      this.finishFailure(context, 'protocol', '绑定调用帧字段不完整', true)
      return
    }
    context.pendingCalls += 1
    if (context.pendingCalls > this.runtime.options.maxPendingCalls) {
      this.finishFailure(
        context,
        'protocol',
        `并发绑定调用超过 maxPendingCalls=${this.runtime.options.maxPendingCalls}`,
        true,
      )
      return
    }
    const binding = this.bindings.get(`${message.ns}\u0000${message.fn}`)
    if (binding === undefined) {
      this.send({
        type: 'result',
        id: message.id,
        ok: false,
        message: `未知绑定: ${message.ns}.${message.fn}`,
      })
      context.pendingCalls -= 1
      return
    }
    try {
      const result = await binding.fn(message.args)
      if (!isPtcJsonValue(result)) {
        throw new Error('binding return value is not lossless JSON')
      }
      this.send({ type: 'result', id: message.id, ok: true, value: result })
    } catch (error) {
      this.send({
        type: 'result',
        id: message.id,
        ok: false,
        message: errorMessage(error),
      })
    } finally {
      context.pendingCalls -= 1
    }
  }

  private finishDone(context: RunContext, message: ReplMessage): void {
    const logs = Array.isArray(message.logs)
      ? message.logs.filter((line): line is string => typeof line === 'string')
      : context.logs
    const logsBytes = logs.reduce((total, line) => total + Buffer.byteLength(line, 'utf8'), 0)
    const valueBytes =
      message.ok === true && message.hasValue === true
        ? Buffer.byteLength(JSON.stringify(message.value), 'utf8')
        : 0
    if (logsBytes + valueBytes > this.runtime.options.maxOutputBytes) {
      this.finishFailure(
        context,
        'output-limit',
        `输出超过 maxOutputBytes=${this.runtime.options.maxOutputBytes}`,
        true,
      )
      return
    }
    if (message.ok === true) {
      const hasValue = message.hasValue === true
      if (hasValue && !isPtcJsonValue(message.value)) {
        this.finishFailure(context, 'invalid-output', '完成值不是无损 JSON', false)
        return
      }
      const result: PtcRunResult = { logs }
      if (hasValue) result.value = message.value as PtcJsonValue
      this.finishCurrent(result)
      return
    }
    const kind = typeof message.failure === 'string' ? message.failure : 'exception'
    if (!FAILURE_KINDS.has(kind as PtcFailureKind)) {
      this.finishFailure(context, 'protocol', `未知失败类型: ${kind}`, true)
      return
    }
    const failure = kind as PtcFailureKind
    const detail = typeof message.message === 'string' ? message.message : '程序执行失败'
    if (Buffer.byteLength(detail, 'utf8') > this.runtime.options.maxMessageBytes) {
      this.finishFailure(context, 'output-limit', '失败诊断超过 maxMessageBytes', true)
      return
    }
    const programLine =
      typeof message.programLine === 'number' && Number.isInteger(message.programLine) &&
      message.programLine >= 1
        ? message.programLine
        : undefined
    const error: PtcRunResult['error'] = { kind: failure, message: detail }
    if (programLine !== undefined) error.programLine = programLine
    this.finishCurrent({ logs, error })
    // 超时、abort、协议和输出上限会留下未完成的异步工作;终止进程比复用更安全。
    if (
      failure === 'timeout' ||
      failure === 'abort' ||
      failure === 'protocol' ||
      failure === 'output-limit' ||
      failure === 'worker-exit'
    ) {
      this.closed = true
      void this.terminate()
    }
  }

  private finishFailure(
    context: RunContext,
    kind: PtcFailureKind,
    message: string,
    terminate: boolean,
  ): void {
    if (context.settled) return
    this.finishCurrent({ logs: context.logs, error: { kind, message } })
    if (terminate) {
      this.closed = true
      void this.terminate()
    }
  }

  private finishCurrent(result: PtcRunResult): void {
    const context = this.current
    if (context === null || context.settled) return
    context.settled = true
    if (context.timer !== null) clearTimeout(context.timer)
    context.timer = null
    context.removeAbort?.()
    this.current = null
    context.resolve(result)
  }

  private protocolFailure(message: string): void {
    if (this.current !== null) {
      this.finishFailure(this.current, 'protocol', message, true)
      return
    }
    this.failReady(new Error(message))
    this.failInited(new Error(message))
    void this.terminate()
  }

  private failReady(error: Error): void {
    this.rejectReady?.(error)
    this.resolveReady = null
    this.rejectReady = null
  }

  private failInited(error: Error): void {
    this.rejectInited?.(error)
    this.resolveInited = null
    this.rejectInited = null
  }

  private send(message: object): void {
    if (!this.worker.isConnected()) return
    this.worker.send(message)
  }

  async terminate(): Promise<void> {
    await this.jobGuard?.terminate()
    await killProcessTree(this.child)
    await waitForExit(this.child, 1_000)
    this.closed = true
  }

  async close(): Promise<void> {
    if (!this.closed) {
      this.send({ type: 'close' })
      await Promise.race([waitForExit(this.child, 200), delay(200)])
      await this.terminate()
    }
  }
}

const FAILURE_KINDS: ReadonlySet<PtcFailureKind> = new Set([
  'exception',
  'timeout',
  'abort',
  'worker-exit',
  'invalid-output',
  'output-limit',
  'protocol',
  'sandbox-unavailable',
])

function resolveSandboxPolicy(value: PtcSandboxPolicy | undefined): PtcSandboxPolicy | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new PtcInvalidRequestError('sandboxPolicy 必须是对象')
  }
  const allowedReadPaths = resolveSandboxPaths(value.allowedReadPaths, 'allowedReadPaths')
  const allowedWritePaths = resolveSandboxPaths(value.allowedWritePaths, 'allowedWritePaths')
  if (
    value.allowChildProcess !== undefined &&
    typeof value.allowChildProcess !== 'boolean'
  ) {
    throw new PtcInvalidRequestError('sandboxPolicy.allowChildProcess 必须是布尔值')
  }
  if (
    value.allowWorkerThreads !== undefined &&
    typeof value.allowWorkerThreads !== 'boolean'
  ) {
    throw new PtcInvalidRequestError('sandboxPolicy.allowWorkerThreads 必须是布尔值')
  }
  return {
    allowedReadPaths,
    allowedWritePaths,
    allowChildProcess: value.allowChildProcess === true,
    allowWorkerThreads: value.allowWorkerThreads === true,
  }
}

function serializeBindings(bindings: PtcBindingNamespace[]): object[] {
  return bindings.map((namespace) => ({
    global: namespace.global,
    functions: Object.keys(namespace.functions),
    ...(namespace.errorClass === undefined ? {} : { errorClass: namespace.errorClass }),
  }))
}

function buildBindingMap(bindings: PtcBindingNamespace[]): Map<string, BindingCall> {
  const map = new Map<string, BindingCall>()
  for (const namespace of bindings) {
    for (const [name, fn] of Object.entries(namespace.functions)) {
      map.set(`${namespace.global}\u0000${name}`, { fn })
    }
  }
  return map
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.length > 0) return error.message
  return String(error)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
