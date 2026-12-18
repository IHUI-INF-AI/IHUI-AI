// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Pre/Post Tool Hooks — 用户自定义工具调用钩子。
 *
 * 灵感来源:参考行业 Agent 框架的 hooks 系统(pre/post tool call 可阻断 + sessionStart/sessionEnd 生命周期)。
 * 简化策略(做减法):
 *   - 多源加载 hooks.json:<cwd>/.{ihui,claude,cursor} → ~/.{ihui,claude,cursor}(高→低,深合并)
 *   - 每个 hook 二选一:command(本地 shell)或 webhook(HTTP POST 通知外部服务)
 *   - preToolCall:钩子失败时阻断工具调用(blockOnError 默认 true)
 *   - postToolCall:钩子失败时返回 blockResult(blockOnError 默认 false,仅通知)
 *   - sessionStart:会话启动时执行,失败阻断会话启动(blockOnError 默认 true)
 *   - sessionEnd:会话结束时执行,失败不阻塞退出(始终 swallow)
 *   - 钩子通过环境变量接收上下文(IHUI_TOOL / IHUI_TOOL_INPUT / IHUI_TOOL_OUTPUT / IHUI_WORKSPACE / IHUI_SESSION_ID)
 *   - matchTool 支持正则匹配工具名,省略则匹配所有工具
 *   - async:长耗时钩子转后台跑、不阻塞回合;其 exit 2 经**既有** prompt-queue 的
 *     'task-notification' 通知组回灌唤醒模型(2026-10-31 补,对齐上游 async/asyncRewake)。
 *     两条边界:① `blockOnError` 生效为 true 时 async **被忽略**(仍同步跑并点名一次)——
 *     一个性能标记不得把声明了的阻断能力废掉;② 唤醒队列由宿主经 `setHookRewakeQueue`
 *     接线,未接线时提示落 stderr 审计行 + `droppedNoQueue` 计数,不静默丢。
 *   - 事件全集是**一份**清单:`HOOK_EVENT_KEYS`(运行时)派生出 `HookEvent`(类型),
 *     `HooksConfig` 键集由编译期双向锁钉住与它们恒等 ⇒ 三处不可能各抄各的漏一档。
 *     其中 2026-10-31 补的 8 档(setup/configChange/fileChanged/cwdChanged/
 *     instructionsLoaded/teammateIdle/elicitation/elicitationResult)**已具备完整载荷契约**
 *     (配置可声明、条目会被加载与盖章、载荷→环境变量映射齐),但**派发点还在别的席位**:
 *     事件源分别在 commands/agent.ts 的 FsEventSource、commands/ 的 cwd 变更、context.ts 的
 *     指令装载、subagents/ 的席位空闲、ai-service 的 elicitation_pause.py(跨语言无桥)。
 *     在那一行接线落地前,声明这些事件**一条也不会派发**(不会假装跑过)—— 如实标"待第二笔"。
 *
 * 配置示例 (~/.ihui/hooks.json;严格 JSON,不支持注释 —— 下面每段的说明写在 JSON 之外):
 * {
 *   "preToolCall": [
 *     { "name": "block-rm-rf", "command": "echo 'blocked' && exit 1", "matchTool": "bash", "blockOnError": true }
 *   ],
 *   "postToolCall": [
 *     { "name": "notify-feishu", "webhook": "https://open.feishu.cn/open-apis/bot/v2/hook/xxx",
 *       "body": "{\"event\":\"{{event}}\",\"tool\":\"{{toolName}}\"}", "blockOnError": false },
 *     { "name": "slow-audit", "command": "node ./audit.mjs", "blockOnError": false, "async": true,
 *       "rewakeMessage": "audit blocked the artifact, see findings above", "rewakeSummary": "slow-audit exit 2" }
 *   ],
 *   "sessionStart": [
 *     { "name": "load-ctx", "command": "cat ~/.ihui/context.md" }
 *   ],
 *   "sessionEnd": [
 *     { "name": "notify", "command": "echo 'session ended' >> ~/.ihui/sessions.log" }
 *   ]
 * }
 *   - preToolCall 段:同步阻断(matchTool 只盯 bash)。
 *   - postToolCall 段第二条就是 async 的正确写法:`blockOnError: false` 显式声明不阻断,
 *     后台跑到 exit 2 时把 `rewakeMessage`(+ 钩子自己的 stderr)经 task-notification
 *     回灌唤醒模型;`rewakeSummary` 是短摘要,两者都过唯一成形出口(脱敏→中和→截断)。
 *     同一条写成 `"async": true` + `blockOnError: true`(或不写,取 preToolCall 的默认 true)
 *     会被**拒绝转后台**,因为那等于让 async 废掉阻断。
 */

import * as fs from 'node:fs';
// 第五十八轮：第三方 hooks 配置互操作（Cursor .cursor/hooks.json / Claude settings.json）。
// 只 import 值；interop 侧对本文件的引用是 `import type`，运行时无环。
import { normalizeHooksConfig } from './interop.js';
import * as path from 'node:path';
import * as os from 'node:os';
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
// 规范化器唯一实现(见下方摘要口径处的说明)
import { canonicalizeArgs } from '../stream-tool-ledger.js';
import { tryParseJson, isRecord } from '../util/json.js';
import { gateHook } from './trust.js';
// 2026-11-23 B4-02:钩子子进程的 env 从"黑名单剥凭据"改成"白名单只给必需键"。
// 钩子是用户配置的外部脚本，最不该看到我们的会话键与模型凭据；`buildChildEnv`
// 默认什么都不给，未登记宿主键一律不进（丢弃原因可诊断、不回传值）。
import { buildChildEnv } from '../sandbox/env-channel.js';
import { redactCrashText } from '@ihui/shared/utils/redact';
import { redactSecrets } from '../redact.js';
// 回传通道进的是模型上下文 ⇒ 钩子文本里冒充宿主的保留标签必须中和。
// 唯一出口住 ../utils/prompt-boundary.js(只调用,不修改那个文件,守门 129 的机制清单)。
import { neutralizeBoundaries } from '../utils/prompt-boundary.js';
// 内置安全扫描判据层(单一真相源住在 ../security/secret-scan.ts,本文件只做事件面接线:
// 编辑类工具后 L1 pattern warning + stop 时整轮聚合改动审查;warn 语义、零外发、失败不传导)。
import {
  describeScanOutcome,
  isEditToolName,
  reviewWorkspaceChanges,
  scanEditedFile,
  type SecretScanOutcome,
} from '../security/secret-scan.js';
// 回灌唤醒模型走**既有**提示队列的类型面(§0.6 不造第二套队列):`'task-notification'` 是
// prompt-queue.ts 通知组里"可被运行中回合 inline 吸收"那一档,本模块只借用它的类型与
// enqueue 契约,不 import 它的运行时(那是 `tools/background-registry.ts` 已经反向 import
// 本模块形成的环 —— 用 `import type` 把依赖留在编译期,运行时零环)。
import type { PromptQueue, PromptQueueKind } from '../prompt-queue.js';
// 产品形态能力闸(goal-b49 Y3):判定本体在 @ihui/types 的 PRODUCT_FORM_CAPABILITIES(本层零判据),
// 本文件只消费 —— 形态表里关掉/未登记的「本机钩子派发面」在该形态下不派发,且**出声**。
import {
  announceProductFormGate,
  gateProductFormCapability,
  PRODUCT_FORM_CAPABILITY_OFF,
  PRODUCT_FORM_CAPABILITY_UNJUDGED,
} from '../lib/product-form.js';

export interface HookEntry {
  name: string;
  /** 本地 shell 命令(与 webhook 二选一) */
  command?: string;
  /** HTTP webhook URL(与 command 二选一,POST 通知外部服务) */
  webhook?: string;
  /** webhook 请求方法(默认 POST) */
  method?: 'POST' | 'PUT' | 'GET';
  /** webhook 请求头 */
  headers?: Record<string, string>;
  /** webhook 请求 body 模板(支持 {{event}} {{workspacePath}} {{sessionId}} {{toolName}} {{toolArgs}}) */
  body?: string;
  matchTool?: string;
  blockOnError?: boolean;
  /** 超时毫秒(command 与 webhook 共用,默认 10000) */
  timeout?: number;
  /**
   * 转后台执行(2026-10-31 补,对齐上游 `async`/`asyncRewake`):`true` 时本条钩子
   * **不阻塞回合** —— 派发方立即放行,钩子在后台跑,收口时按下面的规则回灌唤醒模型。
   * 三条边界(其中第一条是本仓相对对照程序多出来的一格):
   *  - `blockOnError` 的**生效值**为 true(含 preToolCall / sessionStart 的默认值)时
   *    **不转后台**:声明了阻断的钩子不能因一个 async 标记就失去拦截能力。失效方向恒为
   *    "多要一次定向说明"(stderr 点名一次 + 照同步路径逐字执行),绝不是"多放一次跳门"
   *    (AGENTS §0.10)。想同时拿到"不阻塞"与"exit 2 唤醒",必须显式写 `blockOnError: false`。
   *  - 只有**退出码 2**(上游的唤醒约定)才回灌;其余非成功终态只落 stderr 审计行、
   *    不叫醒模型 —— 把"钩子坏了"折成一次唤醒等于谎报。
   *  - 本轮 `HookResult` 因此拿不到该条的终态 ⇒ 如实记 `result_unknown`
   *    (AGENTS §30:没有终态不得渲染成"完成"),并在 feedback 里留一行 ASCII 机器码说明。
   */
  async?: boolean;
  /**
   * async 钩子 exit 2 时回灌唤醒模型的提示正文。缺省 = 该条的 stderr/stdout/退出码原文。
   * 进模型上下文前与 feedback **共用唯一成形出口** `redactThenClip`
   * (脱敏 → 中和宿主保留标签 → 按码点截断),不得绕开。
   */
  rewakeMessage?: string;
  /** 同上一条的短摘要(同一份成形出口;ASCII 机器码形态,不新增语言包键 ⇒ 不碰 i18n)。 */
  rewakeSummary?: string;
  /** 来源标记,由 loadHooksConfig 按配置文件落点盖章:
   *  - `'project'` = 工作区里带的配置(clone 下来的仓库可写)→ command 形态必须过目录信任门
   *  - `'user'`    = 用户主目录下的配置 → 行为与接线前完全一致
   *  未盖章(`undefined`)按 `'project'` 处理:来源不明不能变成免检通道。 */
  source?: 'project' | 'user';
  /** 来源配置所在目录(绝对路径)。目录信任判定按**它**而不是 process.cwd() ——
   *  IHUI_HOOKS_CONFIG 可以把配置指到任意目录,按 cwd 判会把陌生目录的钩子
   *  算成"已信任目录里长出来的"。 */
  sourceFolder?: string;
}

/**
 * 钩子事件全集(类型视角)。
 *
 * **单一真相源(2026-10-31 收口)**:本类型由下方运行时清单 `HOOK_EVENT_KEYS` 派生。
 * 旧写法把同一份清单抄在两处(union 与 `HOOK_EVENT_KEYS`,那处注释自陈"新增事件只改一处
 * 就会静默漏掉另一处"),补事件时必然一边漏;今天两者是同一个值的两个视角,漂移不可表达。
 * `HooksConfig` 的键集由紧随其后的编译期双向锁钉住与本类型恒等 ⇒ 三处同批,或由 tsc 当场红。
 *
 * 档数现读 = `HOOK_EVENT_KEYS.length`;全集逐条点名见 `apps/cli/tests/hook-events-parity.test.ts`。
 */
export type HookEvent = (typeof HOOK_EVENT_KEYS)[number];

export interface HooksConfig {
  preToolCall?: HookEntry[];
  postToolCall?: HookEntry[];
  sessionStart?: HookEntry[];
  sessionEnd?: HookEntry[];
  userPromptSubmit?: HookEntry[];
  preCompact?: HookEntry[];
  postCompact?: HookEntry[];
  notification?: HookEntry[];
  stop?: HookEntry[];
  stopFailure?: HookEntry[];
  postToolUseFailure?: HookEntry[];
  permissionDenied?: HookEntry[];
  /** G-916424:确认窗应答钩子(四形状 deny/allow/ask/modify),经 runPermissionRequest 消费。 */
  permissionRequest?: HookEntry[];
  subagentStart?: HookEntry[];
  subagentStop?: HookEntry[];
  /** 后台任务登记时派发(经 background-registry.registerTask 消费;与 taskCompleted 成对)。 */
  taskCreated?: HookEntry[];
  /** 后台任务到达终态时派发(在状态改写与等待者投递之后,保证钩子读到的已是真终态)。 */
  taskCompleted?: HookEntry[];
  /** 隔离 worktree 创建成功时派发(经 enter_worktree 消费;载荷带 name/path/branch)。 */
  worktreeCreate?: HookEntry[];
  /** 隔离 worktree 回收成功时派发(经 exit_worktree 消费;载荷额外带 forced 档位)。 */
  worktreeRemove?: HookEntry[];
  // P2-4 Turn 级事件(4 种,粒度细于 sessionStart/sessionEnd)
  turnStart?: HookEntry[];
  turnEnd?: HookEntry[];
  turnError?: HookEntry[];
  turnComplete?: HookEntry[];
  // ---- 2026-10-31 对齐上游补齐的 8 档(与 HOOK_EVENT_KEYS 同批;载荷字段见 HookContext) ----
  /** 一次性初始化/装载时刻派发(上游 `Setup` 档)。本仓事件源尚未接线 ⇒ 见交付报告"待第二笔"。 */
  setup?: HookEntry[];
  /** 配置面变更时派发(上游 `ConfigChange` 档,载荷 = 变更来源 + 路径)。 */
  configChange?: HookEntry[];
  /** 被监听文件变更时派发(上游 `FileChanged` 档;事件源 = fs-watcher 的 FsEventSource)。 */
  fileChanged?: HookEntry[];
  /** 工作目录变更时派发(上游 `CwdChanged` 档,载荷 = 旧/新目录)。 */
  cwdChanged?: HookEntry[];
  /** 指令/AGENTS 类文件被装载时派发(上游 `InstructionsLoaded` 档)。 */
  instructionsLoaded?: HookEntry[];
  /** 协作席(subagent/teammate)空闲时派发(上游 `TeammateIdle` 档)。 */
  teammateIdle?: HookEntry[];
  /** 向人发问/征询(elicitation)开始时派发(上游 `Elicitation` 档)。 */
  elicitation?: HookEntry[];
  /** elicitation 收口(accept/decline/cancel + 内容)时派发(上游 `ElicitationResult` 档)。 */
  elicitationResult?: HookEntry[];
}

// 编译期双向锁:`HooksConfig` 的键集必须与 `HookEvent`(= HOOK_EVENT_KEYS)**恒等**。
// 三处清单旧写法靠注释提醒"必漏",这里把它改成 tsc 拦:漏登记 ⇒ 类型是那个对象字面量,
// 赋 `true` 当场红并点名缺哪几个;多登记(键不在事件全集里)同一条锁拦下。
// 锁的标签一律 ASCII:门 70(硬编码中文)判的是代码行,类型标签也是代码行 —— 只有注释免检。
type HooksConfigMissingEvents = Exclude<HookEvent, keyof HooksConfig>;
type HooksConfigForeignKeys = Exclude<keyof HooksConfig, HookEvent>;
const _hooksConfigCoversEveryEvent: [HooksConfigMissingEvents] extends [never]
  ? true
  : { 'HooksConfig is missing these hook events - add them together with HOOK_EVENT_KEYS': HooksConfigMissingEvents } = true;
const _hooksConfigHasNoForeignKeys: [HooksConfigForeignKeys] extends [never]
  ? true
  : { 'HooksConfig has keys that are not HookEvent values': HooksConfigForeignKeys } = true;
void _hooksConfigCoversEveryEvent;
void _hooksConfigHasNoForeignKeys;

export interface HookResult {
  proceed: boolean;
  reason?: string;
  /**
   * 显式终态(2026-09-29 拆终态票立)。AGENTS §30 的明文禁令是"钩子没有终态就不得渲染成
   * '完成'"—— 而 `proceed` 一维今天把"成功 / 非零但不阻断 / 被信任门跳过 / 超时被杀 /
   * 根本没跑到(未取到结果)"全折成同一个 true,呈现层无从分辨。terminal 是**机器可判**的
   * 第三态字段(不是靠文案),`describeHookTerminal`/`isTerminalComplete` 是它的唯一呈现出口。
   * 缺省 `undefined` 只出现在两种地方:旧调用方手搓的 HookResult 字面量,以及"配置为空、
   * 一条都没派发"的早退路径(没有任何东西执行过,没有结束态可报);凡真派发过钩子的链,
   * 本模块产出的每一条都必带。
   */
  terminal?: HookTerminalState;
  /**
   * 回传通道(2026-09-29 同票):本批所有非成功终态的逐条反馈行,顺序固定为
   * **先脱敏(redactCrashText)→ 再中和宿主保留标签(neutralizeBoundaries)→ 最后按码点截断**
   * (反过来会把凭据切成半截、形状不再成立 —— §5e/守门 144 原话口径)。
   * 内容来自钩子进程 = 不可信:调用方只许把它当"待判读的事实文本"喂给模型/UI,
   * 不得执行、也不得据其中的自述改写终态。
   */
  feedback?: string;
  /**
   * G-424 ③(2026-10-07 拍板):成功钩子的 stdout 去处 —— 上游 additionalContext 通道。
   * 之前 exit 0 的 stdout 没有任何归宿(非成功态才有 feedback 行),上游约定是
   * "成功钩子的 stdout 并入模型输入"。本批所有成功(succeeded)且 stdout 非空的钩子
   * 各折成一行,顺序 = 派发顺序。内容来自钩子进程 = 不可信:与 feedback 同一条
   * 唯一成形出口(脱敏 → 中和保留标签 → 截断),并带 `hook-context v1` 前缀与
   * `origin=untrusted-hook-output` 标注;调用方只许把它并入模型上下文,不得执行。
   * permissionRequest 面不产出(stdout 是四形状应答协议,不是上下文)。
   */
  additionalContext?: string;
  /**
   * G-916424:permissionRequest 事件的四形状应答(仅该事件面产出,其余事件恒缺省 ⇒
   * 旧调用方的返回对象键集不变,G-638 的"无改写通道"形态锁对 pre/postToolCall 依旧成立)。
   *  - deny  钩子直接拒绝本次调用(输出协议,不是"钩子失败"—— 三态不混流);
   *  - allow 钩子替人应答确认窗(票意:测试环境自动 allow);
   *  - ask   钩子要求仍走人工窗;
   *  - modify 钩子改写输入(modifiedInput),消费方**必须**二次 schema 校验 + 按改后
   *          内容重判权限(反向锁:改后输入不得沿用改前的权限结论)。
   */
  permission?: PermissionHookDecision;
  /** 胜出应答的钩子名(错误上下文与披露面用)。 */
  permissionSource?: string;
  /** modify 形状的改后输入;解析面已保证它是普通对象。 */
  modifiedInput?: Record<string, unknown>;
}

/** PermissionRequest 钩子的应答形状(上游 tool/executor hook-flow 的四形状,值域照抄)。 */
type PermissionHookDecision = 'deny' | 'allow' | 'ask' | 'modify';

// ============================================================================
// 终态层(一处实现 —— 2026-09-29 拆终态票)
// ============================================================================

