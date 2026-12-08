<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# @ihui/ptc-runtime

按“程序化工具调用（PTC）”公开设计**净室重写**的执行底座：一段支持可擦除 TypeScript 的 async 函数体，或一个保留式 REPL/Script；注入命名空间化的宿主 async 函数，返回无损 JSON，或给出结构化失败。

这不是完整的 PTC executor。它不生成 SDK、不提供 `run_code` 工具面、不做嵌套调用配额/审批；这些属于上层消费者。它用 Node permission-model 约束子进程的文件/子进程/工作线程能力；在 Windows 上还可选叠加 AppContainer 内核沙箱，按内核 ACL 裁决文件访问并默认断网。POSIX 目前没有内核沙箱路径。

## 用法

```ts
import { NodePtcRuntime } from '@ihui/ptc-runtime'

const runtime = new NodePtcRuntime()
const spec = runtime.resolve({
  program: 'const r = await tools.echo({ n: 1 }); console.log(r); return r',
  bindings: [
    {
      global: 'tools',
      functions: {
        echo: async (args) => args as never,
      },
    },
  ],
})
const result = await runtime.run(spec)
await runtime.dispose()
```

Windows 上要加内核边界，可显式开启 AppContainer。默认关闭；开启后 worker 根目录必须可写 ACL，缺省是 `%ProgramData%\IHUI-AI\PTC`，也可用 `osSandboxRoot` 覆盖：

```ts
const runtime = new NodePtcRuntime({
  osSandbox: true,
  osSandboxRoot: 'C:\\ProgramData\\IHUI-AI\\PTC',
})
```

AppContainer 只授权 worker 自身、Node 可执行文件与 `sandboxPolicy` 里的绝对读写路径；`cwd` 不自动授权。策略外读/写由内核返回 `EPERM`，网络默认不可用。

成功时 `result.value` 是程序的完成值，`result.logs` 是捕获的控制台/流文本。失败是 `result.error` 字段，不会用 `run()` 的 reject 表示程序失败。

保留式 REPL 使用 `NodeReplRuntime` 和同一个 `stateOwner`；同一个 owner 的顶层变量、函数和对象身份跨 `run` 保留：

```ts
import { NodeReplRuntime } from '@ihui/ptc-runtime'

const runtime = new NodeReplRuntime()
const owner = {}
const first = await runtime.run(runtime.resolve({
  program: 'let counter = 1; counter',
  programFormat: 'repl',
  stateOwner: owner,
  bindings: [],
}))
const second = await runtime.run(runtime.resolve({
  program: 'counter += 2; counter',
  programFormat: 'repl',
  stateOwner: owner,
  bindings: [],
}))
await runtime.release(owner)
await runtime.dispose()
```

`programFormat` 可省略，`NodeReplRuntime` 默认 `repl`；也接受 `script`（同一 REPL 求值器）。`Function-body` 仍只属于 `NodePtcRuntime`。

## 语义

- **一次性 vs 保留式**：`NodePtcRuntime` 每次 `run` 新建 Node 子进程，`stateOwner` 被接受但不保留变量；`NodeReplRuntime` 按 `stateOwner` 复用同一个 REPL 子进程，省略 owner 时每次新建临时 REPL。保留状态只在内存，进程退出/超时/abort/输出超限/`release` 后清空；对象身份不落盘。
- **函数体 / REPL**：`NodePtcRuntime` 的 `program` 是 async 函数体，支持顶层 `await`/`return`；`NodeReplRuntime` 的 `program` 是 REPL/Script 语句，支持顶层声明、`await` 和最终表达式，不支持顶层 `return`。两者都接受纯 JavaScript 和 TypeScript 可擦除语法；类型标注、`interface`/`type` alias、`as`/`satisfies` 会被 strip-only 模式擦除；`enum`、`namespace`、参数属性等需要生成运行时代码的语法会被拒绝并报 `exception`，不做静默降级。
- **绑定**：每个 `PtcBindingNamespace` 变成程序里的一个全局对象；成员参数/返回值必须是无损 JSON，`undefined`、`BigInt`、`Date`、类实例都会被拒绝。
- **错误类**：声明 `errorClass` 后，绑定拒绝会以该构造器的实例进入程序，并带 `memberNameProperty` 指定的成员名；程序可 `try/catch`。绑定拒绝逃出程序时，顶层诊断带 `namespace.member: message` 和 `(程序第 N 行)`；程序 catch 到的 `message` 不加深前缀。
- **控制帧**：宿主与子进程只走 IPC；程序自己的 stdout/stderr 被重定向成日志，不能靠写 stdout 伪造控制帧。
- **失败分类**：`exception / timeout / abort / worker-exit / invalid-output / output-limit / protocol / sandbox-unavailable` 分开报告；超时不等于 abort，子进程死亡也不等于异常。程序内异常与绑定拒绝在能映射到程序体时带 `programLine`（1-based）。
- **预算**：默认 120s、上限 600s；`timeoutMs: null` 表示不设墙钟；输出有字节上限。单绑定默认 30s、上限 600s，超时以 `timeout` 终止整次运行，避免一个挂死的宿主调用拖到总预算；`bindingTimeoutMs: 0` 关闭。
- **环境**：子进程只保留 PATH/SystemRoot/TEMP 等启动必需变量，程序看到的 `process.env` 为空字典；工作目录可指定。
- **运行时权限边界**：默认启用 Node `--permission`，只给 worker 自身文件读权限；不授予写、`child_process` 或 `worker_threads`。`sandboxPolicy` 可显式放宽读/写路径、子进程或工作线程；`permissionModel: false` 才退回无约束子进程。这是 Node 运行时权限模型，不是 OS 内核沙箱，也不拦网络。Windows 可再叠加 `osSandbox: true`，由 AppContainer 内核按 SID 的 ACL 裁决文件访问，并默认拒绝网络能力。两层可同时开启；`osSandbox` 不能替代 `permissionModel`。
- **类型预检**：`NodePtcRuntime` 的 `typeCheck: true` 会在启动 worker 前跑一次 TypeScript noEmit 预检；第一条落在程序体的诊断映射成 `exception` 并带 `programLine`，不启动进程。预检不改变 worker 的 strip-only 语义，`enum`/`namespace` 仍被拒绝，不做运行时代码生成。预检是非 strict、绑定参数为 `any`，不是完整 SDK 类型系统。`NodeReplRuntime` 只做 strip-only 语法擦除，不做函数体式 noEmit 预检。
- **进程树**：runtime 主动结束（成功完成、超时、abort、输出/协议超限、worker 自行退出、`dispose`）时按进程树终止：Windows 用 Job Object（`KILL_ON_JOB_CLOSE`），内核覆盖全部后代，包括程序主动 `detached` 和 worker 先退出后遗留的孙进程；Job 分配失败才回退 `taskkill /T /F`。POSIX 用 worker 的独立进程组负 PID；仍保留 `SIGKILL` 兜底。这是清理，不是 OS 沙箱。

