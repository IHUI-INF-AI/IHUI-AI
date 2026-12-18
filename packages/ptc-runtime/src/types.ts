// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PTC runtime 的公开契约。
 *
 * 这是按“程序化工具调用”的公开设计净室重写的子集:一次执行一个 async 函数体,
 * 宿主函数以命名空间全局对象注入,程序结果只允许无损 JSON。它不冒充完整的
 * PTC executor:SDK 生成、嵌套调用配额、审批、保留式 REPL 都留给上层消费者。
 */

export type PtcJsonValue =
  | null
  | boolean
  | number
  | string
  | PtcJsonValue[]
  | { [key: string]: PtcJsonValue }

/** 宿主提供给程序的一个 async 可调用成员。参数与返回值必须是无损 JSON。 */
export type PtcBindingFunction = (args: unknown) => Promise<PtcJsonValue>

export interface PtcBindingErrorClass {
  /** 程序可见的错误构造器名,同时作为 `Error.name`。 */
  name: string
  /** 拒绝时写入成员名的自有属性。 */
  memberNameProperty: string
}

export interface PtcBindingNamespace {
  /** 程序看到的全局对象名;必须是语言可移植标识符。 */
  global: string
  /** 成员名是任意字符串,按自有属性安装,不碰原型链。 */
  functions: Record<string, PtcBindingFunction>
  /** 可选的程序可见类型化拒绝。 */
  errorClass?: PtcBindingErrorClass
}

export interface PtcSandboxPolicy {
  /** 允许程序自己读的绝对路径;worker 自身文件始终放行,不受此列表影响。 */
  allowedReadPaths?: readonly string[]
  /** 允许程序自己写的绝对路径;缺省无写权限。 */
  allowedWritePaths?: readonly string[]
  /** 是否允许程序创建子进程;缺省 false。 */
  allowChildProcess?: boolean
  /** 是否允许程序创建 worker_threads;缺省 false。 */
  allowWorkerThreads?: boolean
}

export type PtcProgramFormat = 'function-body' | 'repl' | 'script'

export interface PtcRunRequest {
  /**
   * 程序源码的求值形式。function-body 支持顶层 await/return;repl/script
   * 支持顶层声明、await 和最终表达式,不支持顶层 return。缺省由 provider 决定。
   */
  programFormat?: PtcProgramFormat
  /**
   * async 函数体源码;支持顶层 await/return。纯 JavaScript 和 TypeScript
   * 可擦除语法都接受:类型标注、interface/type alias、as/satisfies 会在
   * worker 内被 strip-only 模式擦除;enum/namespace 等需要生成运行时代码
   * 的语法会被拒绝,不做静默降级。
   */
  program: string
  /**
   * 保留式执行的 owner 身份。不传表示一次性执行;传同一个对象时,
   * repl/script provider 可在多次 run 之间保留顶层变量。对象身份不落盘。
   */
  stateOwner?: object
  /** 注入程序的命名空间。 */
  bindings: PtcBindingNamespace[]
  /** 子进程工作目录;缺省为宿主当前目录。 */
  cwd?: string
  /** 省略用默认预算;null 表示不设时间上限;数字会被校验并封顶。 */
  timeoutMs?: number | null
  /**
   * 单个绑定调用的墙钟上限;null/0 表示关闭,缺省 30000,最大 600000。
   * 超时会终止整次 run_code,而不是把挂死的宿主调用留在后台。
   */
  bindingTimeoutMs?: number | null
  /**
   * 是否在宿主侧做一次 TypeScript noEmit 类型检查;缺省 false 保持旧行为。
   * 只把第一个落在程序体里的诊断映射成 `exception`,不改变 worker 的
   * strip-only 语义,也不把 enum/namespace 编译成运行时代码。
   */
  typeCheck?: boolean
  /**
   * Node permission-model 沙箱;缺省启用,只给 worker 自身文件读权限,
   * 不授予写、子进程或 worker_threads。调用方可显式放宽读/写路径。
   * 这是 Node 运行时权限边界,不是 OS 内核沙箱。
   */
  sandboxPolicy?: PtcSandboxPolicy
  signal?: AbortSignal
}

export interface PtcRunSpec extends PtcRunRequest {
  /** 已解析的求值形式。 */
  programFormat: PtcProgramFormat
  /** 已解析的绝对工作目录。 */
  cwd: string
  /** 已校验并封顶的毫秒预算,或 null。 */
  timeoutMs: number | null
  /** 已校验并封顶的单绑定毫秒上限,或 null 表示关闭。 */
  bindingTimeoutMs: number | null
  /** 已解析的宿主侧 TypeScript 预检开关。 */
  typeCheck: boolean
}

export type PtcFailureKind =
  | 'exception'
  | 'timeout'
  | 'abort'
  | 'worker-exit'
  | 'invalid-output'
  | 'output-limit'
  | 'protocol'
  | 'sandbox-unavailable'

export interface PtcRunFailure {
  kind: PtcFailureKind
  /** 可直接回喂模型的人类可读诊断。 */
  message: string
  /** 程序内异常或绑定拒绝映射回原始程序体的 1-based 行号;其他失败缺席。 */
  programLine?: number
}

export interface PtcRunResult {
  /** 程序输出;控制台与流输出按产生顺序追加。 */
  logs: string[]
  /** 仅在程序正常结束且完成值通过无损 JSON 边界时存在。 */
  value?: PtcJsonValue
  /** 失败时存在;成功时缺席。 */
  error?: PtcRunFailure
}

export type PtcProgramLanguage = 'javascript' | 'typescript'

export interface PtcRuntime {
  readonly language: PtcProgramLanguage
  readonly isolation: {
    kind: 'child-process'
    /** provider 是否支持按 stateOwner 保留内存;实际是否保留由请求决定。 */
    retainedState: boolean
  }
  readonly timeout: {
    defaultMs: number
    maxMs: number
  }
  readonly executionInstructions: string
  readonly retainsState: boolean
  readonly sandboxMode?: 'permission' | 'none'
  resolve(request: PtcRunRequest): PtcRunSpec
  run(spec: PtcRunSpec): Promise<PtcRunResult>
  release(owner: object): Promise<void>
  /** provider 生命周期清理;缺省实现可省略。 */
  dispose?: () => Promise<void>
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