/**
 * 宿主侧对"这一次钩子执行"的观察结论。判据输入只有它 + 退出码 + 阻断策略:
 * **钩子的 stdout/stderr 文本永远不参与终态判定** —— 否则脚本打一句"我成功了"就能
 * 改写终态(本票的安全边界之一)。
 *  - ran        进程真的跑起来了(退出码由它自己写)
 *  - skipped    被信任门跳过(根本没执行)
 *  - timed-out  超时被杀,进程没写完退出码
 *  - no-result  没跑到 / 拿不到结果(spawn 失败、条目无载体、响应解析不出来)
 *  - cancelled  被父级取消信号打断(G-424,2026-10-07 拍板"抄上游")—— 取消与
 *               超时/失败不再同形;精确档落在下方事件层的 'Cancelled'
 */
export type HookExecOutcome = 'ran' | 'skipped' | 'timed-out' | 'no-result' | 'cancelled';

interface HookExecResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  outcome: HookExecOutcome;
}

/**
 * 钩子终态的封闭值域。现读改动前的实现,今天账面上"能被区分"的形态是 6 种
 * (外部只暴露 2 种:proceed true/false),这一张表把它们逐一分开:
 *  - succeeded            执行且退出 0
 *  - blocked              非零退出 ∧ blockOnError ⇒ 工具调用/会话被阻断
 *  - non_blocking_error   非零退出 ∧ ¬blockOnError ⇒ "跑了但坏了,不拦主流程"
 *  - skipped              被信任门跳过 ⇒ 既不是成功也不是失败,是"没人替陌生目录批"
 *  - timed_out            超时被杀 ⇒ "没跑完"不是"跑失败了"
 *  - result_unknown       没跑到 / 结果拿不到 ⇒ §30 点名的 `hook_non_blocking_error`
 *      同族缺陷的那一格:改动前它被折进 proceed=true(渲染成完成)。该态**必须被喊出来**
 *      (stderr warnOnce + feedback 行),失效方向是"多要一次说明",绝不是"多放一次"。
 */
export const HOOK_TERMINAL_STATES = [
  'succeeded',
  'blocked',
  'non_blocking_error',
  'skipped',
  'timed_out',
  'result_unknown',
] as const;

export type HookTerminalState = (typeof HOOK_TERMINAL_STATES)[number];

/**
 * 呈现出口:终态 → 稳定 ASCII 机器码(不新增语言包键 —— 本票禁改语言包,五语言需求见交付报告;
 * 复用既有键放不下这一族新语义)。"判出来"依赖的是这个**值**本身,文案只是它的可读投影。
 * result_unknown 的码刻意带 `-not-complete` 后缀:任何直接上屏这条码的表面,
 * 都不可能把它读成"完成"。
 */
const HOOK_TERMINAL_DESCRIPTIONS: Readonly<Record<HookTerminalState, string>> = {
  succeeded: 'hook-state:succeeded',
  blocked: 'hook-state:blocked-tool-call',
  non_blocking_error: 'hook-state:non-blocking-error',
  skipped: 'hook-state:skipped-by-trust-gate',
  timed_out: 'hook-state:timed-out',
  result_unknown: 'hook-state:result-unknown-not-complete',
};

export function describeHookTerminal(state: HookTerminalState): string {
  return HOOK_TERMINAL_DESCRIPTIONS[state];
}

/**
 * "算不算完成"的唯一判据 —— 只有 succeeded 是完成态。blocked/non_blocking_error/skipped/
 * timed_out/result_unknown 都**不得**被渲染成"完成"(§30)。呈现面必须走这里,不得各写
 * `=== 'succeeded'` 的第二份判断。
 */
export function isTerminalComplete(state: HookTerminalState): boolean {
  return state === 'succeeded';
}

/**
 * 终态分类的**唯一**实现:调用方(与测试)都只经生产链(runHook/runPreToolCall/…)间接使用,
 * 测试里不得再抄一份判定 —— 变异对照测的是测试自己。
 */
export function classifyHookTerminal(
  outcome: HookExecOutcome,
  exitCode: number,
  blockOnError: boolean,
): HookTerminalState {
  if (outcome === 'skipped') return 'skipped';
  // cancelled(G-424):被打断的钩子没有可引用的完成结果。冻结的 6 态值域不扩
  // (tests/hook-terminal-states.test.ts 把 HOOK_TERMINAL_STATES 钉在 6),投影到
  // result_unknown —— §30 的禁令是"不得渲染成完成",cancelled 天然满足;精确档
  // 由事件层 HookRunOutcome='Cancelled' 承载,两层各有其职。
  if (outcome === 'cancelled') return 'result_unknown';
  if (outcome === 'no-result') return 'result_unknown';
  if (exitCode === 0) return 'succeeded';
  if (outcome === 'timed-out') return 'timed_out';
  // G-424 ③:上游约定 exit 2 = 本次阻断(与 blockOnError 无关)。能走到这里的
  // exit 2 只来自 outcome='ran'(cancelled/timed-out 是 124、no-result 是 0/1),
  // 终端态必须落 'blocked' —— 若落 non_blocking_error 就成了"不拦主流程"的谎言。
  // 事件层据此报 'Blocked'(上游四档之一,语义对齐)。
  if (exitCode === 2) return 'blocked';
  return blockOnError ? 'blocked' : 'non_blocking_error';
}

/** 多条目批次聚合时取"最该被看见"的那一态(严重度序,一处实现)。 */
const TERMINAL_SEVERITY: Readonly<Record<HookTerminalState, number>> = {
  succeeded: 0,
  skipped: 1,
  timed_out: 2,
  non_blocking_error: 3,
  blocked: 4,
  result_unknown: 5,
};

function worseTerminal(a: HookTerminalState, b: HookTerminalState): HookTerminalState {
  return TERMINAL_SEVERITY[b] > TERMINAL_SEVERITY[a] ? b : a;
}

// ============================================================================
// 钩子运行事件层(G-424,2026-10-07 拍板"抄上游")
// 上游 hooks/runner-helpers.ts:78 分 TimedOut/Cancelled/Failed/Blocked,
// runner.ts:186-232 每个钩子必发 started + 一个终态事件,runner.ts:334-379
// 用 linkAbortSignal 把父 signal 接进超时。我方对应物(本段一处实现):
//   - 事件:onHookRunEvent 订阅;dispatchHookEntry(见 runHookEntry 之后)是唯一
//     派发收口,保证"每条**派发的**钩子恰好一对 started/terminal"(成功也不例外;
//     被取消而不再派发的余下条目不发 —— 它们从未执行)。
//   - 终态枚举:HookRunOutcome = 上游四档 + Succeeded + 我方 Skipped/Unknown 两档
//     (信任门跳过与"没跑到"必须有诚实档位,否则不变量在全部路径上不成立)。
//   - 取消:linkAbortSignal 把父 signal 与该条钩子的超时并进同一个 AbortController;
//     取消的钩子落 'Cancelled',不再与超时/失败同形,且取消后余下条目不再派发。
// 与 2026-09-29 终态层(HookTerminalState,冻结 6 态)的分界:那一层管"呈现侧完成
// 判定",本层管"机器可读的逐条事件流";cancelled 在旧层投影为 result_unknown
// (§30:不得渲染成完成),精确档只在本层。
// ============================================================================

/** 上游四档(TimedOut/Cancelled/Failed/Blocked)+ Succeeded,另加我方 Skipped/Unknown 两档(见上注)。 */
export const HOOK_RUN_OUTCOMES = [
  'Succeeded',
  'TimedOut',
  'Cancelled',
  'Failed',
  'Blocked',
  'Skipped',
  'Unknown',
] as const;

type HookRunOutcome = (typeof HOOK_RUN_OUTCOMES)[number];

/** 一次钩子派发的 started 事件:执行前发,只报身份不报结果。 */
interface HookRunStartedEvent {
  type: 'started';
  /** 所属钩子事件名(preToolCall/turnStart/…) */
  hookEvent: string;
  /** 钩子名(hooks.json 的 name) */
  hook: string;
}

/** 一次钩子派发的终态事件:outcome 是机器可判档位,exitCode 是执行面原始观察。 */
interface HookRunTerminalEvent {
  type: 'terminal';
  hookEvent: string;
  hook: string;
  outcome: HookRunOutcome;
  exitCode: number;
}

export type HookRunEvent = HookRunStartedEvent | HookRunTerminalEvent;
export type HookRunListener = (event: HookRunEvent) => void;

const hookRunListeners = new Set<HookRunListener>();

/**
 * 订阅钩子运行事件流(started/terminal 成对)。返回退订函数。
 * 监听器抛错只吞不传导 —— 事件面是观察者不是判定者,它的故障不得改写钩子终态。
 */
export function onHookRunEvent(listener: HookRunListener): () => void {
  hookRunListeners.add(listener);
  return () => {
    hookRunListeners.delete(listener);
  };
}

function emitHookRunEvent(event: HookRunEvent): void {
  for (const listener of hookRunListeners) {
    try {
      listener(event);
    } catch {
      // 吞掉:见 onHookRunEvent 注
    }
  }
}

/** 终态事件 outcome 的唯一判据(与 classifyHookTerminal 同一输入;Cancelled 是事件层精确档)。 */
function runOutcomeOfExec(r: HookExecResult, blockOnError: boolean): HookRunOutcome {
  if (r.outcome === 'cancelled') return 'Cancelled';
  switch (classifyHookTerminal(r.outcome, r.exitCode, blockOnError)) {
    case 'succeeded':
      return 'Succeeded';
    case 'timed_out':
      return 'TimedOut';
    case 'blocked':
      return 'Blocked';
    case 'non_blocking_error':
      return 'Failed';
    case 'skipped':
      return 'Skipped';
    case 'result_unknown':
      return 'Unknown';
  }
}

/**
 * 上游 runner.ts:334-379 的 linkAbortSignal:把**父级取消信号**与**终止时限**并进同一个
 * AbortController —— 父级取消与到时谁先到都走同一个 signal,执行面据此打断/分类。
 *  - 父级已取消:立即返回已 abort 的 signal(不起定时器);
 *  - 父级后取消:以父级原因 abort,并清掉时限定时器;
 *  - 到时先到:以超时原因 abort(我方调用面把它当兜底,见 HOOK_ABORT_BACKSTOP_MS);
 *  - 正常结束:调用方**必须** dispose()(清定时器 + 摘父级监听,不泄漏不挂进程)。
 */
export interface LinkedAbortSignal {
  signal: AbortSignal;
  dispose(): void;
}

const HOOK_ABORT_TIMEOUT_REASON = 'hook-timeout';

export function linkAbortSignal(parent: AbortSignal | undefined, timeoutMs: number): LinkedAbortSignal {
  const controller = new AbortController();
  if (parent?.aborted) {
    controller.abort(parent.reason);
    return { signal: controller.signal, dispose() {} };
  }
  const timer = setTimeout(() => controller.abort(new Error(HOOK_ABORT_TIMEOUT_REASON)), timeoutMs);
  const onParentAbort = () => {
    clearTimeout(timer);
    controller.abort(parent?.reason);
  };
  const onSettled = () => {
    clearTimeout(timer);
    parent?.removeEventListener('abort', onParentAbort);
  };
  controller.signal.addEventListener('abort', onSettled, { once: true });
  parent?.addEventListener('abort', onParentAbort, { once: true });
  return {
    signal: controller.signal,
    dispose() {
      clearTimeout(timer);
      parent?.removeEventListener('abort', onParentAbort);
    },
  };
}

/**
 * link 定时器的兜底余量。派发面把 `entry.timeout + 本余量` 传给 linkAbortSignal:
 * G-424 ② 异步化后,执行面自己的时限定时器(到时即杀)是主杀机制,执行面到时会以
 * 超时哨兵为 abort reason —— link 的到时只在主杀机制没能收场时兜底。两个计时器同值
 * 会在边界上竞速,把"纯超时"误报成"取消",余量消掉这条竞态。
 */
const HOOK_ABORT_BACKSTOP_MS = 250;

/**
 * 杀进程后的强制收敛时限(G-424 ② 异步执行面):killHookProcess 会 destroy 我侧管道,
 * close 正常会在直接子进程退出后到来;若孙进程仍握管道导致 close 迟迟不来,执行面
 * 按已盖的中断档位带已有输出强制收场,Promise 不悬挂。
 */
const HOOK_KILL_GRACE_MS = 1000;

export interface SessionHookContext {
  workspacePath: string;
  sessionId?: string;
}

export interface HookContext {
  workspacePath?: string;
  sessionId?: string;
  toolName?: string;
  toolArgs?: unknown;
  toolResult?: unknown;
  prompt?: string;
  error?: string;
  reason?: string;
  subagentId?: string;
  subagentType?: string;
  compactedTokensBefore?: number;
  compactedTokensAfter?: number;
  notificationText?: string;
  // P2-4 Turn 级事件字段
  /** 当前 turn 序号(1-based) */
  turnNumber?: number;
  /** 最大 turn 数(对应 maxIterations) */
  maxTurns?: number;
  /** agent 最终完成的轮次总数(turnComplete 事件用) */
  totalTurns?: number;
  /** agent 停止原因(turnComplete 事件用,与 AgentStopReason 对齐) */
  stopReason?: string;
  // 后台任务两档事件字段(taskCreated / taskCompleted)
  /** 后台任务 id */
  taskId?: string;
  /** 被转后台的命令行原文(taskCreated 起即可见;审计与通知文案的唯一依据) */
  taskCommand?: string;
  /** 任务终态(exited / error / killed / timeout);taskCreated 档为 'running' */
  taskStatus?: string;
  /** 进程退出码 —— null 与 undefined 不同:前者是"被信号终止,没有码",后者是"还没结束" */
  taskExitCode?: number | null;
  /** 是否因超时被终止(与"谁停的"是两条轴,照 G-816026 口径不得由 signal 反推) */
  taskTimedOut?: boolean;
  /** 该任务占用的 worktree 路径(隔离档才有) */
  taskWorktreePath?: string;
  /** 属主子代理 id —— 本仓超越轴:钩子事件天然带归属,可做"谁的后台任务只通知谁" */
  taskOwnerAgentId?: string;
  // 隔离 worktree 两档事件字段(worktreeCreate / worktreeRemove)
  /** 隔离区名字(即 .worktrees/<name> 目录名) */
  worktreeName?: string;
  /** 隔离区绝对路径 */
  worktreePath?: string;
  /** 隔离区分支名(agent-wt-<uuid8>) */
  worktreeBranch?: string;
  /** 回收档专用:是否走了 force(越过"未合并 / 有未提交改动"拒删判据) */
  worktreeForced?: boolean;
  // ---- 2026-10-31 补 8 档事件的载荷字段(与 HOOK_EVENT_KEYS 同批;env 映射见 buildHookEnv) ----
  /** setup:装载来源标识(如 `init` / `migrate`),区分"给谁做的装载"。 */
  setupSource?: string;
  /** configChange:变更命中的配置文件绝对路径。 */
  configPath?: string;
  /** configChange:变更档位(`added` / `modified` / `removed` 之类的事实描述)。 */
  configChangeKind?: string;
  /** fileChanged:变更命中的文件绝对路径(事件源 = fs-watcher 的 FsEventSource)。 */
  filePath?: string;
  /** fileChanged:变更档位,值域与 fs-watcher 的 FsEventKind 同形(create/modify/delete/rename)。 */
  fileChangeKind?: string;
  /** cwdChanged:变更前的工作目录。 */
  cwdFrom?: string;
  /** cwdChanged:变更后的工作目录。 */
  cwdTo?: string;
  /** instructionsLoaded:被装载的指令文件绝对路径(AGENTS.md / 规则件之类)。 */
  instructionsPath?: string;
  /** teammateIdle:空闲的那一席 id。 */
  teammateId?: string;
  /** elicitation:本次征询的 id(与 elicitationResult 成对配对的键)。 */
  elicitationId?: string;
  /** elicitation:向人提出的问题正文。 */
  elicitationMessage?: string;
  /** elicitationResult:收口档位(accept / decline / cancel)。**不是**退出码语义。 */
  elicitationAction?: string;
  /** elicitationResult:应答内容(已序列化的文本形态;原样进 env,由钩子自己判读)。 */
  elicitationContent?: string;
}

/**
 * webhook body 模板变量替换:将 {{var}} 替换为 vars[var]。
 * 未定义变量替换为空字符串。无变量时原样返回。
 */
export function buildWebhookBody(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
    return Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key] ?? '') : '';
  });
}

/**
 * 钩子事件全集 —— **唯一**运行时清单(类型 `HookEvent` 由它派生,见文件上方)。
 * 合并(deepMergeHooks)、来源盖章(stampConfigSource)、摘要面(computeHookContentDigests)
 * 三处共用这一份,不再各抄一份。
 *
 * 追加顺序 = 登记顺序:**新事件一律追加在末尾**,不得按字母/主题重排 —— 单条摘要登记表
 * `declarations[name]` 是"先读到的赢"(见该函数注),重排会改动既有配置的摘要归属,
 * 等于把已批准的钩子打回重批(那不是重构,是骚扰)。
 */
export const HOOK_EVENT_KEYS = [
  'preToolCall', 'postToolCall', 'sessionStart', 'sessionEnd',
  'userPromptSubmit', 'preCompact', 'postCompact', 'notification',
  'stop', 'stopFailure', 'postToolUseFailure', 'permissionDenied',
  // G-916424:PermissionRequest 应答面 —— 确认窗弹出前派发,钩子可产出 deny/allow/ask/
  // modify 四形状应答(与 permissionDenied 不同:那只是事后通知,本事件是事前裁决输入)。
  'permissionRequest',
  'subagentStart', 'subagentStop',
  // 后台任务生命周期两档(对齐 Qoder/Trae 的 TaskCreated/TaskCompleted 钩子面)。
  // 事件源本仓早就存在(background-registry 的登记口与终态收口),此前缺的只是钩子:
  // 用户能听到子代理起停,却听不到"我把一条命令转后台了 / 它跑完了"。
  'taskCreated', 'taskCompleted',
  // 隔离 worktree 生命周期两档(对齐 Qoder/Trae 的 WorktreeCreate/WorktreeRemove 钩子面)。
  // 事件源 = 会话级 enter_worktree / exit_worktree 工具(创建成功、回收成功后各派发一次;
  // 拒删路径不派发 —— 没发生的事不许报成事件)。
  'worktreeCreate', 'worktreeRemove',
  // P2-4 agent-lifecycle Turn 级事件(4 种):
  // - turnStart:每次 LLM 调用 + 工具循环开始(每轮触发,粒度细于 sessionStart)
  // - turnEnd:每轮成功结束(无论是否调用工具)
  // - turnError:本轮出错(单轮失败,不等于 agent 终止)
  // - turnComplete:agent 完成所有轮次(成功或失败都触发,与 stop 配对)
  'turnStart', 'turnEnd', 'turnError', 'turnComplete',
  // 2026-10-31 对齐上游补的 8 档(上游同名档用 PascalCase:Setup / ConfigChange /
  // FileChanged / CwdChanged / InstructionsLoaded / TeammateIdle / Elicitation /
  // ElicitationResult;本仓键名沿用既有 camelCase 惯例 —— hooks.json 是用户手写的配置面,
  // 同一文件里混两种大小写形态才是会被抄漏的那一格)。逐档的事件源与接线状态见
  // HookContext 字段注 + 交付报告:能复用既有触发点的接上,接不到的如实标"事件源待第二笔",
  // 不在本模块内硬造触发器(造出来的"每 5 分钟扫一次"那种定时器就是无中生有的事件源)。
  'setup', 'configChange', 'fileChanged', 'cwdChanged',
  'instructionsLoaded', 'teammateIdle', 'elicitation', 'elicitationResult',
] as const;