## 安全边界（必读）

本 runtime 默认启用 Node permission-model：程序不能直接读写未放行路径、不能创建子进程或工作线程。Windows 可选 AppContainer 内核沙箱：worker 以 AppContainer 令牌运行，文件访问由内核 ACL 裁决，网络默认不可用；但它不限制 CPU/内存/句柄耗尽，不防 side-channel，也不覆盖 POSIX。Node 版本或编译选项不支持 `--permission` 时会在构造期报错，而不是静默降级。需要跨平台强隔离时，应在操作系统/容器/专用 sandbox 层实现后再挂接本包。

## 测试

```bash
pnpm --filter @ihui/ptc-runtime test
```

覆盖：默认/封顶/`null` 预算、Node permission-model 默认拒绝未放行读、显式放行路径/关闭权限模型、保留名/重复全局、值/日志、绑定调用、类型化拒绝、非 JSON 返回值、顶层 await、TypeScript 擦除/非可擦除语法拒绝/类型预检与行映射、环境清洗、cwd、异常、绑定拒绝的程序行号、逐绑定超时、超时与 abort 区分、子进程退出、无损 JSON 边界、输出上限、并发绑定保序、release/dispose、成功/超时/dispose 的孙进程清理、Windows Job Object 对 detached 后代与 worker 自退后孙进程的清理、Windows AppContainer 内核沙箱（`7*6=42`、策略外读 EPERM、策略内读写、REPL 跨调用保留）。Linux 上没有 AppContainer 用例，按平台跳过。

## 与上游设计的关系

结构参考公开的 PTC runtime 契约（请求/解析/结果、绑定命名空间、失败分类、一次执行一进程），代码、协议和 worker 均为本仓库独立实现；不复制上游源码。相对本仓库现有 native 执行器，它补的是“程序化调用”这一层，而不是替换原生工具。

## 已知限制

- 保留式 REPL 用 Node 内置 REPL 求值：顶层 `let`/`const`/`class` 重声明遵循 Node REPL 规则；未捕获异常由 REPL 的 domain 打印而非 callback，本包从输出里还原为 `exception`。超时/abort/输出超限/协议失败会终止保留进程并清空变量；异常则保留异常前已发生的 mutation。没有 yield/wait API，也不做函数体式 noEmit 类型预检。TypeScript 只做 strip-only 擦除；`NodePtcRuntime` 的 `typeCheck: true` 会额外做非 strict 的 noEmit 预检，绑定参数为 `any`，不做列级 source-map。依赖 Node 内置 `module.stripTypeScriptTypes`（Node >= 22.13）与 `typescript` 包；升级 Node 大版本需回归 strip-only、REPL 求值与行映射行为。
- Node permission-model 不是 OS 内核沙箱，不拦网络；放行路径内的读写仍由程序自主。`permissionModel: false` 会退回继承宿主权限的子进程，只应在已确定可信的调用面使用。Windows 的 AppContainer 是可选叠加层，不是默认；它需要可写 ACL 的 worker 根目录（缺省 `%ProgramData%\IHUI-AI\PTC`），普通用户可能因 ACL/ProgramData 权限而启动失败。
- 逐绑定超时只覆盖能进入 worker 的绑定调用；宿主侧同步阻塞、worker 事件循环被程序自己长时间占满时，计时器无法抢占。超时会终止整次运行，不保证宿主调用内部可取消。
- 无 SDK 生成、`run_code` 工具面、嵌套调用总数/并发配额、审批等待。
- 进程树清理依赖平台：Windows 的 Job Object 覆盖 `detached` 与 worker 自退后的后代，但它需要 PowerShell 看守进程，分配失败会回退 `taskkill /T /F`；POSIX 程序主动 `setsid` 脱离进程组后仍可能逃逸。Windows 可再叠加 AppContainer 内核边界；POSIX 没有内核沙箱路径，跨平台强隔离应交给 OS/容器/sandbox 层。
- 输出上限按日志/完成值/诊断的字节数计，不按 token 计。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
