// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve as resolvePath, isAbsolute } from 'node:path'
import { Buffer } from 'node:buffer'

import { PtcInvalidRequestError } from './errors.js'
import { PTC_JOB_GUARD_SCRIPT, startWindowsJobGuard, type WindowsJobGuard } from './job-guard.js'
import { killProcessTree } from './process-tree.js'
import { typeCheckProgram } from './typecheck.js'
import { WindowsAppContainerSandbox } from './appcontainer.js'
import { spawnWorker } from './worker-transport.js'
import { PTC_WORKER_SOURCE } from './worker-source.js'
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

export const PTC_DEFAULT_TIMEOUT_MS = 120_000
export const PTC_MAX_TIMEOUT_MS = 600_000
export const PTC_DEFAULT_BINDING_TIMEOUT_MS = 30_000
export const PTC_MAX_BINDING_TIMEOUT_MS = 600_000
export const PTC_MAX_OUTPUT_BYTES = 16 * 1024 * 1024
export const PTC_MAX_MESSAGE_BYTES = 1 * 1024 * 1024
export const PTC_MAX_PENDING_CALLS = 128
export const PTC_HEAP_LIMIT_MB = 256

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/
const DUNDER = /^__[A-Za-z0-9_]+__$/
const RESERVED_BINDING_GLOBALS = new Set([
  'console',
  'global',
  'globalThis',
  'process',
  'require',
  'module',
  'exports',
  '__dsh_main__',
])
const RESERVED_ERROR_MEMBERS = new Set([
  'name',
  'message',
  'stack',
  'cause',
  'constructor',
  'toString',
  '__proto__',
])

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

function defaultOsSandboxRoot(): string {
  return process.env.IHUI_PTC_SANDBOX_ROOT ??
    join(process.env.ProgramData ?? 'C:\\ProgramData', 'IHUI-AI', 'PTC')
}

export interface NodePtcRuntimeOptions {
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

interface CallBinding {
  fn: (args: unknown) => Promise<PtcJsonValue>
}

interface RunMessage {
  type?: unknown
  [key: string]: unknown
}

/**
 * 净室实现的 PTC runtime:每次执行一个全新 Node 子进程,只通过 IPC 控制帧
 * 通信。没有文件/网络沙箱,没有保留变量,也不提供 SDK 生成;这三件事由上层
 * PTC executor 负责。
 */
export class NodePtcRuntime implements PtcRuntime {
  readonly language = 'typescript' as const
  readonly isolation = {
    kind: 'child-process' as const,
    retainedState: false as const,
  }
  readonly retainsState = false as const
  readonly sandboxMode: 'permission' | 'none'
  readonly timeout: { defaultMs: number; maxMs: number }
  readonly executionInstructions =
    'run_code runs the body of an async TypeScript function. Erasable type syntax (annotations, interface/type aliases, as/satisfies) is stripped; runtime-emitting syntax such as enum or namespace is rejected. Plain JavaScript is also accepted. Use `await tools.<name>(args)` for host bindings; every binding argument and result must be lossless JSON. Use `return` for one JSON completion value and `console.log` for captured text. A binding call that exceeds the per-call timeout terminates the whole run; no hung host call is left in the background. The child runs under Node permission-model confinement: no direct filesystem writes, child processes or worker threads unless the caller grants them; use bindings for files. Failure diagnostics include `(程序第 N 行)` when an exception or binding rejection maps to the program body. The child process starts with a fresh environment; no variables survive between runs.'

  private readonly maxOutputBytes: number
  private readonly maxMessageBytes: number
  private readonly maxPendingCalls: number
  private readonly maxBindingTimeoutMs: number
  private readonly defaultBindingTimeoutMs: number
  private readonly heapLimitMb: number
  private readonly permissionModel: boolean
  private readonly jobObject: boolean
  private readonly jobGuardPath: string
  private readonly executablePath: string
  private readonly osSandbox: WindowsAppContainerSandbox | undefined
  private readonly workerDir: string
  private readonly workerPath: string
  private readonly activeChildren = new Set<ChildProcess>()
  private readonly activeJobs = new Set<WindowsJobGuard>()
  private disposed = false