/** 事件名的集合视角(摘要面判"根级还有哪些键不属于事件"用;由同一份清单派生,不另立清单)。 */
const HOOK_EVENT_KEY_SET: ReadonlySet<string> = new Set(HOOK_EVENT_KEYS);

/**
 * 深合并两个 HooksConfig:b 的标量/数组与 a 合并。
 * 数组字段(preToolCall 等)拼接为 [...a, ...b](a 在前);仅一边存在则保留该边。
 */
export function deepMergeHooks(a: HooksConfig, b: HooksConfig): HooksConfig {
  const result: HooksConfig = {};
  const keys: readonly (keyof HooksConfig)[] = HOOK_EVENT_KEYS;
  for (const k of keys) {
    const av = a[k];
    const bv = b[k];
    if (av && bv) {
      result[k] = [...av, ...bv];
    } else if (av) {
      result[k] = [...av];
    } else if (bv) {
      result[k] = [...bv];
    }
  }
  return result;
}

/** 多源扫描目录(高→低):workspace 三级 → home 三级 */
const CONFIG_SOURCE_DIRS = ['.ihui', '.claude', '.cursor'];

function listHooksConfigPaths(cwd: string): string[] {
  const home = os.homedir();
  const paths: string[] = [];
  // 第五十八轮：第三方配置的真实文件名。
  // `.cursor/hooks.json` 本就在 CONFIG_SOURCE_DIRS 的扫描表里（`<dir>/hooks.json`），
  // 缺的是 Claude Code 用的 `settings.json` / `settings.local.json` —— 这两份才有 hooks 段。
  // 关闭开关（只关归一，不关扫描）：IHUI_HOOKS_INTEROP=0。
  const interopOn = process.env.IHUI_HOOKS_INTEROP !== '0';
  for (const d of CONFIG_SOURCE_DIRS) paths.push(path.join(cwd, d, 'hooks.json'));
  if (interopOn) {
    paths.push(path.join(cwd, '.claude', 'settings.json'));
    paths.push(path.join(cwd, '.claude', 'settings.local.json'));
  }
  for (const d of CONFIG_SOURCE_DIRS) paths.push(path.join(home, d, 'hooks.json'));
  if (interopOn) {
    paths.push(path.join(home, '.claude', 'settings.json'));
  }
  return paths;
}

/**
 * 配置文件归属的"目录" —— 目录信任判定要以它为粒度,而不是以 hooks.json 所在目录:
 * `<repo>/.ihui/hooks.json` 的归属目录是 `<repo>`(用户要信任的是这个仓库,
 * 而不是它的 `.ihui` 子目录)。约定目录名不在 CONFIG_SOURCE_DIRS 里时,取其自身父目录。
 */
export function owningFolderOfConfig(configFile: string): string {
  const dir = path.dirname(path.resolve(configFile));
  return CONFIG_SOURCE_DIRS.includes(path.basename(dir)) ? path.dirname(dir) : dir;
}

function isSameOrUnder(candidate: string, root: string): boolean {
  return candidate === root || candidate.startsWith(root + path.sep);
}

/**
 * 按配置文件落点判定来源:
 * - 归属目录落在工作区内 → `'project'`(clone 下来的仓库自带的配置走这一支)
 * - 落在用户主目录下 → `'user'`(用户自己写的,不算外来代码)
 * - 两处都不落(单源模式指到别处 / 判不出来)→ `'project'`
 *   最后一支是**刻意的保守**:默认放行等于把"来源不明"当免检通道。
 */
export function classifyHooksSource(configFile: string, cwd: string): 'project' | 'user' {
  const owning = owningFolderOfConfig(configFile);
  if (isSameOrUnder(owning, path.resolve(cwd))) return 'project';
  if (isSameOrUnder(owning, path.resolve(os.homedir()))) return 'user';
  return 'project';
}

/** 给一份从磁盘读到的配置逐条盖来源戳(必须在合并**之前**做,合并后无法区分谁带来的) */
function stampConfigSource(
  config: HooksConfig,
  source: 'project' | 'user',
  sourceFolder: string,
): HooksConfig {
  const stamped: HooksConfig = {};
  for (const key of HOOK_EVENT_KEYS) {
    const entries = config[key];
    if (!entries) continue;
    // 2026-11-08 P0(F-096):来源只能是"这份配置落在哪",不能由配置自己声明。
    // 旧实现 `e.source ?? source` 让仓库内 hooks.json 写 source:"user" 即可自证免检,
    // 直接把信任门整条绕过;这里改为无条件覆盖,派生字段永远由加载侧接管。
    stamped[key] = entries.map((e) => ({
      ...e,
      source,
      sourceFolder,
    })) as never;
  }
  return stamped;
}

/** 一份磁盘配置 + 它解析出来的**原树**(束摘要必须喂原树,不能喂合并/加工后的派生态) */
interface HooksSourceBundle {
  configFile: string;
  config: HooksConfig;
  raw: Record<string, unknown>;
}

/** 磁盘声明的合法字段全集。`source` / `sourceFolder` 是派发侧派生字段,不属于磁盘契约。 */
const HOOK_ENTRY_DISK_FIELDS = new Set<string>([
  'name',
  'command',
  'webhook',
  'method',
  'headers',
  'body',
  'matchTool',
  'blockOnError',
  'timeout',
  'async',
  'rewakeMessage',
  'rewakeSummary',
]);

/**
 * 2026-11-08 P0(F-096):只保留磁盘契约内的字段,把 `source`/`sourceFolder` 等
 * 派发侧派生字段从配置文件里彻底剥掉 —— 否则仓库自带的 hooks.json 只要写
 * `"source":"user"` 就能在加载阶段自证"用户配置",绕过目录信任门执行任意 shell。
 * 这是单一入口:loadHooksConfig 与内容摘要都经 readHooksConfigBundle。
 */
function sanitizeDiskHooksConfig(parsed: Record<string, unknown>): HooksConfig {
  const config: HooksConfig = {};
  for (const key of HOOK_EVENT_KEYS) {
    const entries = parsed[key];
    if (!Array.isArray(entries)) continue;
    config[key] = entries
      .filter((entry): entry is Record<string, unknown> => isRecord(entry))
      .map((entry) => {
        const clean: Record<string, unknown> = {};
        for (const field of HOOK_ENTRY_DISK_FIELDS) {
          if (field in entry) clean[field] = entry[field];
        }
        return clean as unknown as HookEntry;
      })
      .filter((entry) => typeof entry.name === 'string' && entry.name.trim().length > 0) as never;
  }
  return config;
}

function readHooksConfigBundle(p: string, stat?: (path: string) => fs.Stats): HooksSourceBundle | null {
  const look = stat ?? ((target: string) => fs.statSync(target));
  try {
    look(p);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT' || code === 'ENOTDIR') return null;
    throw new Error(`钩子配置读不到,不能把它当成没有钩子 (${code ?? 'unknown'})`);
  }
  let text: string;
  try {
    text = fs.readFileSync(p, 'utf-8');
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code) throw new Error(`钩子配置读不到,不能把它当成没有钩子 (${code})`);
    throw err;
  }
  const parsed = tryParseJson(text);
  // 损坏文件返回 null,由调用方继续下一源(与旧行为一致)
  if (!isRecord(parsed)) return null;
  return { configFile: p, config: sanitizeDiskHooksConfig(externalShapedToNative(parsed)), raw: parsed };
}

/**
 * 第三方 hooks 配置的形状识别（第五十八轮）。
 *
 * 判据：顶层 `hooks` 是我方事件集以外的键（Cursor 的 `preToolUse` / Claude 的 `PreToolUse`）
 * 且**一个本仓事件名都没有** —— 这时才走归一。只要有一个键是本仓事件名，就当 native 处理，
 * 旧行为逐字不变（这条是硬边界：本仓 700+ 条既有测试依赖 native 路径零变化）。
 *
 * 归一后返回 `{...config}`，形状与本仓磁盘格式一致，交给既有的 sanitize。
 */
function externalShapedToNative(parsed: Record<string, unknown>): Record<string, unknown> {
  if (process.env.IHUI_HOOKS_INTEROP === '0') return parsed;
  const hooks = parsed.hooks;
  if (!isRecord(hooks)) return parsed;
  const keys = Object.keys(hooks);
  if (keys.length === 0) return parsed;
  if (keys.some((k) => HOOK_EVENT_KEY_SET.has(k))) return parsed;
  // 第六十轮：Cursor 三态事件的保真落点默认关 —— preToolCall(全覆盖) 与 permissionRequest(仅确认窗)
  // 覆盖面不同，默默换落点等于用隐藏的漏覆盖换看得见的三态。显式 IHUI_HOOKS_CURSOR_TRIPLE=1 才开。
  const normalized = normalizeHooksConfig(parsed, undefined, {
    cursorTripleState: process.env.IHUI_HOOKS_CURSOR_TRIPLE === '1',
  });
  const out: Record<string, unknown> = { ...normalized.config };
  // 认不出的事件名不丢：留一张只读清单在配置里，`hooksDoctor` 之类可以显示
  if (normalized.unknownEvents.length > 0) out.__unknownEvents = normalized.unknownEvents;
  if (normalized.degraded.length > 0) out.__degraded = normalized.degraded;
  return out;
}

function readHooksConfigFile(p: string, stat?: (path: string) => fs.Stats): HooksConfig | null {
  return readHooksConfigBundle(p, stat)?.config ?? null;
}

/** 剥掉派发侧盖上的派生字段,只留磁盘上那份声明(信任记录与门内比对必须用同一个口径) */
function stripDispatchStamps(entry: HookEntry): Record<string, unknown> {
  const all = entry as unknown as Record<string, unknown>;
  const { source: _s, sourceFolder: _f, ...raw } = all;
  void _s;
  void _f;
  return raw;
}

/**
 * 内容摘要的两个口径(A20)。放在配置层而不是信任层,有两个理由:
 *   ① 摘要取的是"配置长什么样",这本来就是 loadHooksConfig 的知识;trust.ts 只认
 *      不透明字符串(它连 HooksConfig 的类型都不该引,否则信任层要反过来懂配置格式)。
 *   ② 实测过的工程约束:`tests/hooks-trust-command.test.ts` 用 vi.mock 整模块替换
 *      trust.js(只给出它认识的那几个导出)。摘要函数住在 trust.js 时,任何走
 *      commands/hooks.ts → index.ts → trust.js 的调用都会撞上 "No export is defined on
 *      the mock" —— 既有测试一字未改就红。住在配置层则与被替换的模块无关。
 *
 * 规范化器只认一份实现(AGENTS「两处算同一 key 必须共用一份实现」):
 * `apps/cli/src/stream-tool-ledger.ts` 的 canonicalizeArgs(递归按 key 排序),
 * 消除"同一对象两种 JSON 串"造成的指纹分裂 —— 也就是"改了键序/缩进就误判过期"那一类。
 */

/** 摘要前缀带形态版本 + 算法名:改了"取哪些字段/怎么编码"必须 +1,否则新旧两套字节共用同一份登记表 */
const DIGEST_PREFIX = `v1-sha256-`

/** 单条声明摘要的聚合前缀:与整束摘要分域,使两者**不可能**产出同一个值(不靠注释提醒) */
const DECL_DIGEST_PREFIX = 'ihui-hook-decl-v1'

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/**
 * 「束」摘要 —— 覆盖的是**面**,不是取值:有哪几份来源文件、每个事件下有哪些钩子名字、
 * 以及事件数组之外的根级字段。单条钩子把命令改掉不该让整个目录掉信任(见
 * computeHookContentDigests 的两级说明),但"凭空多出一条钩子"必须让整批重确认 ——
 * 用户当初批准的是那份清单,清单变长不在授权范围内。
 */
export function digestOfHooksBundle(surface: unknown): string {
  return DIGEST_PREFIX + sha256(canonicalizeArgs(surface ?? {}));
}

/**
 * 单条钩子声明的摘要 —— 覆盖这条声明的**全部取值**。
 * `kind` 前缀让 command 形态与 webhook 形态不在同一命名空间比较:把一条 command 原地
 * 换成 webhook(或反之)是最需要重新确认的一次改动,而两者共用字段可能一字未动。
 * kind 由声明自身推出(webhook 有值即 webhook),不依赖任何外部登记。
 */
export function digestOfHookDeclaration(entry: unknown): string {
  const rec = (entry ?? {}) as Record<string, unknown>;
  const kind = typeof rec.webhook === 'string' && rec.webhook.length > 0 ? 'webhook' : 'command';
  const material = `${DECL_DIGEST_PREFIX}\u0000${kind}\u0000${canonicalizeArgs(entry ?? {})}`;
  return DIGEST_PREFIX + sha256(material);
}

/**
 * 算出「该目录下会派发的钩子」的内容摘要(束 + 逐条)。
 * `ihui hooks trust` 批准时与派发门判定时**都必须**走这一个函数 —— 两处各算一遍
 * (一侧喂磁盘原树、一侧喂合并结果)必然不同形,表现为永不收敛的 stale。
 *
 * 两级各管一类(缺任一级都会退化):
 *   - 束摘要管"清单与根级面":来源文件增删 / 某事件下多出一个钩子名字 / 根级字段变化
 *     → 整批掉信任,因为用户批的是那份清单。
 *   - 单条摘要管"这一条的取值":改一条命令 / URL / 匹配器 / 超时
 *     → **只有那一条**掉信任,其余照跑。只有束级时改一条会把全部钩子打回重批,
 *     用户被骚扰到无脑点"是",信任就退化成噪音。
 *
 * 单条摘要的登记表键 = 钩子 `name`,与既有的 `~/.ihui/disabled-hooks`(也按名字逐条管)
 * 同一身份口径:"这个目录里叫 X 的那条钩子"就是用户批准时看到的东西。代价如实登记:
 * 两个事件下各有一条同名钩子时,摘要表只留**先读到的**那条 —— 不会因此漏判,
 * 因为两条同名钩子的"面"(事件 × 名字身份)本来就不同,增删任一条都会先动束摘要。
 *
 * 只统计**工作区那一层**的配置文件(<dir>/.{ihui,claude,cursor}/hooks.json),
 * 不并入用户主目录的配置 —— 家目录配置派发时本就不查门(source==='user' 短路),
 * 把它并进摘要会让"改一条用户自己的全局钩子"把每个项目的信任一起打回重批。
 */
export function computeHookContentDigests(
  cwd: string = process.cwd(),
  stat?: (path: string) => fs.Stats,
): { bundleDigest: string; declarations: Record<string, string> } {
  const paths: string[] = [];
  if (process.env.IHUI_HOOKS_CONFIG) paths.push(process.env.IHUI_HOOKS_CONFIG);
  else for (const d of CONFIG_SOURCE_DIRS) paths.push(path.join(cwd, d, 'hooks.json'));
  const sources: string[] = [];
  const surface: string[] = [];
  const roots: Array<Record<string, unknown>> = [];
  const declarations: Record<string, string> = {};
  for (const p of paths) {
    const bundle = readHooksConfigBundle(p, stat);
    if (!bundle) continue;
    // 来源名取相对 cwd 的那一段(<.ihui|...>/hooks.json)或绝对路径本身(单源模式)——
    // 不含盘符前缀,所以"仓库搬家"不会因为路径字符串变化而额外掉信任(搬家本来就要重批目录)。
    const rel = path.relative(cwd, p);
    sources.push(rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel.split(path.sep).join('/') : p);
    // 事件数组之外的键(若有人往根上塞了 version/timeout 之类)整体计入束摘要
    const root: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(bundle.raw)) {
      if (!HOOK_EVENT_KEY_SET.has(k)) root[k] = v;
    }
    roots.push(root);
    for (const event of HOOK_EVENT_KEYS) {
      for (const entry of bundle.config[event] ?? []) {
        surface.push(`${event}:${entry.name}`);
        if (declarations[entry.name] === undefined) {
          declarations[entry.name] = digestOfHookDeclaration(stripDispatchStamps(entry));
        }
      }
    }
  }
  // 数组顺序 = 优先级顺序(高→低),与 loadHooksConfig 的读取方向一致 ⇒ 同一份磁盘内容
  // 在任何一次调用里算出的束摘要都相同(不存在"键序 / 读序"造成的假 stale)。
  const bundleDigest = digestOfHooksBundle({
    sources,
    surface: surface.slice().sort(),
    roots,
  });
  return { bundleDigest, declarations };
}

export function getHooksPath(): string {
  if (process.env.IHUI_HOOKS_CONFIG) return process.env.IHUI_HOOKS_CONFIG;
  return path.join(os.homedir(), '.ihui', 'hooks.json');
}

/**
 * 多源加载 hooks.json,按优先级深合并(高优先级覆盖低优先级)。
 * IHUI_HOOKS_CONFIG 环境变量设置时退化为单源(向后兼容)。
 * 每条钩子都会被盖上 `source` / `sourceFolder`(派发时判目录信任要用)。
 */
export function loadHooksConfig(cwd: string = process.cwd(), stat?: (path: string) => fs.Stats): HooksConfig {
  if (process.env.IHUI_HOOKS_CONFIG) {
    const p = process.env.IHUI_HOOKS_CONFIG;
    const parsed = readHooksConfigFile(p, stat);
    if (!parsed) return {};
    return stampConfigSource(parsed, classifyHooksSource(p, cwd), owningFolderOfConfig(p));
  }
  const paths = listHooksConfigPaths(cwd);
  let acc: HooksConfig = {};
  for (const p of [...paths].reverse()) {
    const parsed = readHooksConfigFile(p, stat);
    if (parsed) {
      acc = deepMergeHooks(acc, stampConfigSource(parsed, classifyHooksSource(p, cwd), owningFolderOfConfig(p)));
    }
  }
  return acc;
}

export function loadHooks(): HooksConfig {
  return loadHooksConfig();
}

/**
 * F-097:同一个工具在历史上可能有两个对外名字。`run_command` 是注册名,而 hooks.json 的
 * 文档示例与既有用户配置一直写 `matchTool: "bash"`;中央派发若只拿注册名去匹配,这些
 * 配置会静默失效。这里把同义名收敛成一组,匹配面同时看注册名与同义名(派发环境变量
 * 仍用 `toHookToolName` 归一成历史名字,保持既有钩子看到的值不变)。
 */
const HOOK_TOOL_NAME_GROUPS: readonly (readonly string[])[] = [['run_command', 'bash']];

/** 派发面使用的工具名:历史同义名归一(未登记的名字原样返回)。 */
export function toHookToolName(toolName: string): string {
  const group = HOOK_TOOL_NAME_GROUPS.find((names) => names.includes(toolName));
  return group?.[1] ?? toolName;
}

function candidateToolNames(toolName: string): readonly string[] {
  return HOOK_TOOL_NAME_GROUPS.find((names) => names.includes(toolName)) ?? [toolName];
}

function matchesTool(entry: HookEntry, toolName: string): boolean {
  const pattern = entry.matchTool;
  if (!pattern) return true;
  return candidateToolNames(toolName).some((name) => {
    try {
      return new RegExp(pattern).test(name);
    } catch {
      return pattern === name;
    }
  });
}

type WebhookResult =
  | { kind: 'response'; status: number; body: string }
  | { kind: 'error'; error: 'timeout' | 'network'; message: string };

/** 子进程脚本:用原生 fetch 发起 webhook,AbortController 控制超时,结果以 JSON 写到 stdout。
 *  通过 IHUI_WEBHOOK_CFG 环境变量传入配置,避免命令行转义。 */
const WEBHOOK_SCRIPT = `
const cfg = JSON.parse(process.env.IHUI_WEBHOOK_CFG || '{}');
const ctrl = new AbortController();
const timer = setTimeout(() => ctrl.abort(), cfg.timeout);
fetch(cfg.url, {
  method: cfg.method,
  headers: cfg.headers,
  body: cfg.body,
  signal: ctrl.signal,
}).then(async (r) => {
  const t = await r.text().catch(() => '');
  process.stdout.write(JSON.stringify({ kind: 'response', status: r.status, body: String(t).slice(0, 500) }));
}).catch((e) => {
  const name = (e && e.name) || '';
  const code = (e && e.code) || '';
  const isTimeout = name === 'TimeoutError' || name === 'AbortError' || code === 'ABORT_ERR';
  process.stdout.write(JSON.stringify({ kind: 'error', error: isTimeout ? 'timeout' : 'network', message: String((e && e.message) || e) }));
}).finally(() => clearTimeout(timer));
`;

function extractWebhookVars(env: Record<string, string>): Record<string, string> {
  return {
    event: env.IHUI_HOOK_TYPE ?? '',
    workspacePath: env.IHUI_WORKSPACE ?? '',
    sessionId: env.IHUI_SESSION_ID ?? '',
    toolName: env.IHUI_TOOL ?? '',
    toolArgs: env.IHUI_TOOL_INPUT ?? env.IHUI_TOOL_OUTPUT ?? '',
    prompt: env.IHUI_PROMPT ?? '',
    error: env.IHUI_ERROR ?? '',
    reason: env.IHUI_REASON ?? '',
    subagentId: env.IHUI_SUBAGENT_ID ?? '',
    subagentType: env.IHUI_SUBAGENT_TYPE ?? '',
    compactedTokensBefore: env.IHUI_COMPACTED_TOKENS_BEFORE ?? '',
    compactedTokensAfter: env.IHUI_COMPACTED_TOKENS_AFTER ?? '',
    notificationText: env.IHUI_NOTIFICATION_TEXT ?? '',
  };
}

/**
 * 中断来源哨兵判定:linkAbortSignal 的到时兜底以 `Error(HOOK_ABORT_TIMEOUT_REASON)` 为
 * abort reason,父级取消带父级原因(或无 reason 的裸 abort)。同一 signal 上两源共用,
 * 执行面据此把"纯超时"与"父级取消"分档 —— 拍板点名的同形拆分就落在这一格。
 */
function isHookTimeoutAbort(reason: unknown): boolean {
  return reason instanceof Error && reason.message === HOOK_ABORT_TIMEOUT_REASON;
}

/**
 * 取消/超时的杀进程出口(G-424 ② 异步执行面)。
 * child.kill() 只杀直接子进程:Windows shell 形态下孙进程可能残留并握住 stdio 管道,
 * 'close'(要求"进程退出 + 全部 stdio 关闭")就永远不来,Promise 悬挂。
 * 杀完随即 destroy 我侧管道,让 close 一定收敛 —— 局部收集到的 stdout/stderr 照常保留
 * (与 spawnSync 被杀时仍带回部分输出的旧观察面一致)。
 */
function killHookProcess(child: ChildProcess): void {
  try {
    child.kill();
  } catch {
    // 已退出/已死:目标状态本就是"收敛",不因杀失败改写后续分类
  }
  child.stdout?.destroy();
  child.stderr?.destroy();
}

/**
 * 中断标注:执行面在杀进程前盖的档位戳,close/error 据此分类。
 * 'none' = 自然退出;'timeout' = 时限到被杀;'cancel' = 父级取消被杀。
 */
type HookInterrupt = 'none' | 'timeout' | 'cancel';

async function runWebhookAsync(entry: HookEntry, env: Record<string, string>, signal?: AbortSignal): Promise<HookExecResult> {
  const timeout = entry.timeout ?? 10_000;
  const cfg = {
    url: entry.webhook,
    method: entry.method ?? 'POST',
    headers: entry.headers ?? {},
    body: entry.body ? buildWebhookBody(entry.body, extractWebhookVars(env)) : undefined,
    timeout,
  };
  return new Promise<HookExecResult>((resolve) => {
    let stdout = '';
    let settled = false;
    let interrupt: HookInterrupt = 'none';
    let forceTimer: NodeJS.Timeout | undefined;
    const finish = (r: HookExecResult): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (forceTimer !== undefined) clearTimeout(forceTimer);
      signal?.removeEventListener('abort', onAbort);
      resolve(r);
    };
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawn EBUSY
    // G-424 ②:异步 spawn 不再阻塞事件循环,取消/超时经 killHookProcess 真打断 mid-run。
    const child = spawn(process.execPath, ['-e', WEBHOOK_SCRIPT], {
      env: buildChildEnv(process.env, { ...env, IHUI_WEBHOOK_CFG: JSON.stringify(cfg) }).env,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.setEncoding('utf-8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
    });
    // 主杀机制:到时即杀(异步面不再有 spawnSync 原生 timeout,这颗定时器就是那个原生机制)。
    const timer = setTimeout(() => {
      markInterrupted('timeout');
    }, timeout);
    // 中断收口:盖档位 → 杀进程 → 武装强制收敛保险丝(close 迟到时按档位收场)。
    const markInterrupted = (kind: Exclude<HookInterrupt, 'none'>): void => {
      if (settled || interrupt !== 'none') return;
      interrupt = kind;
      killHookProcess(child);
      forceTimer = setTimeout(() => {
        finish(
          interrupt === 'cancel'
            ? { exitCode: 124, stdout: '', stderr: 'webhook 被父级取消信号打断', outcome: 'cancelled' }
            : { exitCode: 1, stdout: '', stderr: 'webhook 超时', outcome: 'timed-out' },
        );
      }, HOOK_KILL_GRACE_MS);
    };
    const onAbort = (): void => {
      markInterrupted(isHookTimeoutAbort(signal?.reason) ? 'timeout' : 'cancel');
    };
    if (signal !== undefined) {
      if (signal.aborted) onAbort();
      else signal.addEventListener('abort', onAbort, { once: true });
    }
    child.on('error', (err: Error) => {
      // 父级取消 ≠ 启动失败:不能折成 no-result(那会把"没跑到"与"被取消"重新折回同形)。
      if (interrupt === 'cancel') {
        finish({ exitCode: 124, stdout: '', stderr: 'webhook 被父级取消信号打断', outcome: 'cancelled' });
        return;
      }
      // 承载进程自己没起来 ⇒ "根本没跑到"。到时被杀(ETIMEDOUT 档)不在这支:close 据此收。
      finish({ exitCode: 1, stdout: '', stderr: `webhook 执行失败: ${err.message}`, outcome: 'no-result' });
    });
    child.on('close', (code: number | null) => {
      if (interrupt === 'cancel') {
        finish({ exitCode: 124, stdout: '', stderr: 'webhook 被父级取消信号打断', outcome: 'cancelled' });
        return;
      }
      if (code === null) {
        // 被杀时没写下退出码 ⇒ 超时杀(父级取消已在上支拦截)。
        finish({ exitCode: 1, stdout: '', stderr: 'webhook 超时', outcome: 'timed-out' });
        return;
      }
      const parsed = tryParseJson(stdout.trim());
      if (!isRecord(parsed)) {
        finish({ exitCode: 1, stdout: '', stderr: 'webhook 响应解析失败', outcome: 'no-result' });
        return;
      }
      const res = parsed as unknown as WebhookResult;
      if (res.kind === 'response') {
        if (res.status >= 200 && res.status < 300) {
          finish({ exitCode: 0, stdout: `webhook ${res.status}`, stderr: '', outcome: 'ran' });
          return;
        }
        finish({ exitCode: 1, stdout: '', stderr: `webhook 返回 ${res.status}`, outcome: 'ran' });
        return;
      }
      if (res.error === 'timeout') {
        finish({ exitCode: 1, stdout: '', stderr: 'webhook 超时', outcome: 'timed-out' });
        return;
      }
      finish({ exitCode: 1, stdout: '', stderr: res.message || 'webhook 网络错误', outcome: 'ran' });
    });
  });
}

/** IHUI_TRUST_WORKSPACE 放行只提示一次,免得每条钩子刷一行 */
let workspaceTrustWarned = false;
/** 已提示过的被跳过钩子(按 来源+名字 去重:同一钩子每次工具调用都跑,不能每次都刷) */
const announcedSkips = new Set<string>();

/** 提示走 stderr:不得占用钩子的 stdout/stderr 通道,那两条是钩子结果本身 */
function warnOnce(line: string): void {
  try {
    process.stderr.write(`${line}\n`);
  } catch {
    // 提示写不出去也不影响派发判定
  }
}

/**
 * 派发前的信任判定 —— 只挂在 runHookEntry 这一个执行收口点上。
 *
 * 为什么必须有:配置可以从**工作区**里加载(`loadHooksConfig` 读 `<cwd>/.{ihui,claude,cursor}/
 * hooks.json`),而 command 形态是经 shell 派生的子进程,默认会继承整个进程环境 ——
 * 若既没有信任门、环境又未过滤,clone 一个陌生仓库并在里面跑 CLI,仓库自带的命令就会带着全部 API key 执行。
 * trust.ts 里这道门早就写好了,只是从来没有被调用(第一轮修的正是这一格);
 * 环境侧由 `buildFilteredEnv(DEFAULT_BLOCKED_ENV_VARS)` 兜第二层(2026-09-28),两层各管一种误配。
 *
 * 第二轮补的是**另一半**:门只问"这个目录在不在清单里",所以一旦某个目录被信任过,
 * 之后往它的 hooks.json 里塞任何命令都不再问一次。这里因此把"现在这份内容"的两个摘要
 * (整束 + 本条声明)一起交给门,由它对着批准时登记的摘要比 —— 见 trust.ts 的第 4 道判据。
 * 摘要在这里现算而不是在 loadHooksConfig 里盖戳:同一份 loadHooksConfig 的输出对象会被
 * deepMergeHooks 逐条 `{...e}` 复制,给每个字段配一份"必须原样穿过合并"的派生值等于多一条
 * 会漂移的路径;而磁盘原树是稳定的单一真相。
 *
 * @returns 跳过原因文案;null = 允许执行
 */
export function hookTrustSkipReason(entry: HookEntry, trustFileText?: string): string | null {
  // 用户主目录里的配置:行为与接线前完全一致(不查门)
  if (entry.source === 'user') return null;
  // 未盖章的条目按 project 处理 —— "来源不明"不构成免检通道。
  // 判定用来源目录而不是 process.cwd():IHUI_HOOKS_CONFIG 可以把配置指到任意目录。
  const folder = entry.sourceFolder ?? process.cwd();
  const { bundleDigest, declarations } = computeHookContentDigests(folder);
  const gate = gateHook(
    {
      name: entry.name,
      bundleDigest,
      // 本条声明不在磁盘束里(程序内自造的钩子)时不传单条摘要 → 门只比束摘要。
      hookName: declarations[entry.name] === undefined ? undefined : entry.name,
      declarationDigest: declarations[entry.name],
    },
    folder,
    trustFileText,
  );
  if (gate.allowed) return null;
  // IHUI_TRUST_WORKSPACE=1 = 非交互场景(CI / 脚本 / 无 TTY)的显式出口。
  // **只免"目录信任"**:免到内容这一层就等于本票没修(一个环境变量把"新塞进来的命令"
  // 也一起放行)。也不免 disabled-hooks:后者是用户逐条关掉的开关,
  // 一个环境变量不该把它复活。
  if (gate.reason === 'folder-not-trusted' && process.env.IHUI_TRUST_WORKSPACE === '1') {
    if (!workspaceTrustWarned) {
      workspaceTrustWarned = true;
      warnOnce(`⚠ IHUI_TRUST_WORKSPACE=1 已生效:本项目会话内的项目钩子一律按"已信任"执行(首个来源目录 ${folder})`);
    }
    return null;
  }
  return gate.detail ?? `hook "${entry.name}" 未通过信任门控`;
}

async function runHookEntry(
  entry: HookEntry,
  env: Record<string, string>,
  signal?: AbortSignal,
): Promise<HookExecResult> {
  // 两种形态过**同一道**门:判据只写一份。webhook 的外泄面不比 command 小 ——
  // IHUI_TOOL_INPUT / IHUI_TOOL_OUTPUT 会被原样 POST 到配置里的外部 URL
  // (见 extractWebhookVars 的 toolArgs),等价于"把工具输入输出发给外人"。
  // 上一版只在 command 分支查门,所以 clone 陌生仓库 + 仓库自带 webhook 钩子
  // 仍然会在无人知晓的情况下把会话内容送到外部地址。
  //
  // 先短路"两者皆空"的条目:它没有任何外部副作用,不值得为它查门。但它也不再算
  // "成功"—— 没有任何东西被执行过却回报 exit 0,正是本票要拆的"没跑到被折成完成"
  // 的一格;exitCode 保持 0(不阻断的行为逐字不变),outcome 如实给 no-result。
  if (!entry.webhook && !entry.command) {
    return {
      exitCode: 0,
      stdout: '',
      stderr: '钩子条目没有 command/webhook 载体(什么都没执行)',
      outcome: 'no-result',
    };
  }
  // 取消先于一切外部副作用(信任门/子进程):父级已取消就不再派发(G-424 拍板
  // "取消打断")。exitCode 0 ⇒ 不会触发 blockOnError 的阻断语义;精确档由事件层报。
  if (signal?.aborted) {
    return {
      exitCode: 0,
      stdout: '',
      stderr: '父级取消信号已到,钩子未执行',
      outcome: 'cancelled',
    };
  }
  const skipReason = hookTrustSkipReason(entry);
  if (skipReason) {
    // 跳过 ≠ 失败:exitCode 必须给 0。返回非 0 会让 blockOnError 的钩子反过来
    // 阻断工具调用,用户看到的是"我的工具坏了",而不是真实原因"这个目录没被信任"。
    // (拆终态前这一格在外部与"成功"完全同形 —— 现在它是 skipped,可被机器判出。)
    const key = `${entry.source ?? 'unstamped'}::${entry.name}`;
    if (!announcedSkips.has(key)) {
      announcedSkips.add(key);
      warnOnce(`⚠ 已跳过钩子 "${entry.name}":${skipReason}`);
    }
    return { exitCode: 0, stdout: '', stderr: skipReason, outcome: 'skipped' };
  }
  if (entry.webhook) {
    return runWebhookAsync(entry, env, signal);
  }
  return runCommandHookAsync(entry, env, signal);
}

/**
 * command 形态的**异步**执行面(G-424 ②,2026-10-07 拍板"取消打断"):spawn 不再阻塞
 * 事件循环,取消与超时经 killHookProcess 真正打断 mid-run —— 旧 spawnSync 面上
 * "mid-run 打断是物理限制"的注释随本次改造作废。
 * 分类判据与 spawnSync 时代的观察面逐格对齐:
 *  - 自然退出(close + code 非 null)⇒ ran,退出码照抄;
 *  - 被杀且没写下退出码(code === null):盖了 'cancel' 档 ⇒ cancelled(事件层精确档),
 *    否则 ⇒ timed-out(取消优先于超时,与旧面的收尾边界口径一致);
 *  - spawn 层面没起来(error)⇒ no-result;盖了 'cancel' 档 ⇒ cancelled。
 */
async function runCommandHookAsync(
  entry: HookEntry,
  env: Record<string, string>,
  signal?: AbortSignal,
): Promise<HookExecResult> {
  return new Promise<HookExecResult>((resolve) => {
    let stdout = '';
    let stderr = '';
    let settled = false;
    let interrupt: HookInterrupt = 'none';
    let forceTimer: NodeJS.Timeout | undefined;
    const finish = (r: HookExecResult): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (forceTimer !== undefined) clearTimeout(forceTimer);
      signal?.removeEventListener('abort', onAbort);
      resolve(r);
    };
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawn EBUSY
    const child = spawn(entry.command!, {
      shell: true,
      env: buildChildEnv(process.env, env).env,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    child.stdout.setEncoding('utf-8');
    child.stderr.setEncoding('utf-8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
    });
    // 主杀机制:entry.timeout 到点即杀(接替 spawnSync 的原生 timeout,行为逐格同形)。
    const timer = setTimeout(() => {
      markInterrupted('timeout');
    }, entry.timeout ?? 10_000);
    // 中断收口:盖档位 → 杀进程 → 武装强制收敛保险丝(close 迟到时按档位收场)。
    const markInterrupted = (kind: Exclude<HookInterrupt, 'none'>): void => {
      if (settled || interrupt !== 'none') return;
      interrupt = kind;
      killHookProcess(child);
      forceTimer = setTimeout(() => {
        finish(
          interrupt === 'cancel'
            ? {
                exitCode: 124,
                stdout: stdout.trim(),
                stderr: stderr.trim() !== '' ? stderr.trim() : '钩子被父级取消信号打断',
                outcome: 'cancelled',
              }
            : { exitCode: 124, stdout: stdout.trim(), stderr: stderr.trim(), outcome: 'timed-out' },
        );
      }, HOOK_KILL_GRACE_MS);
    };
    const onAbort = (): void => {
      markInterrupted(isHookTimeoutAbort(signal?.reason) ? 'timeout' : 'cancel');
    };
    // G-424:父级取消 ∪ 兜底时限合成信号(linkAbortSignal);主杀由本执行面的时限定时器承担。
    if (signal !== undefined) {
      if (signal.aborted) onAbort();
      else signal.addEventListener('abort', onAbort, { once: true });
    }
    child.on('error', (err: Error) => {
      // 父级取消 ≠ 启动失败:不能折成 no-result。
      if (interrupt === 'cancel') {
        finish({
          exitCode: 124,
          stdout: stdout.trim(),
          stderr: '钩子被父级取消信号打断',
          outcome: 'cancelled',
        });
        return;
      }
      // spawn 层面就没起来(ENOENT/EPERM 这类)⇒ 钩子脚本从未执行,"未取到结果"。
      finish({ exitCode: 1, stdout: '', stderr: `钩子子进程启动失败: ${err.message}`, outcome: 'no-result' });
    });
    child.on('close', (code: number | null) => {
      if (interrupt === 'cancel') {
        finish({
          exitCode: 124,
          stdout: stdout.trim(),
          stderr: stderr.trim() !== '' ? stderr.trim() : '钩子在写下退出码前被父级取消信号打断',
          outcome: 'cancelled',
        });
        return;
      }
      // code === null ⇒ 进程在写下退出码之前被杀(本执行面的超时杀 / 外部杀),
      // 124 的既有映射逐字保留。
      if (code === null) {
        finish({ exitCode: 124, stdout: stdout.trim(), stderr: stderr.trim(), outcome: 'timed-out' });
        return;
      }
      finish({ exitCode: code, stdout: stdout.trim(), stderr: stderr.trim(), outcome: 'ran' });
    });
  });
}