  constructor(options: NodePtcRuntimeOptions = {}) {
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
    this.maxBindingTimeoutMs = positiveIntegerOption(
      options.maxBindingTimeoutMs,
      PTC_MAX_BINDING_TIMEOUT_MS,
      'maxBindingTimeoutMs',
    )
    this.defaultBindingTimeoutMs = zeroOrPositiveIntegerOption(
      options.defaultBindingTimeoutMs,
      PTC_DEFAULT_BINDING_TIMEOUT_MS,
      'defaultBindingTimeoutMs',
    )
    if (this.defaultBindingTimeoutMs > this.maxBindingTimeoutMs) {
      throw new PtcInvalidRequestError('defaultBindingTimeoutMs 不能大于 maxBindingTimeoutMs')
    }
    this.heapLimitMb = positiveIntegerOption(
      options.heapLimitMb,
      PTC_HEAP_LIMIT_MB,
      'heapLimitMb',
    )
    this.permissionModel = options.permissionModel !== false
    if (
      this.permissionModel &&
      !process.allowedNodeEnvironmentFlags.has('--permission')
    ) {
      throw new PtcInvalidRequestError(
        '当前 Node 不支持 --permission;请升级到 Node >=22.13 或显式 permissionModel:false',
      )
    }
    this.sandboxMode = this.permissionModel ? 'permission' : 'none'
    this.jobObject = options.jobObject !== false
    this.executablePath = options.executablePath ?? process.execPath
    const sandboxRoot = options.osSandboxRoot ?? defaultOsSandboxRoot()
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
      : mkdtempSync(join(tmpdir(), 'ihui-ptc-'))
    this.workerPath = join(this.workerDir, 'worker.cjs')
    this.jobGuardPath = join(this.workerDir, 'job-guard.ps1')
    writeFileSync(this.workerPath, PTC_WORKER_SOURCE, { encoding: 'utf8', mode: 0o600 })
    if (this.jobObject && process.platform === 'win32') {
      writeFileSync(this.jobGuardPath, PTC_JOB_GUARD_SCRIPT, { encoding: 'utf8', mode: 0o600 })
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
    if (request.programFormat !== undefined && request.programFormat !== 'function-body') {
      throw new PtcInvalidRequestError('NodePtcRuntime 只支持 programFormat=function-body')
    }
    const messageBytes = Buffer.byteLength(request.program, 'utf8')
    if (messageBytes > this.maxMessageBytes) {
      throw new PtcInvalidRequestError(
        `program 超过 maxMessageBytes=${this.maxMessageBytes}`,
      )
    }
    if (request.sandboxPolicy !== undefined && !this.permissionModel) {
      throw new PtcInvalidRequestError(
        'permissionModel 已关闭,不能接受 sandboxPolicy',
      )
    }
    validateBindings(request.bindings)
    const cwd = resolvePath(request.cwd ?? process.cwd())
    if (!existsSync(cwd) || !statSync(cwd).isDirectory()) {
      throw new PtcInvalidRequestError(`cwd 不是已存在目录: ${cwd}`)
    }
    return {
      ...request,
      programFormat: request.programFormat ?? 'function-body',
      cwd,
      sandboxPolicy: this.resolveSandboxPolicy(request.sandboxPolicy),
      timeoutMs: this.resolveTimeout(request.timeoutMs),
      bindingTimeoutMs: this.resolveBindingTimeout(request.bindingTimeoutMs),
      typeCheck: request.typeCheck === true,
    }
  }

  async run(spec: PtcRunSpec): Promise<PtcRunResult> {
    if (this.disposed) throw new PtcInvalidRequestError('runtime 已 dispose')
    validateRunSpec(spec, this.timeout.maxMs)
    if (spec.typeCheck) {
      // 类型检查是宿主侧预检,不启动 worker;诊断只取第一条落在程序体的错误。
      // 它不把 enum/namespace 编译成运行时代码,worker 的 strip-only 仍会拒绝。
      const typeError = typeCheckProgram(spec.program, spec.bindings)
      if (typeError !== undefined) {
        return {
          logs: [],
          error: {
            kind: 'exception',
            message:
              typeError.programLine === undefined
                ? `类型检查失败: ${typeError.message}`
                : `类型检查失败 (程序第 ${typeError.programLine} 行): ${typeError.message}`,
            ...(typeError.programLine === undefined
              ? {}
              : { programLine: typeError.programLine }),
          },
        }
      }
    }
    if (spec.signal?.aborted === true) {
      return { logs: [], error: { kind: 'abort', message: 'execution aborted before start' } }
    }

    const bindings = buildBindingMap(spec.bindings)
    const logs: string[] = []
    let logsBytes = 0
    let stderrTail = ''
    let pendingCalls = 0
    let settled = false
    let timer: NodeJS.Timeout | null = null

    this.osSandbox?.prepare(spec.cwd, spec.sandboxPolicy)
    return await new Promise<PtcRunResult>((resolveRun) => {
      const env = childEnvironment()
      if (this.osSandbox !== undefined) {
        env.TEMP = this.workerDir
        env.TMP = this.workerDir
      }
      const worker = spawnWorker({
        workerPath: this.workerPath,
        cwd: spec.cwd,
        env,
        executablePath: this.executablePath,
        execArgv: [
          `--max-old-space-size=${this.heapLimitMb}`,
          '--disable-warning=ExperimentalWarning',
          // AppContainer 下 Module 加载主脚本会 realpathSync 逐级到盘符根,内核按 ACL
          // 直接 EPERM lstat 'C:\'(2026-12-06 实测);保留符号链接形态即跳过该 realpath。
          ...(this.osSandbox === undefined ? [] : ['--preserve-symlinks-main']),
          ...(this.permissionModel
            ? permissionModelArgs(this.workerPath, spec.sandboxPolicy)
            : []),
        ],
        detached: process.platform !== 'win32' && this.osSandbox === undefined,
        ...(this.osSandbox === undefined
          ? {}
          : {
              sandbox: {
                helperPath: this.osSandbox.helperPath,
                profileName: this.osSandbox.profileName,
              },
            }),
      })
      const child = worker.child
      this.activeChildren.add(child)
      const jobGuard =
        this.jobObject && process.platform === 'win32'
          ? startWindowsJobGuard(child, this.jobGuardPath)
          : undefined
      if (jobGuard !== undefined) this.activeJobs.add(jobGuard)

      const init = {
        type: 'init',
        program: spec.program,
        bindings: spec.bindings.map((namespace) => ({
          global: namespace.global,
          functions: Object.keys(namespace.functions),
          ...(namespace.errorClass === undefined
            ? {}
            : { errorClass: namespace.errorClass }),
        })),
        maxPendingCalls: this.maxPendingCalls,
        bindingTimeoutMs: spec.bindingTimeoutMs ?? 0,
      }

      const safeSend = (message: object): void => {
        if (!worker.isConnected()) return
        worker.send(message)
      }

      const finish = (result: PtcRunResult, mode: 'ack' | 'kill' | 'none'): void => {
        if (settled) return
        settled = true
        if (timer) clearTimeout(timer)
        spec.signal?.removeEventListener('abort', onAbort)
        // 成功/超时/abort 走 Job 或 taskkill;worker 已自行退出时也必须关掉
        // Job 看守,否则它 spawn 的 detached 后代会在 worker 退出后继续活着。
        const termination =
          mode === 'none'
            ? jobGuard === undefined
              ? Promise.resolve()
              : jobGuard.terminate().then(() => delay(100))
            : killProcessTree(child, jobGuard)
        // 先等终止命令走完,再等退出事件;否则 waitForExit 的 1s 兜底可能
        // 早于 taskkill 超时,结果返回时 worker 还握着 cwd。
        void termination
          .then(() => waitForExit(child, 1_000))
          .then(() => {
            if (jobGuard !== undefined) this.activeJobs.delete(jobGuard)
            resolveRun(result)
          })
      }

      const appendLog = (text: string): void => {
        if (settled) return
        const bytes = Buffer.byteLength(text, 'utf8') + 1
        if (bytes > this.maxMessageBytes) {
          finish(
            {
              logs,
              error: {
                kind: 'output-limit',
                message: `单条日志超过 maxMessageBytes=${this.maxMessageBytes}`,
              },
            },
            'kill',
          )
          return
        }
        if (logsBytes + bytes > this.maxOutputBytes) {
          const remaining = Math.max(0, this.maxOutputBytes - logsBytes - 1)
          if (remaining > 0) logs.push(text.slice(0, remaining))
          finish(
            {
              logs,
              error: {
                kind: 'output-limit',
                message: `输出超过 maxOutputBytes=${this.maxOutputBytes}`,
              },
            },
            'kill',
          )
          return
        }
        logsBytes += bytes
        logs.push(text)
      }

      const fail = (
        kind: PtcFailureKind,
        message: string,
        mode: 'ack' | 'kill' | 'none' = 'kill',
        programLine?: number,
      ): void => {
        const error: PtcRunResult['error'] = { kind, message }
        if (programLine !== undefined) error.programLine = programLine
        finish({ logs, error }, mode)
      }

      const onAbort = (): void => {
        fail('abort', 'execution aborted')
      }
      spec.signal?.addEventListener('abort', onAbort, { once: true })

      const onMessage = (message: unknown): void => {
        if (settled) return
        if (!isRecord(message) || typeof message.type !== 'string') {
          fail('protocol', '子进程发送了无类型控制帧')
          return
        }
        let serialized = ''
        try {
          serialized = JSON.stringify(message)
        } catch {
          fail('protocol', '控制帧无法序列化')
          return
        }
        if (Buffer.byteLength(serialized, 'utf8') > this.maxMessageBytes) {
          fail('protocol', `控制帧超过 maxMessageBytes=${this.maxMessageBytes}`)
          return
        }
        const frame = message as RunMessage
        if (frame.type === 'ready') {
          // Job 分配必须早于 init:程序一旦拿到绑定就可能 spawn,晚分配的
          // 子进程不会继承 Job。分配失败/超时则回退 taskkill,不能卡住执行。
          void (async () => {
            if (jobGuard !== undefined) await jobGuard.assigned
            if (!settled) safeSend(init)
          })()
          return
        }
        if (frame.type === 'log') {
          if (typeof frame.text !== 'string') {
            fail('protocol', '日志帧缺少 text')
            return
          }
          appendLog(frame.text)
          return
        }
        if (frame.type === 'call') {
          onBindingCall(frame)
          return
        }
        if (frame.type === 'done') {
          onDone(frame)
          return
        }
        fail('protocol', `未知控制帧: ${String(frame.type)}`)
      }

      const onBindingCall = (frame: RunMessage): void => {
        if (
          typeof frame.id !== 'string' ||
          typeof frame.ns !== 'string' ||
          typeof frame.fn !== 'string'
        ) {
          fail('protocol', '绑定调用帧字段不完整')
          return
        }
        pendingCalls += 1
        if (pendingCalls > this.maxPendingCalls) {
          fail('protocol', `并发绑定调用超过 maxPendingCalls=${this.maxPendingCalls}`)
          return
        }
        const binding = bindings.get(`${frame.ns}\u0000${frame.fn}`)
        if (!binding) {
          safeSend({
            type: 'result',
            id: frame.id,
            ok: false,
            message: `未知绑定: ${frame.ns}.${frame.fn}`,
          })
          pendingCalls -= 1
          return
        }
        if (!isPtcJsonValue(frame.args)) {
          safeSend({
            type: 'result',
            id: frame.id,
            ok: false,
            message: '绑定参数不是无损 JSON',
          })
          pendingCalls -= 1
          return
        }
        void Promise.resolve()
          .then(() => binding.fn(frame.args))
          .then(
            (value) => {
              if (!isPtcJsonValue(value)) {
                safeSend({
                  type: 'result',
                  id: frame.id,
                  ok: false,
                  message: '绑定返回值不是无损 JSON',
                })
                return
              }
              safeSend({ type: 'result', id: frame.id, ok: true, value })
            },
            (error: unknown) => {
              safeSend({
                type: 'result',
                id: frame.id,
                ok: false,
                message: error instanceof Error ? error.message : String(error),
              })
            },
          )
          .finally(() => {
            pendingCalls -= 1
          })
      }

      const onDone = (frame: RunMessage): void => {
        if (frame.ok === true) {
          const hasValue = frame.hasValue === true
          if (hasValue && !isPtcJsonValue(frame.value)) {
            fail('invalid-output', '完成值不是无损 JSON')
            return
          }
          if (hasValue) {
            const valueBytes = Buffer.byteLength(JSON.stringify(frame.value), 'utf8')
            if (logsBytes + valueBytes > this.maxOutputBytes) {
              fail('output-limit', `输出超过 maxOutputBytes=${this.maxOutputBytes}`)
              return
            }
          }
          const result: PtcRunResult = { logs }
          if (hasValue) result.value = frame.value as PtcJsonValue
          finish(result, 'ack')
          return
        }
        const kind =
          typeof frame.failure === 'string' && FAILURE_KINDS.has(frame.failure as PtcFailureKind)
            ? (frame.failure as PtcFailureKind)
            : 'exception'
        const message = typeof frame.message === 'string' ? frame.message : '程序执行失败'
        if (Buffer.byteLength(message, 'utf8') > this.maxMessageBytes) {
          fail('output-limit', '失败诊断超过 maxMessageBytes')
          return
        }
        const programLine =
          typeof frame.programLine === 'number' &&
          Number.isInteger(frame.programLine) &&
          frame.programLine >= 1
            ? frame.programLine
            : undefined
        fail(
          kind,
          message,
          'ack',
          kind === 'invalid-output' ? undefined : programLine,
        )
      }

      worker.onMessage(onMessage)
      worker.onLog((text) => {
        appendLog(text)
      })
      worker.onStderr((text) => {
        stderrTail = (stderrTail + text).slice(-4_096)
      })

      child.once('error', (error: Error) => {
        fail('worker-exit', `子进程启动/通信失败: ${error.message}`)
      })

      child.once('exit', (code: number | null, signal: NodeJS.Signals | null) => {
        this.activeChildren.delete(child)
        if (settled) return
        const status = code === null ? `signal ${String(signal)}` : `code ${code}`
        const tail = stderrTail === '' ? '' : `; stderr=${stderrTail}`
        fail('worker-exit', `子进程在结果前退出(${status})${tail}`, 'none')
      })

      if (spec.signal?.aborted === true) {
        onAbort()
        return
      }
      if (spec.timeoutMs !== null) {
        timer = setTimeout(() => {
          fail('timeout', `execution timed out after ${spec.timeoutMs}ms`)
        }, spec.timeoutMs)
      }
    })
  }

  async release(owner: object): Promise<void> {
    if (typeof owner !== 'object' || owner === null) {
      throw new TypeError('release(owner) 需要非空对象')
    }
    // 一次性 runtime 没有按 owner 保留的进程或变量。
  }

  /** 停掉所有在飞子进程并删除临时 worker;重复调用安全。 */
  async dispose(): Promise<void> {
    if (this.disposed) return
    this.disposed = true
    const jobs = [...this.activeJobs]
    await Promise.all(jobs.map((job) => job.terminate()))
    this.activeJobs.clear()
    const children = [...this.activeChildren]
    await Promise.all(
      children.map(async (child) => {
        await killProcessTree(child)
        await waitForExit(child, 1_000)
      }),
    )
    this.activeChildren.clear()
    this.osSandbox?.dispose()
    rmSync(this.workerDir, { recursive: true, force: true })
  }

  private resolveSandboxPolicy(value: PtcSandboxPolicy | undefined): PtcSandboxPolicy | undefined {
    if (value === undefined) return undefined
    if (!isRecord(value)) {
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
}

export function isPtcJsonValue(value: unknown, depth = 0): value is PtcJsonValue {
  if (depth > 64) return false
  if (value === null) return true
  const kind = typeof value
  if (kind === 'boolean' || kind === 'string') return true
  if (kind === 'number') return Number.isFinite(value)
  if (Array.isArray(value)) {
    return value.every((item) => isPtcJsonValue(item, depth + 1))
  }
  if (kind !== 'object') return false
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return false
  return Object.keys(value as Record<string, unknown>).every((key) =>
    isPtcJsonValue((value as Record<string, unknown>)[key], depth + 1),
  )
}

export function validateRunSpec(spec: PtcRunSpec, maxTimeoutMs: number): void {
  if (!spec || typeof spec.program !== 'string' || spec.program.trim() === '') {
    throw new PtcInvalidRequestError('spec.program 必须是非空字符串')
  }
  if (typeof spec.cwd !== 'string' || !existsSync(spec.cwd) || !statSync(spec.cwd).isDirectory()) {
    throw new PtcInvalidRequestError(`spec.cwd 不是已存在目录: ${String(spec.cwd)}`)
  }
  if (
    spec.timeoutMs !== null &&
    (typeof spec.timeoutMs !== 'number' ||
      !Number.isFinite(spec.timeoutMs) ||
      spec.timeoutMs <= 0 ||
      spec.timeoutMs > maxTimeoutMs)
  ) {
    throw new PtcInvalidRequestError('spec.timeoutMs 必须是正数、null 或不超上限')
  }
  if (
    spec.bindingTimeoutMs !== null &&
    (typeof spec.bindingTimeoutMs !== 'number' ||
      !Number.isFinite(spec.bindingTimeoutMs) ||
      spec.bindingTimeoutMs <= 0 ||
      spec.bindingTimeoutMs > PTC_MAX_BINDING_TIMEOUT_MS)
  ) {
    throw new PtcInvalidRequestError('spec.bindingTimeoutMs 必须是正数、null 或不超上限')
  }
  validateBindings(spec.bindings)
}

export function validateBindings(bindings: PtcBindingNamespace[]): void {
  if (!Array.isArray(bindings)) {
    throw new PtcInvalidRequestError('bindings 必须是数组')
  }
  const globals = new Set<string>()
  for (const namespace of bindings) {
    if (!namespace || typeof namespace !== 'object') {
      throw new PtcInvalidRequestError('binding namespace 必须是对象')
    }
    if (typeof namespace.global !== 'string' || !IDENTIFIER.test(namespace.global)) {
      throw new PtcInvalidRequestError(`binding global 不是可移植标识符: ${String(namespace.global)}`)
    }
    if (RESERVED_BINDING_GLOBALS.has(namespace.global)) {
      throw new PtcInvalidRequestError(`binding global 是保留名: ${namespace.global}`)
    }
    if (globals.has(namespace.global)) {
      throw new PtcInvalidRequestError(`binding global 重复: ${namespace.global}`)
    }
    globals.add(namespace.global)
    if (
      !namespace.functions ||
      typeof namespace.functions !== 'object' ||
      Array.isArray(namespace.functions)
    ) {
      throw new PtcInvalidRequestError(`binding ${namespace.global} 缺少 functions`)
    }
    for (const [name, fn] of Object.entries(namespace.functions)) {
      if (name.length === 0) {
        throw new PtcInvalidRequestError(`binding ${namespace.global} 含空成员名`)
      }
      if (typeof fn !== 'function') {
        throw new PtcInvalidRequestError(`binding ${namespace.global}.${name} 不是函数`)
      }
    }
    if (namespace.errorClass !== undefined) {
      const { name, memberNameProperty } = namespace.errorClass
      if (typeof name !== 'string' || !IDENTIFIER.test(name)) {
        throw new PtcInvalidRequestError(`errorClass.name 不是可移植标识符: ${String(name)}`)
      }
      if (RESERVED_BINDING_GLOBALS.has(name)) {
        throw new PtcInvalidRequestError(`errorClass.name 是保留名: ${name}`)
      }
      if (globals.has(name)) {
        throw new PtcInvalidRequestError(`errorClass.name 与已有全局重名: ${name}`)
      }
      globals.add(name)
      if (
        typeof memberNameProperty !== 'string' ||
        memberNameProperty.length === 0 ||
        RESERVED_ERROR_MEMBERS.has(memberNameProperty) ||
        DUNDER.test(memberNameProperty)
      ) {
        throw new PtcInvalidRequestError(
          `errorClass.memberNameProperty 不可用: ${String(memberNameProperty)}`,
        )
      }
    }
  }
}

function buildBindingMap(bindings: PtcBindingNamespace[]): Map<string, CallBinding> {
  const map = new Map<string, CallBinding>()
  for (const namespace of bindings) {
    for (const [name, fn] of Object.entries(namespace.functions)) {
      map.set(`${namespace.global}\u0000${name}`, { fn })
    }
  }
  return map
}

export function resolveSandboxPaths(
  value: unknown,
  name: string,
): string[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) {
    throw new PtcInvalidRequestError(`sandboxPolicy.${name} 必须是数组`)
  }
  if (value.length > 64) {
    throw new PtcInvalidRequestError(`sandboxPolicy.${name} 最多 64 条`)
  }
  const result: string[] = []
  const seen = new Set<string>()
  for (const raw of value) {
    if (
      typeof raw !== 'string' ||
      raw.trim() === '' ||
      raw.includes('*') ||
      !isAbsolute(raw)
    ) {
      throw new PtcInvalidRequestError(
        `sandboxPolicy.${name} 只接受绝对路径且不允许通配符`,
      )
    }
    const path = resolvePath(raw)
    if (seen.has(path)) continue
    seen.add(path)
    result.push(path)
  }
  return result
}

export function permissionModelArgs(
  workerPath: string,
  policy: PtcSandboxPolicy | undefined,
): string[] {
  const args = ['--permission', `--allow-fs-read=${workerPath}`]
  for (const path of policy?.allowedReadPaths ?? []) {
    if (path !== workerPath) args.push(`--allow-fs-read=${path}`)
  }
  for (const path of policy?.allowedWritePaths ?? []) {
    args.push(`--allow-fs-write=${path}`)
  }
  if (policy?.allowChildProcess === true) args.push('--allow-child-process')
  if (policy?.allowWorkerThreads === true) args.push('--allow-worker')
  return args
}

export function childEnvironment(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {}
  for (const key of [
    'PATH',
    'Path',
    'SystemRoot',
    'SYSTEMROOT',
    'SystemDrive',
    'windir',
    'USERPROFILE',
    'HOMEDRIVE',
    'HOMEPATH',
    'APPDATA',
    'LOCALAPPDATA',
    'ProgramData',
    'PUBLIC',
    'ALLUSERSPROFILE',
    'USERNAME',
    'COMPUTERNAME',
    'NUMBER_OF_PROCESSORS',
    'PROCESSOR_ARCHITECTURE',
    'OS',
    'TEMP',
    'TMP',
    'TMPDIR',
  ]) {
    const value = process.env[key]
    if (value !== undefined) env[key] = value
  }
  return env
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function positiveIntegerOption(
  value: number | undefined,
  fallback: number,
  name: string,
): number {
  if (value === undefined) return fallback
  if (!Number.isInteger(value) || value <= 0) {
    throw new PtcInvalidRequestError(`${name} 必须是正整数`)
  }
  return value
}

export function zeroOrPositiveIntegerOption(
  value: number | undefined,
  fallback: number,
  name: string,
): number {
  if (value === undefined) return fallback
  if (!Number.isInteger(value) || value < 0) {
    throw new PtcInvalidRequestError(`${name} 必须是非负整数`)
  }
  return value
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function waitForExit(child: ChildProcess, timeoutMs: number): Promise<void> {
  return new Promise((resolveExit) => {
    // exit 事件只表示进程结束,'close' 才表示 stdio 句柄也已关闭;Windows 上
    // 提前在 exit 返回会让 cwd 仍被 worker 握着,调用方随后 rmdir 会 EBUSY。
    const alreadyClosed =
      child.exitCode !== null &&
      child.stdout?.closed === true &&
      child.stderr?.closed === true
    if (alreadyClosed) {
      resolveExit()
      return
    }
    let settled = false
    const done = (): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolveExit()
    }
    const timer = setTimeout(() => {
      void killProcessTree(child)
      done()
    }, timeoutMs)
    child.once('close', done)
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