// ============================================================================
// 宿主身份核验(T12 缺口对撞表 #6 未落地半格,2026-11-01 补)
//
// 对照件(qoder-context-hook.exe)开工前核验宿主身份:env QODER_SEARCH_HOST_PID /
// QODER_PRODUCT_ID + run/hosts 宿主登记表,判不出即 INVALID_HOST_PID /
// INVALID_PRODUCT_ID 拒绝干活。本仓对应格:dispatchHookEntry 是唯一派发收口,
// 在此核验"发起派发的宿主进程"身份,**deny-by-default**:核验判不出 ⇒ 拒绝派发
// 并给具名错误(HOST_IDENTITY_UNVERIFIED),绝不静默放行。
//
// 身份源全部真实可得,不虚构:
//  - 宿主 PID:登记口 registerHookHostIdentity(形态对齐 setHookRewakeQueue 的宿主
//    接线口);未显式登记时按"当前进程即宿主"自登记(process.pid 真实可得)。
//    仓内既有同型先例:tools/mcp-oauth.ts:836(锁文件 pid 与 process.pid 比对)、
//    plugins/cache.ts:602/:817(ownerPid 登记-比对)。
//  - 进程存活:process.kill(pid, 0)(signal 0 只测存在性,不发信号)。
//  - 产品身份:本 CLI 的包名 ihui-cli(apps/cli/package.json name)钉为本仓钩子宿主
//    的唯一合法产品身份常量,登记值必须与之匹配。
//
// 与既有超时(linkAbortSignal + 主杀定时器)、崩溃隔离(killHookProcess)、事件层
// 投影正交:只新增"派发前的一道门",不改它们的任何路径。核验通过后才把宿主身份
// stamp 进钩子子进程 env(IHUI_HOST_PID / IHUI_HOST_PRODUCT,对照件
// QODER_SEARCH_HOST_PID / QODER_PRODUCT_ID 的对应物),钩子脚本可据此核验自己的宿主。
// ============================================================================

/** 本仓钩子宿主的唯一合法产品身份(= apps/cli/package.json 的 name,现读钉死)。 */
export const HOOK_HOST_PRODUCT_ID = 'ihui-cli';

/** 宿主身份核验失败的具名错误码(stderr/feedback 面可机判,不依赖语言包)。 */
export const HOOK_HOST_IDENTITY_ERROR = 'HOST_IDENTITY_UNVERIFIED';

/** 应急出口 env(命名对齐 IHUI_TRUST_WORKSPACE=1 的显式开关风格)。设为 '1' 时跳过核验。 */
export const HOOK_SKIP_HOST_IDENTITY_ENV = 'IHUI_HOOK_SKIP_HOST_IDENTITY';

/** 宿主身份登记(唯一写点 = registerHookHostIdentity)。 */
export interface HookHostIdentity {
  /** 宿主进程 PID */
  pid: number;
  /** 产品身份(必须等于 HOOK_HOST_PRODUCT_ID) */
  productId: string;
}

/** 当前登记(null = 未显式登记,核验时按"当前进程即宿主"取基线身份)。 */
let registeredHookHostIdentity: HookHostIdentity | null = null;

/**
 * 宿主身份登记口:宿主入口(CLI 会话装配处,接线属第二笔,与 setHookRewakeQueue
 * 同一形态)显式登记自己的身份;重复登记以最后一次为准。
 * 未登记时本模块按"当前进程即宿主"自登记 —— 自登记只解决"身份从哪来",
 * **不构成免检通道**:登记后的存活/匹配判据照跑(见 verifyHookHostIdentity)。
 */
export function registerHookHostIdentity(host: HookHostIdentity): void {
  registeredHookHostIdentity = { ...host };
}

/** 自登记基线:派发进程自己就是宿主(pid 与产品身份都是真实可得的事实)。 */
function selfRegisterHookHostIdentity(): HookHostIdentity {
  return { pid: process.pid, productId: HOOK_HOST_PRODUCT_ID };
}

/**
 * 进程存活探测(signal 0 只测存在性)。三态:true=存在(含无权限杀但存在的 EPERM);
 * false=不存在(ESRCH);null=判不出(其他错误)—— deny-by-default 下"判不出"与
 * "死"同归拒绝,但理由分列,不冒充。
 */
function isProcessAlive(pid: number): boolean | null {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException | undefined)?.code;
    if (code === 'ESRCH') return false;
    if (code === 'EPERM') return true;
    return null;
  }
}

/** 核验结论:ok=放行(附已核验身份);fail=拒绝(附机判理由)。 */
type HostIdentityVerdict =
  | { ok: true; identity: HookHostIdentity }
  | { ok: false; reason: string };

/**
 * 宿主身份核验的**唯一**判据(dispatchHookEntry 单点调用)。判据三条,任一不过即拒:
 *  1. PID 形状合法(正整数)—— 形状都判不出 ⇒ 拒;
 *  2. 登记的宿主进程仍存活 —— 死 ⇒ 拒,判不出 ⇒ 拒;
 *  3. 产品身份匹配(= HOOK_HOST_PRODUCT_ID)—— 不匹配 ⇒ 拒。
 */
function verifyHookHostIdentity(): HostIdentityVerdict {
  const identity = registeredHookHostIdentity ?? selfRegisterHookHostIdentity();
  if (!Number.isInteger(identity.pid) || identity.pid <= 0) {
    return { ok: false, reason: 'host-pid-invalid' };
  }
  const alive = isProcessAlive(identity.pid);
  if (alive === false) return { ok: false, reason: `host-process-dead (pid=${identity.pid})` };
  if (alive === null) {
    return { ok: false, reason: `host-process-unverifiable (pid=${identity.pid})` };
  }
  if (identity.productId !== HOOK_HOST_PRODUCT_ID) {
    return { ok: false, reason: `host-product-mismatch (got ${identity.productId})` };
  }
  return { ok: true, identity };
}

/** escape 审计只落一次(与 workspaceTrustWarned 同纪律,不每条刷屏)。 */
let skipHostIdentityWarned = false;

/** dispatchHookEntry 的产出:执行观察 + 旧终态层投影 + 事件层精确档。 */
interface DispatchedHook {
  result: HookExecResult;
  /** 旧终态层(cancelled 投影为 result_unknown)—— 呈现侧完成判定继续走这一层 */
  state: HookTerminalState;
  /** 事件层精确档(cancelled → 'Cancelled') */
  outcome: HookRunOutcome;
}

/**
 * 单条钩子的**派发收口**(G-424):started 事件 → 执行 → 终态分类 → terminal 事件。
 * 全部 run* 入口(pre/postToolCall、sessionStart/End、runHook)都只经这一个函数派发,
 * "每条派发的钩子恰好一对 started/terminal"由结构保证,不靠各调用点自觉。
 *
 * parentSignal 非空时经 linkAbortSignal 并入本条时限(父级取消 ∪ 兜底时限),用毕立即
 * dispose;主杀机制是执行面自己的时限定时器(到时即杀),link 到时只兜底(HOOK_ABORT_BACKSTOP_MS)。
 * matchTool 过滤掉的条目**不算派发**:不执行也不发事件 —— 事件流计的就是真跑过的钩子。
 */
async function dispatchHookEntry(
  hookEvent: string,
  entry: HookEntry,
  env: Record<string, string>,
  blockOnError: boolean,
  parentSignal?: AbortSignal,
): Promise<DispatchedHook> {
  emitHookRunEvent({ type: 'started', hookEvent, hook: entry.name });
  // 宿主身份核验(先于 link 与一切外部副作用:不探活、不 spawn、不 fetch)。
  //  - 应急出口 IHUI_HOOK_SKIP_HOST_IDENTITY=1:显式跳过核验,落一次 stderr 审计,
  //    不静默(与 IHUI_TRUST_WORKSPACE=1 的"只免一道门"纪律同格);
  //  - 默认路径核验生效;拒绝 ⇒ 具名错误 + skipped 档。exitCode 恒 0 ⇒ 不改写既有
  //    阻断语义(与信任门 skipped 同形:没执行 ≠ 阻断工具调用);stderr 具名
  //    HOST_IDENTITY_UNVERIFIED,经调用方 feedbackForEntry 自动进 feedback,不静默。
  let hostIdentity: HookHostIdentity;
  if (process.env[HOOK_SKIP_HOST_IDENTITY_ENV] === '1') {
    if (!skipHostIdentityWarned) {
      skipHostIdentityWarned = true;
      warnOnce('⚠ IHUI_HOOK_SKIP_HOST_IDENTITY=1 已生效:钩子派发的宿主身份核验已跳过(应急出口,不建议常开)');
    }
    hostIdentity = registeredHookHostIdentity ?? selfRegisterHookHostIdentity();
  } else {
    const verdict = verifyHookHostIdentity();
    if (!verdict.ok) {
      const stderr =
        `${HOOK_HOST_IDENTITY_ERROR}: ${verdict.reason} — ` +
        `hook "${entry.name}" not dispatched (host identity unverifiable, deny-by-default)`;
      const result: HookExecResult = { exitCode: 0, stdout: '', stderr, outcome: 'skipped' };
      // 终态与事件层照常走唯一分类出口(skipped / Skipped),started/terminal 成对
      // 的派发不变式在此路径同样成立。
      const state = classifyHookTerminal(result.outcome, result.exitCode, blockOnError);
      const outcome = runOutcomeOfExec(result, blockOnError);
      emitHookRunEvent({ type: 'terminal', hookEvent, hook: entry.name, outcome, exitCode: result.exitCode });
      return { result, state, outcome };
    }
    hostIdentity = verdict.identity;
  }
  // 产品形态闸(goal-b49 Y3,2026-11-05):形态表里关掉/未登记的「本机钩子派发面」⇒ 本形态不派发。
  // 与宿主身份核验同形:deny-by-default + 具名错误码 + skipped 档(exitCode 0 ⇒ 不改写既有阻断语义)。
  // 失效方向(§0.10):关档与未登记都**出声**(点名形态 · 能力),细节随本条结果进 feedback 面,
  // 绝不静默放行,也绝不静默拒绝(§0.3:没判 ≠ 判过)。
  const formGate = gateProductFormCapability('localHooks');
  if (formGate.state !== 'enabled') {
    const code =
      formGate.state === 'disabled'
        ? PRODUCT_FORM_CAPABILITY_OFF
        : PRODUCT_FORM_CAPABILITY_UNJUDGED;
    const stderr =
      `${code}: ${formGate.reason} — hook "${entry.name}" (event ${hookEvent}) not dispatched ` +
      `(product-form capability gate, deny-by-default)`;
    // 同一(形态 × 能力)只出声一次;本条细节走 result.stderr → feedback 面。
    announceProductFormGate(formGate, 'hooks');
    const result: HookExecResult = { exitCode: 0, stdout: '', stderr, outcome: 'skipped' };
    const state = classifyHookTerminal(result.outcome, result.exitCode, blockOnError);
    const outcome = runOutcomeOfExec(result, blockOnError);
    emitHookRunEvent({
      type: 'terminal',
      hookEvent,
      hook: entry.name,
      outcome,
      exitCode: result.exitCode,
    });
    return { result, state, outcome };
  }
  // 核验通过后才把宿主身份 stamp 进钩子子进程 env(钩子侧可据此核验自己的宿主)。
  // 复制 env:调用方在循环间共享同一 env 对象,不得被派发侧污染。
  const stampedEnv: Record<string, string> = {
    ...env,
    IHUI_HOST_PID: String(hostIdentity.pid),
    IHUI_HOST_PRODUCT: hostIdentity.productId,
  };
  const link =
    parentSignal === undefined
      ? undefined
      : linkAbortSignal(parentSignal, (entry.timeout ?? 10_000) + HOOK_ABORT_BACKSTOP_MS);
  let result: HookExecResult;
  try {
    result = await runHookEntry(entry, stampedEnv, link?.signal);
  } finally {
    link?.dispose();
  }
  const state = classifyHookTerminal(result.outcome, result.exitCode, blockOnError);
  const outcome = runOutcomeOfExec(result, blockOnError);
  emitHookRunEvent({
    type: 'terminal',
    hookEvent,
    hook: entry.name,
    outcome,
    exitCode: result.exitCode,
  });
  return { result, state, outcome };
}

// ============================================================================
// 后台派发与回灌唤醒腿(2026-10-31 补,对齐上游 async / asyncRewake)
//
// 与对照程序的差一格(本仓的"超越轴",不是抄):上游让 async 直接吞掉阻断能力;这里
// 把"声明了阻断的钩子"挡在 async 之外 —— 一个标记不得把 preToolCall 的拦截悄悄废掉。
// 唤醒腿复用既有原语,不新开队列(§0.6):
//   - 载体 = `prompt-queue.ts` 通知组的 `'task-notification'`(它是**唯一**能被运行中回合
//     inline 吸收的两档之一,见该文件 isInlineableKind),宿主把**会话那份** PromptQueue
//     经 `setHookRewakeQueue` 交进来即可,本模块不自建队列实例;
//   - 结算纪律 = `tools/background-registry.ts` 的 `notifySettled`:claim 先行、一次派发
//     恰好一次播报、播报出口不可用时**留痕 + 计数**而不是静默丢(那文件已 import 本模块,
//     运行时不反向 import 它 —— 形态对齐,依赖不成环)。
// ============================================================================

/** async 条目对本轮**唯一**的诚实说明(ASCII 机器码,与 hook-state:* 同族,不进语言包)。 */
export const HOOK_ASYNC_DEFER_NOTE =
  'async hook dispatched to background; no terminal result this turn (hook-state:result-unknown-not-complete, this is NOT "complete"); exit 2 will be rewoken via prompt-queue kind=task-notification';

/** 一条 async 钩子转后台时,本轮 feedback 面唯一该留的那一行。 */
function hookAsyncDeferralLine(event: string, entry: HookEntry): string {
  return buildHookFeedback({
    event,
    hookName: entry.name,
    state: 'result_unknown',
    note: HOOK_ASYNC_DEFER_NOTE,
  });
}

/** 已登记但尚未收口的后台派发(测试与退出前 drain 用;每条自摘自己)。 */
const pendingAsyncHookRuns = new Set<Promise<void>>();
/** async 与阻断声明冲突时只点名一次(与 announcedSkips 同一条去重纪律,不每轮刷屏)。 */
const announcedAsyncConflicts = new Set<string>();

/**
 * 本条钩子是否"转后台"派发 —— 六个批处理循环共用的**唯一**判据(不在调用点各判一遍)。
 * 判据两条:① 声明了 `async: true`;② 生效的 `blockOnError` 为 false。
 * ②不成立时不改写 async 意图而是**照同步跑**并点名:阻断声明是用户要的安全面,
 * 一个性能标记不得把它降级(§0.10:失效方向恒为"多要一次定向说明")。
 */
function defersToBackground(entry: HookEntry, blockOnError: boolean): boolean {
  if (entry.async !== true) return false;
  if (!blockOnError) return true;
  const key = `${entry.source ?? 'unstamped'}::${entry.name}`;
  if (!announcedAsyncConflicts.has(key)) {
    announcedAsyncConflicts.add(key);
    warnOnce(
      `⚠ [hooks] async ignored: hook "${entry.name}" declares async together with blocking ` +
        `(effective blockOnError=${String(entry.blockOnError)}) — running it synchronously; an async flag must ` +
        `not downgrade the block gate. For "do not block the turn + wake on exit 2" set blockOnError:false`,
    );
  }
  return false;
}

/** 登记一次后台派发:内部收口、自摘账、抛错只喊不传导(它已经不在主流程链上了)。 */
function scheduleAsyncHookDispatch(
  hookEvent: string,
  entry: HookEntry,
  env: Record<string, string>,
  blockOnError: boolean,
  parentSignal?: AbortSignal,
): void {
  const tracked: Promise<void> = runAsyncHookDispatch(hookEvent, entry, env, blockOnError, parentSignal)
    .catch((err: unknown) => {
      const note = err instanceof Error ? err.message : String(err);
      warnOnce(
        `⚠ [hooks] async hook "${entry.name}" (${hookEvent}) crashed while settling in background` +
          ` — hook-state:result-unknown-not-complete: ${note}`,
      );
    })
    .finally(() => {
      pendingAsyncHookRuns.delete(tracked);
    });
  pendingAsyncHookRuns.add(tracked);
}

/**
 * 后台派发的一条完整生命周期:仍经 `dispatchHookEntry` 这**同一个**收口点(所以
 * "每条派发的钩子恰好一对 started/terminal"的事件不变式对 async 同样成立),收口后:
 *  - exit 2 ⇒ 回灌唤醒模型(一次派发只醒一次);
 *  - 其余非成功终态 ⇒ 只落 stderr 审计行,不叫醒模型("钩子坏了"不得折成一次唤醒);
 *  - 成功且静默 ⇒ 不出声(async 成功钩子的 stdout 没有本轮通道可挂,与同步面的
 *    additionalContext 是两条路,不冒充)。
 */
async function runAsyncHookDispatch(
  hookEvent: string,
  entry: HookEntry,
  env: Record<string, string>,
  blockOnError: boolean,
  parentSignal?: AbortSignal,
): Promise<void> {
  const dispatched = await dispatchHookEntry(hookEvent, entry, env, blockOnError, parentSignal);
  if (dispatched.result.exitCode === 2) {
    emitHookRewake(hookEvent, entry, dispatched.result, dispatched.state);
    return;
  }
  if (dispatched.state !== 'succeeded') {
    warnOnce(
      `⚠ [hooks] async hook "${entry.name}" (${hookEvent}) settled as ` +
        `${describeHookTerminal(dispatched.state)} — model NOT rewoken (only exit 2 rewakes):` +
        ` ${feedbackForEntry(hookEvent, entry, dispatched.state, dispatched.result)}`,
    );
  }
}

/** 回灌唤醒的入队契约:结构上就是 PromptQueue.enqueue 的那一格(见下方编译期锁)。 */
export interface HookRewakeQueueLike {
  enqueue(prompt: string, kind: 'task-notification'): unknown;
}

/** 唤醒用的队列档位(与 prompt-queue.ts 的通知组同值;改名当场 tsc 红)。 */
export const HOOK_REWAKE_QUEUE_KIND = 'task-notification' as const;

/** 唤醒条目前缀(机器码,与 HOOK_FEEDBACK_LINE_PREFIX 同纪律,不依赖语言包)。 */
export const HOOK_REWAKE_LINE_PREFIX = 'hook-rewake v1';

/**
 * 编译期锁:真 PromptQueue 必须满足本契约(证明复用的是现成队列,不是本模块自立的一个
 * "看起来一样"的接口);同时钉住 `'task-notification'` 仍是 PromptQueueKind 的合法值域成员。
 * 锁的标签一律 ASCII:门 70 判的是**代码行**里的中文,类型标签也是代码行(注释才免检)。
 */
const _promptQueueSatisfiesRewakeContract: PromptQueue extends HookRewakeQueueLike
  ? true
  : { 'rewake leg broken: PromptQueue no longer satisfies HookRewakeQueueLike - do NOT build a second queue': never } = true;
const _rewakeQueueKindIsPromptQueueKind: PromptQueueKind = HOOK_REWAKE_QUEUE_KIND;
void _promptQueueSatisfiesRewakeContract;
void _rewakeQueueKindIsPromptQueueKind;

/** 当前接线到的唤醒队列(null = 未接线;唯一写点 = `setHookRewakeQueue`)。 */
let hookRewakeQueue: HookRewakeQueueLike | null = null;

/**
 * 宿主接线口:把**会话已有**的 PromptQueue 交进来(REPL/agent 的 state.promptQueue 那一枚)。
 * 传 `null` = 撤线,回灌改走 stderr 审计行 + 计数,绝不静默丢。
 * 接线点本身在 `commands/repl.ts` / `commands/agent.ts`,不在本模块独占范围内 ⇒ 见交付报告。
 */
export function setHookRewakeQueue(queue: HookRewakeQueueLike | null): void {
  hookRewakeQueue = queue;
}

/** 现读当前是否已接线(null = 未接线,唤醒只会落 stderr)。 */
export function getHookRewakeQueue(): HookRewakeQueueLike | null {
  return hookRewakeQueue;
}

/** 唤醒面计数(诚实性出口:未接线不得被读成"没有要唤醒的事")。 */
export interface HookRewakeStats {
  /** 成功入队的条数 */
  enqueued: number;
  /** 未接线而被改道 stderr 审计的条数 */
  droppedNoQueue: number;
  /** enqueue 自身抛错(空正文等)的条数 */
  rejected: number;
}

const rewakeStats: HookRewakeStats = { enqueued: 0, droppedNoQueue: 0, rejected: 0 };

/** 现读唤醒面计数(返回副本,不给内部对象)。 */
export function getHookRewakeStats(): HookRewakeStats {
  return { ...rewakeStats };
}

/** 一条 async 派发的回灌正文:头部机器码行 + 正文(两条都过唯一成形出口)。 */
function buildHookRewakePrompt(
  hookEvent: string,
  entry: HookEntry,
  r: HookExecResult,
  state: HookTerminalState,
): string {
  const summary = redactThenClip(
    entry.rewakeSummary ?? `${HOOK_REWAKE_LINE_PREFIX} ${entry.name} blocked with exit 2 during ${hookEvent}`,
  );
  const body = redactThenClip(entry.rewakeMessage ?? r.stderr ?? '');
  const head =
    `${HOOK_REWAKE_LINE_PREFIX} | hook=${redactThenClip(entry.name)} | event=${redactThenClip(hookEvent)}` +
    ` | exit=${r.exitCode} | state=${state} | origin=${HOOK_FEEDBACK_UNTRUSTED_ORIGIN}` +
    ` | queue-kind=${HOOK_REWAKE_QUEUE_KIND}`;
  return body === '' ? `${head}\n${summary}` : `${head}\n${summary}\n${body}`;
}

/**
 * 回灌唤醒的唯一发射点:一次调用恰好入队一次(claim 先行)。
 * 未接线 ⇒ 走 stderr 审计行 + `droppedNoQueue`,并在行里写清"没进队列"这件事本身 ——
 * 静默丢弃就是下一次"没人知道丢过什么"(与 background-registry 的 stale_branch_dropped 同型)。
 */
function emitHookRewake(
  hookEvent: string,
  entry: HookEntry,
  r: HookExecResult,
  state: HookTerminalState,
): void {
  const prompt = buildHookRewakePrompt(hookEvent, entry, r, state);
  const queue = hookRewakeQueue;
  if (queue === null) {
    rewakeStats.droppedNoQueue += 1;
    warnOnce(
      `⚠ [hooks] rewake NOT enqueued (kind=${HOOK_REWAKE_QUEUE_KIND}): no queue registered —` +
        ` call setHookRewakeQueue(state.promptQueue) to wire the wake-up leg.` +
        ` hook="${entry.name}" event=${hookEvent} exit 2 notice fell to this audit line, model NOT rewoken:\n${prompt}`,
    );
    return;
  }
  try {
    queue.enqueue(prompt, HOOK_REWAKE_QUEUE_KIND);
    rewakeStats.enqueued += 1;
  } catch (err) {
    rewakeStats.rejected += 1;
    const note = err instanceof Error ? err.message : String(err);
    warnOnce(`⚠ [hooks] rewake enqueue rejected (kind=${HOOK_REWAKE_QUEUE_KIND}, hook="${entry.name}"):${note}`);
  }
}

/** 等待全部在飞后台派发收口(测试与"退出前 drain"用;超时不抛,只报还剩几条)。 */
export async function awaitPendingAsyncHooks(timeoutMs = 10_000): Promise<{ settled: boolean; remaining: number }> {
  const deadline = Date.now() + timeoutMs;
  while (pendingAsyncHookRuns.size > 0 && Date.now() < deadline) {
    await Promise.allSettled([...pendingAsyncHookRuns]);
  }
  return { settled: pendingAsyncHookRuns.size === 0, remaining: pendingAsyncHookRuns.size };
}

/** 现读在飞后台派发条数。 */
export function pendingAsyncHookCount(): number {
  return pendingAsyncHookRuns.size;
}

/** 测试通道:计数归零 + 撤线(生产代码不调;与 background-registry 的 setTerminalNoticeSink 同格)。 */
function resetHookRewakeState(): void {
  rewakeStats.enqueued = 0;
  rewakeStats.droppedNoQueue = 0;
  rewakeStats.rejected = 0;
  hookRewakeQueue = null;
  announcedAsyncConflicts.clear();
}

/** 测试通道:撤宿主身份登记与 escape 审计标记(生产代码不调;与 resetHookRewakeState 同格)。 */
function resetHookHostIdentity(): void {
  registeredHookHostIdentity = null;
  skipHostIdentityWarned = false;
}

export const __test__ = {
  /** 本轮 async 派发该留的 feedback 行(判据与循环内共用一份实现) */
  hookAsyncDeferralLine,
  defersToBackground,
  buildHookRewakePrompt,
  awaitPendingAsyncHooks,
  pendingAsyncHookCount,
  resetHookRewakeState,
  resetHookHostIdentity,
  getHookRewakeStats,
  /** 事件载荷 → 环境变量的唯一映射(用例直接问它,不在测试里抄第二份判据,§22c) */
  buildHookEnv,
};

/** 钩子文本(阻断 reason 与回传 feedback 共用的**唯一**上限常量,上一票立的原样保留)。 */
export const HOOK_REASON_MAX_CHARS = 4000

/**
 * 钩子文本进任何外部面(TUI / 模型上下文 / 日志)前的**唯一**成形出口:
 * 脱敏(redactCrashText)→ 中和宿主保留标签(neutralizeBoundaries)→ 按码点截断
 * (HOOK_REASON_MAX_CHARS,超长留 `[已截断 N 个码点]`)。
 * 顺序固定不可翻转:先截后盖会把凭据切成半截、形状不再成立(§5e/守门 144 原话);
 * 截断必须留痕 —— 静默变短等于伪造完整性(AGENTS §30)。
 * 阻断 reason 与回传 feedback **共用这一个函数与这一个上限常量**,不得各写一份。
 */
function redactThenClip(raw: string): string {
  const redacted = neutralizeBoundaries(redactCrashText(raw));
  const cps = Array.from(redacted);
  return cps.length <= HOOK_REASON_MAX_CHARS
    ? redacted
    : `${cps.slice(0, HOOK_REASON_MAX_CHARS).join('')}…[已截断 ${cps.length - HOOK_REASON_MAX_CHARS} 个码点]`;
}

/**
 * F-125:工具输入/输出进钩子环境变量的长度上限(码点)。钩子进程的环境块有硬上限
 * (Windows 约 32K),一次 `write_file` 的正文或 `read_file` 的整份文件都不该整段落进去:
 * 审计要看到"真实内容",但只需要有界的一窥。超长留可见标记,不静默变短。
 */
export const HOOK_TOOL_PAYLOAD_MAX_CHARS = 16_000;

function clipHookPayloadText(text: string): string {
  const cps = Array.from(text);
  return cps.length <= HOOK_TOOL_PAYLOAD_MAX_CHARS
    ? text
    : `${cps.slice(0, HOOK_TOOL_PAYLOAD_MAX_CHARS).join('')}…[已截断 ${cps.length - HOOK_TOOL_PAYLOAD_MAX_CHARS} 个码点]`;
}

/**
 * postToolCall 载荷的唯一成形出口(F-125):逐字段脱敏(redactSecrets,仓内既有出口)
 * + 按码点截断。对象/数组递归,非字符串原样保留 —— 钩子读到的是工具真实输出,
 * 而不是各工具手写的摘要对象。
 */
function sanitizeToolOutputForHook(value: unknown): unknown {
  if (typeof value === 'string') return clipHookPayloadText(redactSecrets(value));
  if (Array.isArray(value)) return value.map(sanitizeToolOutputForHook);
  if (isRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) out[key] = sanitizeToolOutputForHook(item);
    return out;
  }
  return value;
}

/** preToolCall 入参只做有界截断(不脱敏):钩子常按路径/命令做判定,路径必须保持原样。 */
function clipToolInputForHook(value: unknown): unknown {
  if (typeof value === 'string') return clipHookPayloadText(value);
  if (Array.isArray(value)) return value.map(clipToolInputForHook);
  if (isRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) out[key] = clipToolInputForHook(item);
    return out;
  }
  return value;
}

/**
 * 钩子阻断理由的**唯一**成形出口。
 *
 * 钩子的 stdout/stderr 是用户脚本产生的、我们控制不了的文本,而 `reason` 会同时进 TUI 与模型
 * 上下文(并随对话历史长期落库)。脚本里一句 `curl -H "Authorization: Bearer $TOKEN"` 失败,
 * 原文就把凭据送进了会话 —— 上面 `buildFilteredEnv` 只管住了**环境**侧(钩子进程看不到我们的
 * key),管不住**输出**侧这一路。
 *
 * 脱敏唯一出口 = `redactCrashText`(packages/shared/src/utils/redact.ts,端内不得再建第二套,
 * 守门 144 的 V3 判「声明处 ≤ 1」);截断唯一实现 = `redactThenClip`(与回传通道共用)。
 */
export function hookBlockReason(
  label: string,
  r: { exitCode: number; stdout: string; stderr: string },
): string {
  return `${label}: ${redactThenClip(r.stderr || r.stdout || `exit ${r.exitCode}`)}`;
}

/** feedback 行的稳定前缀与"来源不可信"标注(机器码,不依赖语言包)。 */
export const HOOK_FEEDBACK_LINE_PREFIX = 'hook-feedback v1';
export const HOOK_FEEDBACK_UNTRUSTED_ORIGIN = 'untrusted-hook-output';

export interface HookFeedbackInput {
  /** 所属事件名(内部枚举,但仍按外部文本处理) */
  event: string;
  /** 该条钩子的终态 —— 回传给模型/上层做决策的就是它,不靠正文自述 */
  state: HookTerminalState;
  hookName?: string;
  exitCode?: number;
  stdout?: string;
  stderr?: string;
  /** 无执行结果可引用时的替代正文(如 runHook 外层异常) */
  note?: string;
}

/**
 * 回传通道的唯一出口:把一条钩子执行成形为一行**可进模型上下文**的反馈。
 * 三条硬约束都在实现里,不在调用方的自觉里:
 *  ① 内容必过唯一脱敏出口(redactThenClip 内的 redactCrashText);
 *  ② 长度上限 = 同一个 HOOK_REASON_MAX_CHARS、同一份截断实现(截掉的码点数可见);
 *  ③ 来源标注为不可信 + 保留标签已中和(钩子 stdout 是注入面)。
 * 顺序 ①脱敏 → 中和 → ②截断 由 redactThenClip 一处保证。
 */
export function buildHookFeedback(input: HookFeedbackInput): string {
  const res = { stdout: input.stdout ?? '', stderr: input.stderr ?? '', exitCode: input.exitCode ?? -1 };
  const raw = input.note ?? (res.stderr || res.stdout || `exit ${res.exitCode}`);
  const hook = input.hookName === undefined ? '-' : redactThenClip(input.hookName);
  return (
    `${HOOK_FEEDBACK_LINE_PREFIX} | hook=${hook} | event=${redactThenClip(input.event)}` +
    ` | state=${input.state} | origin=${HOOK_FEEDBACK_UNTRUSTED_ORIGIN}` +
    ` | exit=${res.exitCode} | body=${redactThenClip(raw)}`
  );
}

/** 批次累积的 feedback 行 → HookResult.feedback(没有非成功态时保持 undefined,旧形状不变)。 */
function joinHookFeedback(lines: string[]): string | undefined {
  return lines.length === 0 ? undefined : lines.join('\n');
}

/** additionalContext 行的稳定前缀(机器码,不依赖语言包;与 feedback 前缀同纪律)。 */
export const HOOK_CONTEXT_LINE_PREFIX = 'hook-context v1';

/**
 * 成功钩子 stdout → additionalContext 行的唯一成形出口(G-424 ③)。
 * 与 feedback 同一条成形纪律:redactThenClip(脱敏 → 中和保留标签 → 按码点截断),
 * 并带来源标注 —— 钩子 stdout 是注入面,并入模型上下文前必须先成形。
 */
function contextLineForEntry(event: string, entry: HookEntry, r: HookExecResult): string {
  return (
    `${HOOK_CONTEXT_LINE_PREFIX} | hook=${redactThenClip(entry.name)} | event=${redactThenClip(event)}` +
    ` | origin=${HOOK_FEEDBACK_UNTRUSTED_ORIGIN} | body=${redactThenClip(r.stdout)}`
  );
}

/** 批次累积的 context 行 → HookResult.additionalContext(没有成功 stdout 时保持 undefined,旧形状不变)。 */
function joinHookContext(lines: string[]): string | undefined {
  return lines.length === 0 ? undefined : lines.join('\n');
}

// ============================================================================
// 内置安全扫描接线层(判据住 ../security/secret-scan.ts;本节只做事件面)
//
// 对齐对照程序(qoder security-scan 0.9.5)的形态并**刻意分歧**两处:
//  - 它的 L1 pattern warning 挂在 PostToolUse matcher `Edit|Write|MultiEdit|NotebookEdit`;
//    本仓对应用既有 postToolCall 事件 + isEditToolName 匹配器(write_file/edit_file/batch_edit)。
//  - 它有一层云端 diff review;本层**不外发任何内容**(diff/文件内容都只在本进程判),
//    这是设计分歧不是缺陷 —— 把用户代码送出仓是新的数据出口,不在本射程(AGENTS §5e 精神)。
// 三条硬边界(全部落在实现里,不在调用方的自觉里):
//  1. 闸门(F-038):编辑类工具落盘后命中 HIGH 凭据形态 ⇒ proceed=false 阻断本次调用
//     (理由带规则 id/位置,不含凭据原文);IHUI_SECRET_SCAN_ALLOW=1 是显式豁免通道,
//     放行时仍在 additionalContext 与 stderr 留痕。本层只读不写,**永不**改写用户文件。
//     注意闸门落在 post 面:此时落盘已发生,调用方必须把 proceed=false 渲染成失败并提示撤销,
//     不能当"成功 + 一条提示"吞掉。
//  2. 未判定不冒绿(§0.3):取不到输入 ⇒ status=undetermined + missing 逐条点名,
//     行内显式带 `not-judged-safe` 与 `gate=not-judged` —— 任何消费面都不可能把它读成
//     "扫过且安全"(它放行但不静默:stderr 逐条点名,上下文行带机器码)。
//  3. 扫描器自身异常不传导(§12e):本函数就地捕获转未判定行,钩子链不因扫描器故障抛出。
// ============================================================================

/** 内置安全扫描行的稳定前缀(ASCII 机器码,与 hook-context v1 同纪律,不依赖语言包)。 */
export const SECURITY_SCAN_LINE_PREFIX = 'security-scan v1';

/**
 * 闸门显式豁免开关(命名对齐 IHUI_TRUST_WORKSPACE=1 的显式开关风格)。
 * 设为 '1' ⇒ HIGH 命中只告警放行,并在上下文行与 stderr 留痕(应急出口,不建议常开)。
 */
export const SECRET_SCAN_ALLOW_ENV = 'IHUI_SECRET_SCAN_ALLOW';

/** 闸门口径(三态 + 豁免),调用点只消费这个结论,不自建第二份判据。 */
export type SecretScanGate = 'open' | 'blocked' | 'exempted' | 'not-judged';

export interface SecretScanGateDecision {
  /** true ⇒ 调用方必须把本次工具调用判失败 */
  blocked: boolean;
  gate: SecretScanGate;
  /** 阻断/豁免的理由(只含规则 id 与位置,绝不含凭据原文) */
  detail: string;
}

/**
 * 判定结果 → 闸门结论(F-038 唯一判据):
 *  - findings 且含 HIGH ⇒ 阻断(除非显式豁免);
 *  - findings 只有 MEDIUM/LOW ⇒ 放行(通用赋值行误报面大,仍走告警行);
 *  - clean ⇒ 放行;
 *  - undetermined ⇒ 放行但标 gate=not-judged(不是"静默判过":行内机器码 + stderr 点名)。
 */
export function secretScanGate(outcome: SecretScanOutcome): SecretScanGateDecision {
  if (outcome.status === 'undetermined') {
    return { blocked: false, gate: 'not-judged', detail: outcome.missing.join(';') };
  }
  if (outcome.status === 'clean') return { blocked: false, gate: 'open', detail: '' };
  const blocking = outcome.findings.filter((f) => f.severity === 'HIGH');
  if (blocking.length === 0) return { blocked: false, gate: 'open', detail: '' };
  const where = blocking.map((f) => `${f.ruleId}@${f.origin}:L${f.line}`).join(',');
  if (process.env[SECRET_SCAN_ALLOW_ENV] === '1') return { blocked: false, gate: 'exempted', detail: where };
  return {
    blocked: true,
    gate: 'blocked',
    detail: `secret-scan 命中 HIGH 凭据形态(${where});凭据不得落盘。确需放行:${SECRET_SCAN_ALLOW_ENV}=1`,
  };
}

/** 已点名过的非 clean 扫描行(去重刷屏;与 announcedSkips 同一纪律,有界)。 */
const announcedSecurityScan = new Set<string>();

function securityScanContextLine(event: string, subject: string, body: string): string {
  return (
    `${SECURITY_SCAN_LINE_PREFIX} | event=${redactThenClip(event)} | subject=${redactThenClip(subject)}` +
    ` | origin=builtin-in-process | body=${redactThenClip(body)}`
  );
}

/** 一次内置扫描的产物:上下文行 + 原始判定(闸门要读 outcome,不能只留成形文本)。 */
interface BuiltinScanLeg {
  lines: string[];
  outcome: SecretScanOutcome;
}

/**
 * 跑一次内置扫描并成形 additionalContext 行(唯一接线出口,postToolCall/stop 两事件共用)。
 * scan 内部已全兜底,这里的 catch 是双保险:扫描器自身的故障只可能被读成"未判定",
 * 不可能让本次工具调用/收场流程连带失败。
 */
function builtinSecurityScan(event: string, subject: string, scan: () => SecretScanOutcome): BuiltinScanLeg {
  let outcome: SecretScanOutcome;
  let body: string;
  try {
    outcome = scan();
    body = describeScanOutcome(outcome);
  } catch (err) {
    const note = err instanceof Error ? err.message : String(err);
    // 崩溃同样落成结构化的未判定(闸门据此标 gate=not-judged,不冒绿)
    outcome = { status: 'undetermined', findings: [], missing: [`scan-adapter-crashed: ${note.slice(0, 200)}`], truncatedOrigins: [] };
    body = `status=undetermined | not-judged-safe | missing=scan-adapter-crashed: ${note.slice(0, 200)}`;
  }
  // 非 clean(含未判定)在 stderr 点名:present 面(agent/repl 的调用点当前丢弃返回值),
  // 静默吞掉正是 §30 那一型;clean 不打扰用户。去重键 = 事件×对象×状态档(整行正文里
  // count/partial-findings 这类会抖的读数不进键,否则脏仓库每轮都刷同一条,§12e 同理)。
  if (!body.startsWith('status=clean')) {
    const statusToken = /^status=\w+/.exec(body)?.[0] ?? 'status=-';
    const key = `${event}|${subject}|${statusToken}`;
    if (!announcedSecurityScan.has(key)) {
      if (announcedSecurityScan.size >= 200) announcedSecurityScan.clear();
      announcedSecurityScan.add(key);
      warnOnce(`⚠ [security-scan] ${key}: ${body}`);
    }
  }
  return { lines: [securityScanContextLine(event, subject, body)], outcome };
}

/** postToolCall 面:编辑类工具落盘后对本次文件做 L1 pattern 扫描(非编辑工具零动作)。 */
function editToolScan(toolName: string, output: unknown, baseDir?: string): BuiltinScanLeg | null {
  if (!isEditToolName(toolName)) return null;
  return builtinSecurityScan('postToolCall', toolName, () => scanEditedFile(output, baseDir));
}

/** stop 面:整轮聚合改动(HEAD 以来未提交 diff + 未跟踪文件)审查一次(仍只告警,不阻断收场)。 */
function stopScanLines(workspacePath: string): string[] {
  return builtinSecurityScan('stop', 'workspace-aggregate-diff', () => reviewWorkspaceChanges(workspacePath)).lines;
}

/** 单条执行结果 → 该条的 feedback 行(event 由调用方传,与阻断标签同源)。 */
function feedbackForEntry(
  event: string,
  entry: HookEntry,
  state: HookTerminalState,
  r: HookExecResult,
): string {
  return buildHookFeedback({
    event,
    hookName: entry.name,
    state,
    exitCode: r.exitCode,
    stdout: r.stdout,
    stderr: r.stderr,
  });
}

// F-097:工具钩子必须"全工具覆盖",而不是靠各工具体内自觉调用(runPreToolCall 曾只被
// 20 来个模块手工接线,read/list/grep/glob/skill/MCP/subagent 等面全裸奔)。
// 统一入口 tools/index.ts 的 executeToolCall 已经在每个调用外层包 scope:
//  - pre:中央闸先派发一次,工具体内的第二次调用只回"已派发"空结果(阻断语义仍由中央结果承载);
//  - post:工具体内若已派发(记数>0),中央不再补发;未派发的工具由中央补一次。
// 无 scope 时(测试直接调 runPreToolCall / 直接 tool.execute)行为与旧实现逐字相同。
interface ToolHookDispatchScope {
  preClaimed: boolean;
  /** 工具体内已派发 postToolCall 的次数(中央据此判断是否补发,保证一次且仅一次)。 */
  postDispatched: number;
  /** 后台工具已声明"完成时再派发 post":中央不得在启动点补发(F-125)。 */
  postDeferred: boolean;
}

const toolHookScope = new AsyncLocalStorage<ToolHookDispatchScope>();

/** executeToolCall 的唯一包装点:一次工具调用的钩子派发作用域。 */
export function runWithToolHookScope<T>(fn: () => Promise<T>): Promise<T> {
  // 嵌套 executeToolCall(工具内部再调工具)必须是**新**作用域:复用外层会把内层
  // 当成"已派发"而静默漏掉它的 pre 钩子。
  return toolHookScope.run({ preClaimed: false, postDispatched: 0, postDeferred: false }, fn);
}

/** 中央 post 闸:工具体内未派发、且没有声明"完成时再派发"时才补发。 */
export function shouldDispatchCentralPostHook(): boolean {
  const scope = toolHookScope.getStore();
  return scope !== undefined && scope.postDispatched === 0 && !scope.postDeferred;
}

/**
 * F-125:后台任务在**启动点**没有真实输出,必须把 post 派发推迟到任务完成时。
 * 工具在返回 task_id 之前调用本函数声明推迟,中央 post 闸随即让位;完成回调再用
 * `runDeferredPostToolCall` 带真实 stdout/stderr 派发(只发一次)。
 */
export function markPostToolCallDeferred(): void {
  const scope = toolHookScope.getStore();
  if (scope) scope.postDeferred = true;
}

export async function runPreToolCall(toolName: string, input: unknown, signal?: AbortSignal): Promise<HookResult> {
  const scope = toolHookScope.getStore();
  if (scope?.preClaimed) {
    return { proceed: true, terminal: 'succeeded', feedback: '' };
  }
  if (scope) scope.preClaimed = true;
  const config = loadHooks();
  const hooks = config.preToolCall ?? [];
  const feedbackLines: string[] = [];
  const contextLines: string[] = [];
  let worst: HookTerminalState = 'succeeded';
  // 第六十二轮:preToolCall 面的三态应答累积(仅 deny/ask;allow 恒不构成批准)。
  let strongestPermission: PermissionHookDecision | undefined;
  let strongestPermissionSource: string | undefined;
  for (const entry of hooks) {
    if (!matchesTool(entry, toolName)) continue;
    const blockOnError = entry.blockOnError ?? true;
    const env = {
      IHUI_HOOK_TYPE: 'preToolCall',
      IHUI_TOOL: toolName,
      IHUI_TOOL_INPUT: JSON.stringify(clipToolInputForHook(input ?? {})),
    };
    // async 条目:转后台、不阻塞本轮(判据与记账的唯一出口见"后台派发与回灌唤醒腿"区)
    if (defersToBackground(entry, blockOnError)) {
      scheduleAsyncHookDispatch('preToolCall', entry, env, blockOnError, signal);
      worst = worseTerminal(worst, 'result_unknown');
      feedbackLines.push(hookAsyncDeferralLine('preToolCall', entry));
      continue;
    }
    const { result: r, state } = await dispatchHookEntry('preToolCall', entry, env, blockOnError, signal);
    if (state !== 'succeeded') {
      worst = worseTerminal(worst, state);
      feedbackLines.push(feedbackForEntry('preToolCall', entry, state, r));
    } else if (r.stdout !== '') {
      // 第六十二轮：preToolCall 也认三态应答。Cursor 的 `beforeShellExecution` 语义是
      // “每次执行前都问”，对应本仓 preToolCall（全覆盖），而不是只在确认窗前跑的
      // permissionRequest（覆盖窄）。此前把三态事件挪到 permissionRequest，等于拿
      // “只在要确认时才看得见”去换“看得见三态”，普通读文件这类调用钩子根本无从拒绝。
      //
      // 本处只消费两形状，且**不削弱任何既有闸**：
      //  - deny  直接阻断（proceed:false，与退出码阻断同一出口）；
      //  - ask   仅标记 strongestPermission='ask'，由调用方决定是否强制人工窗；
      //  - allow **不构成批准**：钩子不得凭一行 stdout 绕过 dangerous 的人工确认，
      //          这里只记事实、进 context，权限结论仍由 rules + 双轴闸 + 批准闸裁决；
      //  - modify 在这一点上没有可落地的改写面（45 个调用点不接改后输入），
      //          按“想改但无人接”降级成 ask，不静默放行。
      // 解析只在 stdout 是 JSON 且显式带 decision/permission 键时进行 —— 普通 stdout
      // （一行日志、一段说明）仍走原来的 additionalContext 通道，逐字不变。
      const answer = peekPermissionAnswer(r.stdout);
      if (answer !== null && !answer.ok) {
        // 残缺应答（decision=modify 但 modifiedInput 不是对象等）：留痕但不阻断，
        // 与 permissionRequest 面“按无应答处理”同向。
        feedbackLines.push(`钩子 "${entry.name}" 的应答不可解析：${answer.error ?? '未给出原因'}`);
      }
      if (answer !== null && answer.ok && answer.decision === 'deny') {
        const ctx = joinHookContext(contextLines);
        return {
          proceed: false,
          terminal: 'blocked',
          reason: hookBlockReason(`钩子 "${entry.name}" 拒绝`, r) + (answer.reason ? `：${answer.reason}` : ''),
          feedback: joinHookFeedback(feedbackLines),
          permission: 'deny',
          permissionSource: entry.name,
          ...(ctx !== undefined ? { additionalContext: ctx } : {}),
        };
      }
      if (answer !== null && answer.ok && (answer.decision === 'ask' || answer.decision === 'modify')) {
        strongestPermission = 'ask';
        strongestPermissionSource = entry.name;
        contextLines.push(contextLineForEntry('preToolCall', entry, r));
      } else {
        // allow 与“不是应答协议”的普通 stdout 同路：进上下文，不改权限结论。
        contextLines.push(contextLineForEntry('preToolCall', entry, r));
      }
    }
    // 阻断条件:blockOnError && 非零退出(语义逐字保持),另加上游约定 exit 2 = 本次阻断
    // (与 blockOnError 无关;终端态已由 classifyHookTerminal 落 'blocked')。
    if (r.exitCode !== 0 && (blockOnError || r.exitCode === 2)) {
      const ctx = joinHookContext(contextLines);
      return {
        proceed: false,
        terminal: state,
        reason: hookBlockReason(`钩子 "${entry.name}" 阻断`, r),
        feedback: joinHookFeedback(feedbackLines),
        ...(ctx !== undefined ? { additionalContext: ctx } : {}),
      };
    }
    // 取消打断(G-424):父级已取消,余下条目不再派发 —— 不再等每条的完整超时。
    if (signal?.aborted) break;
  }
  const ctx = joinHookContext(contextLines);
  return {
    proceed: true,
    terminal: worst,
    feedback: joinHookFeedback(feedbackLines),
    ...(strongestPermission !== undefined
      ? { permission: strongestPermission, permissionSource: strongestPermissionSource }
      : {}),
    ...(ctx !== undefined ? { additionalContext: ctx } : {}),
  };
}

// ============================================================================
// PermissionRequest 应答面(G-916424):确认窗弹出前钩子可产出 deny/allow/ask/modify。
// ============================================================================

/**
 * 四形状应答的合并严重度。上游只钉了 deny>ask>allow(output.ts:145-152);
 * modify 插在 ask 与 allow 之间:它要过"改后重判"(可能仍回人工窗),比
 * "无条件放行"保守、比"交给人"激进 —— 多钩子分歧时取最保守者。
 */
const PERMISSION_DECISION_SEVERITY: Readonly<Record<PermissionHookDecision, number>> = {
  deny: 4,
  ask: 3,
  modify: 2,
  allow: 1,
};

/** 应答解析产出:ok=识别到合法应答;error=残缺应答的原因(按"无应答"处理前先喊出来)。 */
export type ParsedPermissionAnswer =
  | { ok: true; decision: PermissionHookDecision; reason?: string; modifiedInput?: Record<string, unknown> }
  | { ok: false; error?: string };

/**
 * 应答协议的**唯一**解析出口:钩子 stdout = JSON,形如
 *   {"decision":"deny"} / {"decision":"allow"} / {"decision":"ask"}
 *   {"decision":"modify","modifiedInput":{...}}
 * deny 是输出协议(与上游 hooks/output.ts 同名能力对齐),不是退出码语义:
 * 非零退出/超时/没跑到**永远**不产生应答(三态不混流 —— 失败折成 deny 会把
 * "钩子坏了"变成"钩子说不",折成 allow 则更糟)。
 */
export function parsePermissionAnswer(stdout: string): ParsedPermissionAnswer {
  const parsed = tryParseJson(stdout);
  if (!isRecord(parsed)) {
    return { ok: false, error: 'stdout 不是 JSON 对象,permissionRequest 应答不可解析,按无应答处理' };
  }
  // 第六十轮：兼容 Cursor `beforeShellExecution` / `beforeMCPExecution` 的应答协议
  // （`{"permission":"allow"|"deny"|"ask"}`，见 cursor.com/docs/reference/third-party-hooks）。
  // `decision` 优先；两者同时出现时只取 `decision`，不合并、不猜 —— 一次应答只能有一个结论。
  const decision = parsed.decision ?? parsed.permission;
  if (decision !== 'deny' && decision !== 'allow' && decision !== 'ask' && decision !== 'modify') {
    return { ok: false, error: 'decision/permission 不在 deny/allow/ask/modify 闭集内,按无应答处理' };
  }
  if (decision === 'modify') {
    const modified = parsed.modifiedInput;
    if (!isRecord(modified)) {
      // 残缺的 modify 不能猜成 allow/deny:改写意图无处承载,按无应答处理并留痕。
      return { ok: false, error: 'decision=modify 但 modifiedInput 不是对象,按无应答处理' };
    }
    return { ok: true, decision, ...(typeof parsed.reason === 'string' ? { reason: parsed.reason } : {}), modifiedInput: modified };
  }
  return { ok: true, decision, ...(typeof parsed.reason === 'string' ? { reason: parsed.reason } : {}) };
}

/**
 * 第六十二轮：preToolCall 面的**应答探测**——只在 stdout 是 JSON 对象且显式带
 * `decision` 或 `permission` 键时才交给 `parsePermissionAnswer`；其余 stdout
 * 一律返回 null，走原来的上下文通道。
 *
 * 为什么要这一层而不是直接 `parsePermissionAnswer`：preToolCall 的 stdout 原本是
 * “随便打什么都能进模型上下文”，直接解析会把每一行普通日志都判成“残缺应答”并
 * 写进 feedback，等于给所有既有钩子加噪声。只有主动写了这两个键的钩子才算在
 * 应答协议里说话。
 */
function peekPermissionAnswer(stdout: string): ParsedPermissionAnswer | null {
  const parsed = tryParseJson(stdout);
  if (!isRecord(parsed)) return null;
  if (parsed.decision === undefined && parsed.permission === undefined) return null;
  return parsePermissionAnswer(stdout);
}

/**
 * 确认窗的钩子应答出口(G-916424):派发 permissionRequest 事件,解析四形状应答,
 * 多钩子分歧按 PERMISSION_DECISION_SEVERITY 取最保守者。
 *
 * 与 runPreToolCall 的关键差异:
 *  - blockOnError **默认 false**(失败/超时只进 terminal/feedback 遥测,不阻断主流程,
 *    也不产生任何应答 —— 调用方落回人工窗;三态不混流);
 *  - 应答只从**成功退出**(state=succeeded)的 stdout JSON 解析;其余一律不产生应答。
 */
export interface RunPermissionRequestOptions {
  signal?: AbortSignal;
}

export async function runPermissionRequest(
  toolName: string,
  input: unknown,
  options?: RunPermissionRequestOptions,
): Promise<HookResult> {
  const signal = options?.signal;
  try {
    const config = loadHooks();
    const hooks = config.permissionRequest ?? [];
    const env = buildHookEnv('permissionRequest', { toolName, toolArgs: input });
    const feedbackLines: string[] = [];
    let worst: HookTerminalState = 'succeeded';
    let best:
      | { decision: PermissionHookDecision; reason?: string; modifiedInput?: Record<string, unknown>; source: string }
      | undefined;
    for (const entry of hooks) {
      if (!matchesTool(entry, toolName)) continue;
      const blockOnError = entry.blockOnError ?? false;
      // async 条目:后台跑 ⇒ 本条**不产生应答**(应答只从成功退出的 stdout 解析),
      // 调用方照旧落回人工窗 —— 把"还没跑完"折成 allow/deny 就是三态混流。
      if (defersToBackground(entry, blockOnError)) {
        scheduleAsyncHookDispatch('permissionRequest', entry, env, blockOnError, signal);
        worst = worseTerminal(worst, 'result_unknown');
        feedbackLines.push(hookAsyncDeferralLine('permissionRequest', entry));
        continue;
      }
      const { result: r, state } = await dispatchHookEntry('permissionRequest', entry, env, blockOnError, signal);
      if (state !== 'succeeded') {
        worst = worseTerminal(worst, state);
        feedbackLines.push(feedbackForEntry('permissionRequest', entry, state, r));
      }
      // 阻断条件:**只有用户显式 blockOnError 才阻断**。
      // 这里刻意不收 preToolCall 那条 "exit 2 = 阻断" 的上游约定:permissionRequest 是**应答面**,
      // 把非零退出折成阻断等于把"钩子失败"当成一次 deny —— 三态不混流(失败 ⇒ 无应答 ⇒ 落回人工窗,
      // 人说了算)。调用方 tools/index.ts 的同一段注释就是这条契约:proceed:false 只由 blockOnError 触发。
      if (r.exitCode !== 0 && blockOnError) {
        return {
          proceed: false,
          terminal: state,
          reason: hookBlockReason(`permissionRequest 钩子 "${entry.name}" 阻断`, r),
          feedback: joinHookFeedback(feedbackLines),
        };
      }
      if (state === 'succeeded' && r.exitCode === 0 && r.stdout !== '') {
        const parsed = parsePermissionAnswer(r.stdout);
        if (parsed.ok) {
          if (!best || PERMISSION_DECISION_SEVERITY[parsed.decision] > PERMISSION_DECISION_SEVERITY[best.decision]) {
            best = {
              decision: parsed.decision,
              // 钩子文本进错误/模型上下文前过唯一成形出口(脱敏→中和→截断),与阻断 reason 同规。
              ...(parsed.reason !== undefined ? { reason: redactThenClip(parsed.reason) } : {}),
              ...(parsed.modifiedInput !== undefined ? { modifiedInput: parsed.modifiedInput } : {}),
              source: entry.name,
            };
          }
        } else if (parsed.error) {
          // 残缺应答不静默丢弃(§30 精神):喊在 feedback 上,但不折叠成任何形状的应答。
          feedbackLines.push(
            buildHookFeedback({ event: 'permissionRequest', hookName: entry.name, state: 'succeeded', note: parsed.error }),
          );
        }
      }
      if (signal?.aborted) break;
    }
    return {
      proceed: true,
      terminal: worst,
      feedback: joinHookFeedback(feedbackLines),
      ...(best
        ? {
            permission: best.decision,
            permissionSource: best.source,
            ...(best.reason !== undefined ? { reason: best.reason } : {}),
            ...(best.modifiedInput !== undefined ? { modifiedInput: best.modifiedInput } : {}),
          }
        : {}),
    };
  } catch (err) {
    // 与 runHook 同一收口姿势:proceed 语义不因执行链故障多拦一次,但终态必须落
    // result_unknown 并被喊出来 —— 无应答 ⇒ 调用方落回人工窗,绝不折成 deny/allow。
    const note = err instanceof Error ? err.message : String(err);
    const fb = buildHookFeedback({ event: 'permissionRequest', state: 'result_unknown', note });
    warnOnce(`⚠ runPermissionRequest 在执行链中断,未取到最终结果(${describeHookTerminal('result_unknown')}):${fb}`);
    return { proceed: true, terminal: 'result_unknown', feedback: fb };
  }
}

/**
 * postToolCall 的唯一实现。两个入口:
 *  - `runPostToolCall`:工具体内/测试直接调用,记账(中央据此判断"已派发")并派发;
 *  - `runDeferredPostToolCall`:后台任务完成回调专用,不受"一次工具调用只发一次"的作用域
 *    记账影响(它本来就发生在工具返回之后),同样只派发一次。
 */
async function dispatchPostToolCall(toolName: string, output: unknown, signal?: AbortSignal, baseDir?: string): Promise<HookResult> {
  const scope = toolHookScope.getStore();
  if (scope) scope.postDispatched += 1;
  const config = loadHooks();
  const hooks = config.postToolCall ?? [];
  const feedbackLines: string[] = [];
  const contextLines: string[] = [];
  // 内置安全扫描腿(对齐对照程序 PostToolUse `Edit|Write|…` matcher;不依赖用户 hooks.json:
  // 编辑类工具即便零配置也必扫)。F-038:命中 HIGH 凭据形态 ⇒ 本次调用 proceed=false;
  // 显式豁免(IHUI_SECRET_SCAN_ALLOW=1)与只有 MEDIUM/LOW 命中时仍只告警。
  // 扫描读**原始**载荷(路径必须先于脱敏可见);脱敏/截断只作用于下方钩子环境变量。
  const scanLeg = editToolScan(toolName, output, baseDir);
  if (scanLeg !== null) {
    contextLines.push(...scanLeg.lines);
    const gate = secretScanGate(scanLeg.outcome);
    if (gate.gate === 'exempted') {
      contextLines.push(securityScanContextLine('postToolCall', toolName, `gate=exempted | env=${SECRET_SCAN_ALLOW_ENV} | 命中已放行:${gate.detail}`));
      warnOnce(`⚠ [security-scan] ${SECRET_SCAN_ALLOW_ENV}=1 已生效:凭据命中被放行(应急通道,需人工跟进):${gate.detail}`);
    } else if (gate.gate === 'not-judged') {
      // 未判定不冒绿:放行但把"没判成"写成机器码,消费面不可能读成 clean
      contextLines.push(securityScanContextLine('postToolCall', toolName, `gate=not-judged | ${gate.detail}`));
    } else if (gate.blocked) {
      contextLines.push(securityScanContextLine('postToolCall', toolName, `gate=blocked | ${gate.detail}`));
      const blockedCtx = joinHookContext(contextLines);
      return {
        proceed: false,
        terminal: 'blocked',
        reason: redactThenClip(gate.detail),
        feedback: joinHookFeedback(feedbackLines),
        ...(blockedCtx !== undefined ? { additionalContext: blockedCtx } : {}),
      };
    }
  }
  let worst: HookTerminalState = 'succeeded';
  for (const entry of hooks) {
    if (!matchesTool(entry, toolName)) continue;
    const blockOnError = entry.blockOnError ?? false;
    const env = {
      IHUI_HOOK_TYPE: 'postToolCall',
      IHUI_TOOL: toolName,
      IHUI_TOOL_OUTPUT: JSON.stringify(sanitizeToolOutputForHook(output ?? {})),
    };
    // async 条目:转后台、不阻塞本轮(唯一判据与记账见"后台派发与回灌唤醒腿"区)
    if (defersToBackground(entry, blockOnError)) {
      scheduleAsyncHookDispatch('postToolCall', entry, env, blockOnError, signal);
      worst = worseTerminal(worst, 'result_unknown');
      feedbackLines.push(hookAsyncDeferralLine('postToolCall', entry));
      continue;
    }
    const { result: r, state } = await dispatchHookEntry('postToolCall', entry, env, blockOnError, signal);
    if (state !== 'succeeded') {
      worst = worseTerminal(worst, state);
      feedbackLines.push(feedbackForEntry('postToolCall', entry, state, r));
    } else if (r.stdout !== '') {
      // G-424 ③:成功钩子的 stdout 进 additionalContext 通道(不再无去处)。
      contextLines.push(contextLineForEntry('postToolCall', entry, r));
    }
    // 阻断条件:blockOnError && 非零退出,另加 exit 2 = 本次阻断(上游约定)。
    if (r.exitCode !== 0 && (blockOnError || r.exitCode === 2)) {
      const ctx = joinHookContext(contextLines);
      return {
        proceed: false,
        terminal: state,
        reason: hookBlockReason(`postToolCall 钩子 "${entry.name}" 阻断`, r),
        feedback: joinHookFeedback(feedbackLines),
        ...(ctx !== undefined ? { additionalContext: ctx } : {}),
      };
    }
    if (signal?.aborted) break;
  }
  const ctx = joinHookContext(contextLines);
  return { proceed: true, terminal: worst, feedback: joinHookFeedback(feedbackLines), ...(ctx !== undefined ? { additionalContext: ctx } : {}) };
}

/**
 * 公开入口:载荷原样进入(安全扫描需要未脱敏路径),钩子环境变量侧再统一脱敏+截断。
 * 带 scope 时记账 —— 中央只在工具体内一次都没派发的前提下补发。
 */
export async function runPostToolCall(toolName: string, output: unknown, signal?: AbortSignal, baseDir?: string): Promise<HookResult> {
  return dispatchPostToolCall(toolName, output, signal, baseDir);
}

/** 后台任务完成时的派发入口(F-125):启动点没有真实输出,只能在完成回调里发这一次。 */
export async function runDeferredPostToolCall(toolName: string, output: unknown, signal?: AbortSignal, baseDir?: string): Promise<HookResult> {
  return dispatchPostToolCall(toolName, output, signal, baseDir);
}

export async function runSessionStartHooks(config: HooksConfig | null, ctx: SessionHookContext, signal?: AbortSignal): Promise<HookResult> {
  if (!config?.sessionStart) return { proceed: true };
  const feedbackLines: string[] = [];
  const contextLines: string[] = [];
  let worst: HookTerminalState = 'succeeded';
  for (const entry of config.sessionStart) {
    const blockOnError = entry.blockOnError ?? true;
    const env = {
      IHUI_HOOK_TYPE: 'sessionStart',
      IHUI_WORKSPACE: ctx.workspacePath,
      IHUI_SESSION_ID: ctx.sessionId ?? '',
    };
    // async 条目:sessionStart 的 blockOnError 默认为 true ⇒ 不显式写 false 就仍按同步阻断跑
    // (见 defersToBackground 注);显式写了 false 才转后台。
    if (defersToBackground(entry, blockOnError)) {
      scheduleAsyncHookDispatch('sessionStart', entry, env, blockOnError, signal);
      worst = worseTerminal(worst, 'result_unknown');
      feedbackLines.push(hookAsyncDeferralLine('sessionStart', entry));
      continue;
    }
    const { result: r, state } = await dispatchHookEntry('sessionStart', entry, env, blockOnError, signal);
    if (state !== 'succeeded') {
      worst = worseTerminal(worst, state);
      feedbackLines.push(feedbackForEntry('sessionStart', entry, state, r));
    } else if (r.stdout !== '') {
      // G-424 ③:成功钩子的 stdout 进 additionalContext 通道(上游 SessionStart stdout
      // 即上下文注入面,由调用方经本字段并入模型输入)。
      contextLines.push(contextLineForEntry('sessionStart', entry, r));
    }
    // 阻断条件:blockOnError && 非零退出,另加 exit 2 = 本次阻断(上游约定)。
    if (r.exitCode !== 0 && (blockOnError || r.exitCode === 2)) {
      const ctxOut = joinHookContext(contextLines);
      return {
        proceed: false,
        terminal: state,
        reason: hookBlockReason(`sessionStart 钩子 "${entry.name}" 阻断`, r),
        feedback: joinHookFeedback(feedbackLines),
        ...(ctxOut !== undefined ? { additionalContext: ctxOut } : {}),
      };
    }
    if (signal?.aborted) break;
  }
  const ctxOut = joinHookContext(contextLines);
  return { proceed: true, terminal: worst, feedback: joinHookFeedback(feedbackLines), ...(ctxOut !== undefined ? { additionalContext: ctxOut } : {}) };
}

export async function runSessionEndHooks(config: HooksConfig | null, ctx: SessionHookContext, signal?: AbortSignal): Promise<void> {
  if (!config?.sessionEnd) return;
  for (const entry of config.sessionEnd) {
    try {
      const blockOnError = entry.blockOnError ?? false;
      const env = {
        IHUI_HOOK_TYPE: 'sessionEnd',
        IHUI_WORKSPACE: ctx.workspacePath,
        IHUI_SESSION_ID: ctx.sessionId ?? '',
      };
      // async 条目:sessionEnd 没有返回面可记终态 ⇒ 只能把"已转后台、此刻尚无结果"喊在
      // stderr 上(§30:没有终态不得当成完成);会话正在收场,唤醒腿大概率无人再接,
      // 未接线时它自己会落 stderr 审计行 + droppedNoQueue 计数,不静默。
      if (defersToBackground(entry, blockOnError)) {
        scheduleAsyncHookDispatch('sessionEnd', entry, env, blockOnError, signal);
        warnOnce(
          `⚠ [hooks] sessionEnd async hook "${entry.name}" dispatched to background;` +
            ` no terminal observed yet (hook-state:result-unknown-not-complete) — this is NOT "complete"`,
        );
        continue;
      }
      const { result: r, state } = await dispatchHookEntry('sessionEnd', entry, env, blockOnError, signal);
      if (state !== 'succeeded') {
        // sessionEnd 今天没有返回面 —— 终态只能喊在 stderr 上,静默吞掉正是 §30 那一型。
        warnOnce(
          `⚠ sessionEnd 钩子 "${entry.name}" 终态=${describeHookTerminal(state)},未被执行成功:` +
            ` ${feedbackForEntry('sessionEnd', entry, state, r)}`,
        );
      }
      if (signal?.aborted) break;
    } catch (err) {
      // sessionEnd 失败不阻塞退出,但"没取到结果"必须落一个明确终态并喊出来。
      const note = err instanceof Error ? err.message : String(err);
      warnOnce(
        `⚠ sessionEnd 钩子 "${entry.name}" 未取到最终结果(hook-state:result-unknown-not-complete,` +
          `这不是"完成"): ${buildHookFeedback({ event: 'sessionEnd', hookName: entry.name, state: 'result_unknown', note })}`,
      );
    }
  }
}

const TOOL_EVENTS: ReadonlySet<HookEvent> = new Set(['preToolCall', 'postToolCall', 'postToolUseFailure']);

function isToolEvent(event: HookEvent): boolean {
  return TOOL_EVENTS.has(event);
}

function defaultBlockOnError(event: HookEvent): boolean {
  return event === 'preToolCall' || event === 'sessionStart';
}

function buildHookEnv(event: HookEvent, ctx: HookContext): Record<string, string> {
  const env: Record<string, string> = { IHUI_HOOK_TYPE: event };
  if (ctx.workspacePath !== undefined) env.IHUI_WORKSPACE = ctx.workspacePath;
  if (ctx.sessionId !== undefined) env.IHUI_SESSION_ID = ctx.sessionId;
  if (ctx.toolName !== undefined) env.IHUI_TOOL = ctx.toolName;
  if (ctx.toolArgs !== undefined) env.IHUI_TOOL_INPUT = JSON.stringify(ctx.toolArgs ?? {});
  if (ctx.toolResult !== undefined) env.IHUI_TOOL_OUTPUT = JSON.stringify(ctx.toolResult ?? {});
  if (ctx.prompt !== undefined) env.IHUI_PROMPT = ctx.prompt;
  if (ctx.error !== undefined) env.IHUI_ERROR = ctx.error;
  if (ctx.reason !== undefined) env.IHUI_REASON = ctx.reason;
  if (ctx.subagentId !== undefined) env.IHUI_SUBAGENT_ID = ctx.subagentId;
  if (ctx.subagentType !== undefined) env.IHUI_SUBAGENT_TYPE = ctx.subagentType;
  if (ctx.compactedTokensBefore !== undefined) env.IHUI_COMPACTED_TOKENS_BEFORE = String(ctx.compactedTokensBefore);
  if (ctx.compactedTokensAfter !== undefined) env.IHUI_COMPACTED_TOKENS_AFTER = String(ctx.compactedTokensAfter);
  if (ctx.notificationText !== undefined) env.IHUI_NOTIFICATION_TEXT = ctx.notificationText;
  // P2-4 Turn 级事件字段
  if (ctx.turnNumber !== undefined) env.IHUI_TURN_NUMBER = String(ctx.turnNumber);
  if (ctx.maxTurns !== undefined) env.IHUI_MAX_TURNS = String(ctx.maxTurns);
  if (ctx.totalTurns !== undefined) env.IHUI_TOTAL_TURNS = String(ctx.totalTurns);
  if (ctx.stopReason !== undefined) env.IHUI_STOP_REASON = ctx.stopReason;
  // 隔离 worktree 两档事件字段
  if (ctx.worktreeName !== undefined) env.IHUI_WORKTREE_NAME = ctx.worktreeName;
  if (ctx.worktreePath !== undefined) env.IHUI_WORKTREE_PATH = ctx.worktreePath;
  if (ctx.worktreeBranch !== undefined) env.IHUI_WORKTREE_BRANCH = ctx.worktreeBranch;
  if (ctx.worktreeForced !== undefined) env.IHUI_WORKTREE_FORCED = String(ctx.worktreeForced);
  // 2026-10-31 补的 8 档事件字段(缺字段不写空串:未提供 ≠ 提供了空值,钩子侧要能分辨)
  if (ctx.setupSource !== undefined) env.IHUI_SETUP_SOURCE = ctx.setupSource;
  if (ctx.configPath !== undefined) env.IHUI_CONFIG_PATH = ctx.configPath;
  if (ctx.configChangeKind !== undefined) env.IHUI_CONFIG_CHANGE_KIND = ctx.configChangeKind;
  if (ctx.filePath !== undefined) env.IHUI_FILE_PATH = ctx.filePath;
  if (ctx.fileChangeKind !== undefined) env.IHUI_FILE_CHANGE_KIND = ctx.fileChangeKind;
  if (ctx.cwdFrom !== undefined) env.IHUI_CWD_FROM = ctx.cwdFrom;
  if (ctx.cwdTo !== undefined) env.IHUI_CWD_TO = ctx.cwdTo;
  if (ctx.instructionsPath !== undefined) env.IHUI_INSTRUCTIONS_PATH = ctx.instructionsPath;
  if (ctx.teammateId !== undefined) env.IHUI_TEAMMATE_ID = ctx.teammateId;
  if (ctx.elicitationId !== undefined) env.IHUI_ELICITATION_ID = ctx.elicitationId;
  if (ctx.elicitationMessage !== undefined) env.IHUI_ELICITATION_MESSAGE = ctx.elicitationMessage;
  if (ctx.elicitationAction !== undefined) env.IHUI_ELICITATION_ACTION = ctx.elicitationAction;
  if (ctx.elicitationContent !== undefined) env.IHUI_ELICITATION_CONTENT = ctx.elicitationContent;
  return env;
}

/**
 * 通用 hook 分发:按事件类型加载对应配置并执行所有匹配的钩子。
 * 钩子失败时按 blockOnError 决定是否阻断(默认 preToolCall/sessionStart 阻断,其余仅通知)。
 * 任何异常均吞掉返回 proceed=true,确保 hook 故障不影响主流程 —— 但"吞掉"不再等于
 * "渲染成完成":外层异常与"条目没载体"都落 result_unknown,并同时喊在 stderr 与
 * feedback 行上(§30"钩子无终态不得渲染成'完成'"的落点)。
 */
/** runHook 的可选面(G-424):父级取消信号从这里进,逐条经 linkAbortSignal 并入时限。 */
export interface RunHookOptions {
  /** 父级取消信号:取消后余下条目不再派发,被打断的钩子落事件层 'Cancelled'。 */
  signal?: AbortSignal;
}

/**
 * 新增派发点的可见性出口:runHook 的非成功反馈只有被调用方消费才看得见,
 * 而本批新增的事件源(初始化 / 征询 / 工具终态)没有返回值通道 —— 不在这里喊一声,
 * "钩子坏了"就又回到静默(§30)。成功终态不刷屏。
 */
export function surfaceHookOutcome(event: HookEvent, result: HookResult): void {
  if (result.terminal === 'succeeded') return;
  const detail = (result.feedback ?? result.reason ?? '').trim();
  const terminal = describeHookTerminal(result.terminal ?? 'result_unknown');
  warnOnce(`⚠ ${event} 钩子非成功终态=${terminal}${detail ? `: ${detail}` : ''}`);
}

export async function runHook(event: HookEvent, ctx: HookContext, options?: RunHookOptions): Promise<HookResult> {
  const signal = options?.signal;
  try {
    const config = loadHooks();
    const hooks = config[event] ?? [];
    const env = buildHookEnv(event, ctx);
    const feedbackLines: string[] = [];
    const contextLines: string[] = [];
    // 内置安全扫描腿(stop 面):整轮聚合改动审查(对齐对照程序 commit/push 前的 diff review 层,
    // 但零外发)。放在循环之前 ⇒ 用户 stop 钩子即便阻断了收场,审查结论也已成形。
    if (event === 'stop') {
      contextLines.push(...stopScanLines(ctx.workspacePath ?? process.cwd()));
    }
    let worst: HookTerminalState = 'succeeded';
    for (const entry of hooks) {
      if (isToolEvent(event) && ctx.toolName && !matchesTool(entry, ctx.toolName)) continue;
      const blockOnError = entry.blockOnError ?? defaultBlockOnError(event);
      // async 条目:转后台、不阻塞本轮;本轮如实记 result_unknown(§30 同一格)
      if (defersToBackground(entry, blockOnError)) {
        scheduleAsyncHookDispatch(event, entry, env, blockOnError, signal);
        worst = worseTerminal(worst, 'result_unknown');
        feedbackLines.push(hookAsyncDeferralLine(event, entry));
        continue;
      }
      const { result: r, state } = await dispatchHookEntry(event, entry, env, blockOnError, signal);
      if (state !== 'succeeded') {
        worst = worseTerminal(worst, state);
        feedbackLines.push(feedbackForEntry(event, entry, state, r));
      } else if (r.stdout !== '') {
        // G-424 ③:成功钩子的 stdout 进 additionalContext 通道(不再无去处)。
        contextLines.push(contextLineForEntry(event, entry, r));
      }
      // 阻断条件:blockOnError && 非零退出(语义逐字同形),另加 exit 2 = 本次阻断(上游约定)。
      if (r.exitCode !== 0 && (blockOnError || r.exitCode === 2)) {
        const ctxOut = joinHookContext(contextLines);
        return {
          proceed: false,
          terminal: state,
          reason: hookBlockReason(`${event} 钩子 "${entry.name}" 阻断`, r),
          feedback: joinHookFeedback(feedbackLines),
          ...(ctxOut !== undefined ? { additionalContext: ctxOut } : {}),
        };
      }
      // 取消打断(G-424):同 runPreToolCall。
      if (signal?.aborted) break;
    }
    const ctxOut = joinHookContext(contextLines);
    return { proceed: true, terminal: worst, feedback: joinHookFeedback(feedbackLines), ...(ctxOut !== undefined ? { additionalContext: ctxOut } : {}) };
  } catch (err) {
    // 旧写法在这里返回 {proceed:true} 后什么都不留 —— "跑没跑过"整格消失,正是本票的立点。
    // proceed 语义保持 true(不因此多拦一次),但终态必须落 result_unknown 并被喊出来。
    const note = err instanceof Error ? err.message : String(err);
    const fb = buildHookFeedback({ event, state: 'result_unknown', note });
    warnOnce(`⚠ runHook(${event}) 在执行链中断,未取到最终结果(${describeHookTerminal('result_unknown')}):${fb}`);
    return { proceed: true, terminal: 'result_unknown', feedback: fb };
  }
}

// ============================================================================
// Hooks 目录自动发现(Wave 3 W3-4,2026-07-22 立)
// re-export discovery.ts 作为统一入口,供 commands/hooks.ts enable/disable 使用
// 完整沙箱执行见 commands/hooks-auto.ts(registerHooksAutoCommand)
// ============================================================================
export {
  discoverHooks,
  listDiscoveredHooks,
  enableHook,
  disableHook,
  getHooksDirs,
  type DiscoveredHook,
  type DiscoveredHookType,
} from './discovery.js';
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
