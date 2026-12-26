// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Subagent 任务分解工具 — 让 Agent 能派生子 agent 执行独立子任务。
 *
 * 灵感来源:参考行业 Agent 框架的 leader/worker agent 模式(leader 派生 worker,独立 context)。
 * 做减法:复用 setupAgentTools + runToolLoop,全局变量跟踪嵌套深度(单用户场景足够)。
 *
 * 使用场景:
 *   - 复杂任务分解("先搜代码再改再测"可拆成独立子任务)
 *   - context 隔离(避免主 context 被子任务的长输出污染)
 *   - 并行探索(派生多个子 agent 分头搜索不同模块)
 *
 * 扩展能力(对齐 AGENTS.md 第 12 节 subagent git 隔离规则):
 *   - isolation='worktree':为 subagent 创建 git worktree 隔离工作区(subagent/<id> 分支)
 *   - resumeFrom=<id>:从 ~/.ihui/subagents/<id>.json 恢复上次 subagent 的 transcript/model
 *   - capabilityMode:4 档能力模式(read-only/read-write/execute/all),优先级高于 persona.allowedTools
 *   - SubagentStart/SubagentStop hook 埋点(与 hooks/index.ts 协同)
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { setBaseUrl } from '@ihui/api-client'
import { registerCliTokenProvider } from '../lib/auth-refresh.js'
import { setupAgentTools, runToolLoop } from '../commands/agent.js'
import type { Tool, ToolResult } from './index.js'
import { createAuditedDangerGate } from './danger-gate-audit.js'
// G-816029:子代理被停/异常结束时,级联结算它自己派生的在飞后台任务(孤儿任务的唯一出口)
import { settleTasksOwnedByAgent, type BackgroundCascadeReason } from './background-registry.js'
import { listTools, clearTools, registerTools } from './index.js'
import { filterToolsForAudience } from './tool-registration.js'
import { runHook } from '../hooks/index.js'
import { beginAskUserEscalationBudget, endAskUserEscalationBudget } from './ask-user.js'
import { injectHostSection } from '../utils/prompt-injection-registry.js'
import {
  newSubagentId,
  saveSubagentState,
  loadSubagentState,
  type SubagentState,
} from '../subagents/state-store.js'
import { reclaimWorktreeMarker } from '../subagents/worktree.js'
// Worktree 并行隔离层:创建/回收实现已抽到 tools/worktree.ts(会话级 enter/exit 工具共用同一套)
import { createIsolatedWorktree, removeIsolatedWorktree, type WorktreeManager } from './worktree.js'
import { PERSONAS_CONTRACTS, type JSONSchema, type MarkdownAgentDefinition } from '../personas/index.js'
// G-426 拍板第三件套「超阈值自动后台化」:转后台落档用的中间态词汇,只引用唯一声明处
import { SUBAGENT_STATUS_DETACHED_IDLE } from '../subagents/types.js'
import {
  isTurnBudgetHit,
  parseSubagentBudget,
  SubagentBudgetExceeded,
  SubagentBudgetLedger,
} from '../subagents/subagent-budget.js'
// 第四十三轮：worktree 产出收割（删除之前把改动落成 patch/清单/摘要三件套）
import { formatHarvestLine, harvestWorktreeChanges } from '../subagents/worktree-harvest.js'
// 第四十四轮：扇出产出合并计划（多份产物能不能一起合、按什么顺序）
import { formatMergePlanLine, loadArtifacts, planMerge } from '../subagents/merge-plan.js'
// 第四十六轮：交付卡（一行里同时给磁盘证据与合并判定，替代只有"跑了/没跑"的清单）
import { renderFanoutSummary } from '../subagents/delivery-card.js'
import type {
  AgentTurnStopReason,
  SubagentPersona,
  CapabilityMode,
  IsolationMode,
  PermissionMode,
} from '@ihui/types'
import { resolveEffectiveOverrides } from '../subagents/precedence.js'
import type { PersonaMap, RoleMap, EffectiveRuntimeConfig } from '../subagents/types.js'
import type { HunkTracker } from '../checkpoints/hunk-tracker.js'

export type { SubagentPersona }

/**
 * 子代理最大嵌套深度。默认 5（产品化档），可用 `IHUI_MAX_SUBAGENT_DEPTH` 在 1..5
 * 内收紧；不设 env 时不再回到旧的 3 层硬顶。上限仍是 5，防止单个回合递归失控。
 */
export function resolveMaxSubagentDepth(raw: string | undefined): number {
  const parsed = raw === undefined ? Number.NaN : Number(raw)
  if (!Number.isInteger(parsed)) return 5
  return Math.min(Math.max(parsed, 1), 5)
}

const MAX_SUBAGENT_DEPTH = resolveMaxSubagentDepth(process.env.IHUI_MAX_SUBAGENT_DEPTH)
const SUBAGENT_MAX_ITERATIONS = 10

/**
 * `dispatch_subagent` 的墙钟预算档。
 *
 * 为什么不直接用默认档(30 分钟)、也不用"不可打断"豁免:
 * 子代理内跑的是**整条 agent loop**(最多 10 轮 × 每轮 1 次采样 + N 枚工具调用),
 * 而 loop 里的每一枚工具调用已经各自被 `executeWithinExecBudget` 收口了 —— 外层再套一个
 * 30 分钟,就会把"10 个正常慢调用叠起来"的合法子代理判成超时(把现有能跑通的功能改红);
 * 但完全不给上限又等于放行本票要消灭的那个形态:若调用点没传父 signal(部分 headless/服务端
 * 宿主),provider 挂起时 `runToolLoop` 里的采样就没有取消通道(父信号已由 `runToolLoop` 注入
 * `ctx.signal`,G-424;无父信号时靠这条封顶兜底)。
 * 所以取封顶档 60 分钟:显著高于"10 轮 × 单枚工具默认档"的合理规模,同时保证一定结算。
 */
const SUBAGENT_EXEC_BUDGET_MS = 60 * 60_000

let subagentDepth = 0

export interface PersonaConfig {
  allowedTools?: string[]
  blockedTools?: string[]
  systemPrompt: string
  maxIterations?: number
  /** WP1:Markdown 子智能体定义声明的默认模型(仅 dispatch_subagent 非 precedence 路径消费)。 */
  model?: string
  input_schema?: JSONSchema
  output_schema?: JSONSchema
}

export const PERSONAS: Record<SubagentPersona, PersonaConfig> = {
  researcher: {
    allowedTools: [
      'read_file',
      'list_dir',
      'grep',
      'glob',
      'codegraph',
      'goto_definition',
      'find_references',
      'fetch_url',
      'web_search',
      'get_diagnostics',
      'run_tests',
    ],
    blockedTools: [
      'write_file',
      'edit_file',
      'delete_file',
      'git_commit',
      'git_add',
      'run_command',
    ],
    systemPrompt:
      '你是 researcher 角色,专注信息收集与分析。只读不写,可使用搜索/读取/代码智能/网络抓取/诊断工具。任务完成后给出结构化调研报告,不要执行任何修改操作。',
    maxIterations: 8,
    input_schema: PERSONAS_CONTRACTS.researcher!.input_schema,
    output_schema: PERSONAS_CONTRACTS.researcher!.output_schema,
  },
  coder: {
    blockedTools: ['git_commit', 'run_command'],
    systemPrompt:
      '你是 coder 角色,专注代码实现。优先使用 write_file/edit_file/file-edit 工具,完成后用 get_diagnostics 验证。不执行 git commit 和危险 shell 命令。',
    maxIterations: 15,
    input_schema: PERSONAS_CONTRACTS.coder!.input_schema,
    output_schema: PERSONAS_CONTRACTS.coder!.output_schema,
  },
  reviewer: {
    allowedTools: [
      'read_file',
      'list_dir',
      'grep',
      'glob',
      'codegraph',
      'goto_definition',
      'find_references',
      'get_diagnostics',
    ],
    blockedTools: [
      'write_file',
      'edit_file',
      'delete_file',
      'git_commit',
      'git_add',
      'run_command',
    ],
    systemPrompt:
      '你是 reviewer 角色,专注代码审查。只读,给出结构化审查报告:问题严重度(P0/P1/P2)+ 文件:行 + 修复建议。不修改任何代码。',
    maxIterations: 6,
    input_schema: PERSONAS_CONTRACTS.reviewer!.input_schema,
    output_schema: PERSONAS_CONTRACTS.reviewer!.output_schema,
  },
  planner: {
    allowedTools: [
      'read_file',
      'list_dir',
      'grep',
      'glob',
      'codegraph',
      'goto_definition',
      'find_references',
    ],
    blockedTools: [
      'write_file',
      'edit_file',
      'delete_file',
      'git_commit',
      'git_add',
      'run_command',
      'run_tests',
    ],
    systemPrompt:
      '你是 planner 角色,专注任务规划与拆解。只读,输出结构化计划:任务列表 + 依赖关系 + 预估难度 + 验收标准。不执行任何实际改动。',
    maxIterations: 5,
  },
  general: {
    systemPrompt: '你是通用 subagent,可使用所有允许的工具完成任务。',
  },
}

/**
 * WP1:把 `.ihui/agents/*.md` 解析出的 Markdown 子智能体定义转成 PersonaConfig 表。
 * 内置 5 角色不可被同名覆盖(冲突项进 skipped,由调用方打可见诊断,不静默吞掉)。
 */
export function buildMarkdownPersonaConfigs(
  definitions: readonly MarkdownAgentDefinition[],
): { personas: Record<string, PersonaConfig>; skipped: Array<{ name: string; reason: string }> } {
  const personas: Record<string, PersonaConfig> = {}
  const skipped: Array<{ name: string; reason: string }> = []
  for (const definition of definitions) {
    if (Object.prototype.hasOwnProperty.call(PERSONAS, definition.name)) {
      skipped.push({ name: definition.name, reason: '与内置角色同名,内置角色不可被覆盖' })
      continue
    }
    personas[definition.name] = {
      ...(definition.allowedTools ? { allowedTools: [...definition.allowedTools] } : {}),
      ...(definition.blockedTools ? { blockedTools: [...definition.blockedTools] } : {}),
      systemPrompt: definition.systemPrompt,
      ...(definition.model ? { model: definition.model } : {}),
      ...(definition.maxIterations !== undefined ? { maxIterations: definition.maxIterations } : {}),
    }
  }
  return { personas, skipped }
}

/** persona 查表:内置优先,其次 Markdown 动态角色;未知返回 undefined。 */
export function personaConfigOf(
  persona: string,
  extraPersonas: Readonly<Record<string, PersonaConfig>> = {},
): PersonaConfig | undefined {
  return (PERSONAS as Readonly<Record<string, PersonaConfig>>)[persona] ?? extraPersonas[persona]
}

/** dispatch_subagent / spawn_parallel 共用的可选 persona 名单(内置在前,动态角色追加在后)。 */
export function listPersonaNames(
  extraPersonas: Readonly<Record<string, PersonaConfig>> = {},
): string[] {
  return [...Object.keys(PERSONAS), ...Object.keys(extraPersonas)]
}

/** precedence 的 persona map:内置兜底 + Markdown 动态角色(无动态角色时返回同一份常量,零回归)。 */
function buildPersonaMapWith(
  extraPersonas: Readonly<Record<string, PersonaConfig>>,
): PersonaMap {
  const extraNames = Object.keys(extraPersonas)
  if (extraNames.length === 0) return PERSONAS_AS_PERSONA_MAP
  return {
    ...PERSONAS_AS_PERSONA_MAP,
    ...Object.fromEntries(
      extraNames.map((name) => [
        name,
        {
          name,
          ...(extraPersonas[name]?.model ? { model: extraPersonas[name]!.model } : {}),
        },
      ]),
    ),
  }
}

/**
 * 把现有 PERSONAS 适配为 precedence 模块所需的 PersonaMap 格式(兜底用)。
 * 现有 PersonaConfig 不含 model / instructions / defaultIsolation,这些字段留 undefined,
 * 让 precedence 链在 role / explicit 层未给出值时自然回落到 parent 层(即 parentOpts.modelId 等)。
 */
const PERSONAS_AS_PERSONA_MAP: PersonaMap = Object.fromEntries(
  Object.keys(PERSONAS).map((name) => [name, { name }]),
)

/**
 * 默认 role map:5 个内置 subagent_type 各对应一个 SubagentRole,
 * 让 precedence 链在用户未传 capabilityMode 时能从 role 层兜底(如 researcher → read-only)。
 * 用户可通过 SubagentParentOptions.customRoles 完全覆盖此映射。
 */
const DEFAULT_ROLES: RoleMap = {
  researcher: { name: 'researcher', defaultCapabilityMode: 'read-only' },
  coder: { name: 'coder', defaultCapabilityMode: 'read-write' },
  reviewer: { name: 'reviewer', defaultCapabilityMode: 'read-only' },
  planner: { name: 'planner', defaultCapabilityMode: 'read-only' },
  general: { name: 'general', defaultCapabilityMode: 'all' },
}

export function applyPersona(
  tools: Tool[],
  persona: string,
  extraPersonas: Readonly<Record<string, PersonaConfig>> = {},
): Tool[] {
  const config = personaConfigOf(persona, extraPersonas)
  if (!config) return tools
  let result = tools
  if (config.allowedTools) {
    result = result.filter((t) => config.allowedTools!.includes(t.name))
  }
  if (config.blockedTools) {
    result = result.filter((t) => !config.blockedTools!.includes(t.name))
  }
  return result
}

const READ_ONLY_TOOLS = [
  'read_file',
  'list_dir',
  'grep',
  'glob',
  'codegraph',
  'goto_definition',
  'find_references',
  'fetch_url',
  'web_search',
  'get_diagnostics',
]

export const CAPABILITY_WHITELISTS: Record<Exclude<CapabilityMode, 'all'>, string[]> = {
  'read-only': READ_ONLY_TOOLS,
  'read-write': [
    ...READ_ONLY_TOOLS,
    'edit_file',
    'write_file',
    'apply_patch',
    'file_edit',
    'delete_file',
  ],
  execute: [
    ...READ_ONLY_TOOLS,
    'edit_file',
    'write_file',
    'apply_patch',
    'file_edit',
    'delete_file',
    'run_command',
    'run_tests',
  ],
}

export function applyCapabilityMode(tools: Tool[], mode: CapabilityMode | undefined): Tool[] {
  if (!mode || mode === 'all') return tools
  const whitelist = CAPABILITY_WHITELISTS[mode]
  // G-816027 fail-closed:mode 是"给了值但不在声明集合内"的未声明枚举 ⇒ 收口到**最窄**档
  // (read-only),不再原样返回未过滤的 tools。旧写法 `if (!whitelist) return tools` 的
  // 实际后果是"没人认识的 capabilityMode 拿到了 'all'"—— 档位名读起来最窄、给到的权限
  // 最宽,而 typecheck / lint / 其余门全都不会红(能力档只在这一处生效)。
  // 刻意不抛:抛会把整枚 dispatch 打成异常结果,而"降档 + 大声一行"既守住最小权限,
  // 又让模型这一轮仍能只读地干活(诊断出口必须响,不许静默降档)。
  if (!whitelist) {
    try {
      process.stderr.write(
        `[subagent] 未声明的 capabilityMode "${String(mode).slice(0, 80)}" ⇒ 按最窄档 read-only 收口(不再默认给全集工具)\n`,
      )
    } catch {
      /* 诊断出口自身抛错不得把收口带崩 */
    }
    return tools.filter((t) => READ_ONLY_TOOLS.includes(t.name))
  }
  return tools.filter((t) => {
    if (mode === 'execute' && t.name.startsWith('git_')) return true
    return whitelist.includes(t.name)
  })
}

/**
 * 子代理结束时要不要级联结算它的后台任务(G-816029)—— 判据唯一出口。
 *
 * 单独成函数的理由不是整洁:走完整条 `dispatch_subagent` 才能验这一格,那种测试会断在
 * 第一处无关依赖上(API / 工具注册 / hooks),证不了判据本身。
 *
 * 三档结论:
 *  - `subagent_cancelled`:父级取消信号已落(`aborted`)或子代理落 `cancelled` 终态。
 *  - `subagent_terminal` :子代理**没正常完成**就结束了(failed)—— task_id 只在它自己的
 *    context 里,父级拿不到,不清就是孤儿。
 *  - `undefined`:正常完成 ⇒ **不动**在飞任务(长跑任务是用户的,不是孤儿)。
 */
/**
 * 子代理结算三态(G-815977 收编):completed/cancelled 两档从回合终态封闭集
 * (@ihui/types 的 AgentTurnStopReason)派生,failed 是本地执行失败档 ——
 * 成员集与收编前的本地字面量联合逐字一致;canonical 改名/删档在此编译期炸出。
 */
type SubagentSettledStatus = Extract<AgentTurnStopReason, 'completed' | 'cancelled'> | 'failed'

export function resolveSubagentCascadeReason(input: {
  stopReason: SubagentSettledStatus
  aborted?: boolean
}): BackgroundCascadeReason | undefined {
  if (input.aborted === true || input.stopReason === 'cancelled') return 'subagent_cancelled'
  if (input.stopReason === 'completed') return undefined
  return 'subagent_terminal'
}

/**
 * G-426 拍板第三件套「超阈值自动后台化 detachParent」的判据唯一出口(纯函数)。
 *
 * 与 resolveSubagentCascadeReason 同一条立论:走完整条 dispatch_subagent 才能验这一格,
 * 那种测试会断在第一处无关依赖上,证不了判据本身 —— 所以判据单独成函数,接线另测。
 *
 * 入参是子代理自己的活动台账:exec-budget 到点时,`距最后一次真实推进的毫秒数`(idleMs)
 * 与名义预算(budgetMs)比较 ——
 *  - `idleMs < budgetMs` ⇒ 到点只可能是**绝对上限**(预算×3)触发,子代理仍在推进 ⇒
 *    `'detach'`:不杀,解除父级取消联动转后台,loop 继续跑到自然终态;
 *  - `idleMs >= budgetMs` ⇒ 空闲窗整段耗尽,真正卡死 ⇒ `'abort'`:照旧中止
 *    (前台照旧拿到带 idleMs/recoverable 的 timeout 结果 —— "无活动的照旧超时")。
 * 边界取等号归 abort:整段预算内没有任何推进 = 判据口径下的卡死,不是"慢"。
 */
type SubagentTimeoutAction = 'detach' | 'abort'

export function resolveSubagentTimeoutAction(input: {
  idleMs: number
  budgetMs: number
}): SubagentTimeoutAction {
  return input.idleMs < input.budgetMs ? 'detach' : 'abort'
}

export interface SubagentParentOptions {
  modelId: string
  apiUrl: string
  apiKey?: string
  workspacePath: string
  /** TaskPrepare 的已授权源根；任务模式下子 Agent 复用同一连接。 */
  workspaceRoots?: readonly string[]
  /** 当前任务副本 id；有值时子 Agent 的文件/命令必须走宿主网关。 */
  taskWorkspaceId?: string
  allowDangerous?: boolean
  sessionId?: string
  isolation?: IsolationMode
  resumeFrom?: string
  capabilityMode?: CapabilityMode
  /** 父会话权限档;与 permissions 同批下传,子代理不落运行期默认档 */
  permissionMode?: PermissionMode
  /** 父会话显式 allow/deny/ask 规则;子代理结构性继承,禁止只透档位不透规则 */
  permissions?: { allow?: string[]; deny?: string[]; ask?: string[] }
  keepWorktree?: boolean
  /** 是否启用 worktree CoW 快路径(对应 settings.worktreeFastPath.enabled,默认 false 走原 git worktree add) */
  worktreeFastPathEnabled?: boolean
  /** 启用 precedence 链(默认 false,渐进式启用)。关闭时走原有逻辑,零回归。 */
  precedenceEnabled?: boolean
  /** HunkTracker(可选,透传给子 agent 的 file-edit 工具,启用 hunk 级冲突检测 + 改动归属追踪) */
  hunkTracker?: HunkTracker
  /**
   * WorktreeManager(可选)— Git Worktree 并行隔离层。
   * 提供后 isolation='worktree' 时优先走 WorktreeManager 创建隔离工作区
   * (目录 .worktrees/<agent-id>,分支 agent-wt-<uuid8>,并发不冲突),
   * 任务完成后自动输出 worktree diff 供主 agent 审阅合并;未提供时走原有逻辑,零回归。
   */
  worktreeManager?: WorktreeManager
  /** 自定义 role map(覆盖默认 DEFAULT_ROLES,仅在 precedenceEnabled=true 时生效) */
  customRoles?: RoleMap
  /** 自定义 persona map(覆盖默认 PERSONAS_AS_PERSONA_MAP,仅在 precedenceEnabled=true 时生效) */
  customPersonas?: PersonaMap
  /**
   * WP1:Markdown 子智能体定义(.ihui/agents/*.md)转成的动态角色表。
   * 内置 5 角色优先(同名冲突在装配时已剔除),只影响 dispatch_subagent 的 persona 可选值与查表。
   */
  markdownPersonas?: Readonly<Record<string, PersonaConfig>>
}

export function createSubagentTool(parentOpts: SubagentParentOptions): Tool {
  const markdownPersonas = parentOpts.markdownPersonas ?? {}
  const personaNames = listPersonaNames(markdownPersonas)
  return {
    name: 'dispatch_subagent',
    description:
      '派生子 agent 执行独立子任务(有独立 context,适合并行/隔离任务)。嵌套深度不超过 3 层。参数:task(任务描述,应清晰、独立、可验证),persona(角色预设:researcher/coder/reviewer/planner/general,自动配置工具白名单和 system prompt,默认 general),tools(额外工具白名单,与 persona 叠加过滤,可选),maxIterations(最大迭代数,可选,默认按 persona 或 10)。扩展参数:isolation(none/worktree,启用 git worktree 隔离工作区),resumeFrom(subagent id,从持久化状态恢复 transcript 继续),capabilityMode(read-only/read-write/execute/all,覆盖 persona 工具白名单),keepWorktree(成功后是否保留 worktree,默认 false)。',
    dangerLevel: 'read',
    contract: {
      shape: { visibleToProvider: true, input: { type: 'object' } },
      permission: {
        permissionKey: 'agent.dispatch',
        reason:
          '派生子 agent 执行独立子任务(独立 context):子 agent 的写操作由它自己的工具契约逐枚判定,本层不重复要批;本身不 fork 系统进程',
        riskLevel: 'read',
        effectScope: 'workspace',
        requiresApproval: false,
      },
      resultBudget: {
        inlineLimitBytes: 16 * 1024,
        providerVisibleLimitBytes: 8 * 1024,
        policy: 'truncate',
        preview: { bytes: 2048, lines: 40, from: 'head' },
      },
    },
    // 见 SUBAGENT_EXEC_BUDGET_MS 的推导:整条子 loop 一档,取封顶值而不是默认值
    execBudget: { ms: SUBAGENT_EXEC_BUDGET_MS },
    parameters: {
      task: { type: 'string', description: '子任务描述(应清晰、独立、可验证)' },
      persona: {
        type: 'string',
        enum: personaNames,
        description: '子代理角色预设,自动配置工具白名单和 system prompt',
      },
      tools: {
        type: 'array',
        items: { type: 'string', description: '允许的工具名' },
        description: '允许子 agent 使用的工具名白名单(与 persona 叠加,可选,默认全部)',
      },
      maxIterations: {
        type: 'number',
        description: '最大迭代数(可选,默认按 persona 配置或 10)',
      },
      budget: {
        type: 'object',
        description:
          '资源预算(可选):maxTurns=最大回合数,maxTokens=采样 token 上限(回合末记账),maxToolCalls=工具调用上限(超额即停)',
        properties: {
          maxTurns: { type: 'number', description: '最大回合数(正整数)' },
          maxTokens: { type: 'number', description: '采样 token 上限(正整数,回合末记账)' },
          maxToolCalls: { type: 'number', description: '工具调用上限(正整数,超额即停)' },
        },
      },
      isolation: {
        type: 'string',
        enum: ['none', 'worktree'],
        description: '隔离模式:none=同工作区,worktree=git worktree 隔离(subagent/<id> 分支)',
      },
      resumeFrom: {
        type: 'string',
        description: '从持久化 subagent 状态恢复(传入上次 subagent 的 id)',
      },
      capabilityMode: {
        type: 'string',
        enum: ['read-only', 'read-write', 'execute', 'all'],
        description:
          '能力模式,覆盖 persona 工具白名单。read-only=只读,read-write=读写,execute=读写+命令,all=全部',
      },
      keepWorktree: {
        type: 'boolean',
        description:
          'worktree 隔离模式下,subagent 成功完成后是否保留 worktree(默认 false,自动清理)',
      },
    },
    required: ['task'],
    async execute(args, outerCtx): Promise<ToolResult> {
      const task = args.task as string
      if (!task) return { success: false, output: '', error: '缺少 task 参数' }

      if (subagentDepth >= MAX_SUBAGENT_DEPTH) {
        return {
          success: false,
          output: '',
          error: `子 agent 嵌套深度超过 ${MAX_SUBAGENT_DEPTH} 层,已拒绝(防止递归失控)`,
        }
      }

      let budget: SubagentBudgetLedger
      try {
        budget = new SubagentBudgetLedger(parseSubagentBudget(args.budget))
      } catch (err) {
        return {
          success: false,
          output: '',
          error: `预算参数非法: ${errorMessage(err)}`,
        }
      }

      const persona = (args.persona as SubagentPersona) ?? 'general'
      const personaConfig = personaConfigOf(persona, markdownPersonas)
      if (!personaConfig) {
        return {
          success: false,
          output: '',
          error: `未知 persona: ${String(args.persona)}(可用:${personaNames.join(' / ')})`,
        }
      }
      const userMaxIterations = args.maxIterations as number | undefined
      const userTools = args.tools as string[] | undefined

      let isolation =
        (args.isolation as IsolationMode | undefined) ?? parentOpts.isolation ?? 'none'
      const resumeFrom = (args.resumeFrom as string | undefined) ?? parentOpts.resumeFrom
      let capabilityMode =
        (args.capabilityMode as CapabilityMode | undefined) ?? parentOpts.capabilityMode
      const keepWorktree =
        (args.keepWorktree as boolean | undefined) ?? parentOpts.keepWorktree ?? false
      const parentId = parentOpts.sessionId ?? process.env.IHUI_SESSION_ID ?? 'cli'

      // P1-2 Subagent precedence:feature flag 默认关闭,关闭时走原有逻辑(零回归);
      // 开启时按 4 层短路链(explicit > role > persona > parent)解析 model / capabilityMode / isolation。
      let modelId = parentOpts.modelId
      // WP1:Markdown 角色声明了默认模型,且调用方没有显式给 model ⇒ 作为默认模型生效。
      if (parentOpts.precedenceEnabled !== true && args.model === undefined && personaConfig.model) {
        modelId = personaConfig.model
      }
      if (parentOpts.precedenceEnabled === true) {
        const roleMap = parentOpts.customRoles ?? DEFAULT_ROLES
        const personaMap = parentOpts.customPersonas ?? buildPersonaMapWith(markdownPersonas)
        const effective: EffectiveRuntimeConfig = resolveEffectiveOverrides(
          {
            model: args.model as string | undefined,
            persona: args.persona as string | undefined,
            capabilityMode: args.capabilityMode as CapabilityMode | undefined,
            isolation: args.isolation as IsolationMode | undefined,
          },
          roleMap[persona],
          personaMap,
          parentOpts.workspacePath,
          persona,
        )
        // 只在 effective 给出值时覆盖(保留 undefined=回落到 parent 层的语义);
        // isolation 例外:effective 总有值(默认 'none'),但 'subprocess' 在现有代码中
        // 等同 'none'(不创建 worktree),用 cast 收窄到 @ihui/types 的 IsolationMode 联合。
        if (effective.model !== undefined) modelId = effective.model
        if (effective.capabilityMode !== undefined) capabilityMode = effective.capabilityMode
        isolation = effective.isolation as IsolationMode
        // G-1106297 两案共识的中间态(补档/删档由 CLI 沙箱线持有人裁决,本告警不预判方向):
        // 'subprocess' 档在执行层等同 'none'(不创建 worktree,靠上面的 cast 收窄进两档
        // 联合)——显式告警防"picker 接受、执行层静默无隔离"的假档静默传播。precedence
        // 链的 explicit/role/persona 三源都经 L362 出口,在此判一次即全覆盖。
        if (effective.isolation === 'subprocess') {
          try {
            process.stderr.write(
              `[subagent] isolation='subprocess' 尚无独立实现,本次执行等同 'none'(同工作区无隔离)——CLI 沙箱线待落地(G-1106297)\n`,
            )
          } catch {
            /* 诊断出口自身抛错不得把执行带崩 */
          }
        }
        // G-395 请求档 vs 实得档留痕:降档不再静默,出处标签直接进日志面。
        // 留痕只由 precedence.ts 一处生成,本消费方读同一出口,不复算。
        if (effective.effortDowngrade) {
          const d = effective.effortDowngrade
          try {
            process.stderr.write(
              `[subagent] reasoningEffort 降档留痕(G-395):请求档 '${d.requested}'(${d.requestedSource.layer}:${d.requestedSource.origin})⇒ 实得档 '${d.effective ?? '(无)'}'(${d.effectiveSource.layer}:${d.effectiveSource.origin}),原因 ${d.reason}\n`,
            )
          } catch {
            /* 诊断出口自身抛错不得把执行带崩 */
          }
        }
      }

      const subagentId = resumeFrom ?? newSubagentId()

      let resumedState: SubagentState | null = null
      if (resumeFrom) {
        resumedState = loadSubagentState(resumeFrom)
        if (!resumedState) {
          return {
            success: false,
            output: '',
            error: `resumeFrom 失败:未找到 subagent 状态 ${resumeFrom}`,
          }
        }
      }

      let effectiveWorkspace = parentOpts.workspacePath
      let worktreeCreated = false
      // 任务副本里的 worktree 隔离会把子 Agent 的写目标换到任务副本之外，
      // 而当前连接只持有 TaskPrepare 的副本句柄 ⇒ 直接拒绝，不能假装还在网关里。
      if (parentOpts.taskWorkspaceId && isolation === 'worktree') {
        return {
          success: false,
          output: '',
          error:
            '任务副本模式暂不支持 worktree 隔离子 Agent；请先发布/放弃任务，或改用 isolation=none',
        }
      }
      // WorktreeManager 注入标记:走 manager 创建/清理,并在完成后输出 diff 供主 agent 合并
      let usedWorktreeManager = false
      let worktreeBranch: string | undefined
      if (isolation === 'worktree') {
        if (resumedState?.worktreePath && resumedState.worktreePath.length > 0) {
          effectiveWorkspace = resumedState.worktreePath
        } else if (parentOpts.worktreeManager) {
          // 路径 A(可选注入):WorktreeManager 统一隔离层(.worktrees/<id> 目录 + agent-wt-<uuid8> 分支)
          try {
            const wt = await createIsolatedWorktree({
              sourcePath: parentOpts.workspacePath,
              agentId: subagentId,
              manager: parentOpts.worktreeManager,
            })
            effectiveWorkspace = wt.path
            worktreeBranch = wt.branch
            worktreeCreated = true
            usedWorktreeManager = true
          } catch (err) {
            return {
              success: false,
              output: '',
              error: `worktree 创建失败: ${errorMessage(err)}`,
            }
          }
        } else {
          // 路径 B(原有逻辑):feature flag 关闭(默认)走原 git worktree add;启用时走 CoW 快路径+ fallback
          try {
            const wt = await createIsolatedWorktree({
              sourcePath: parentOpts.workspacePath,
              agentId: subagentId,
              parentId,
              fastPathEnabled: parentOpts.worktreeFastPathEnabled === true,
            })
            effectiveWorkspace = wt.path
            worktreeCreated = true
          } catch (err) {
            return {
              success: false,
              output: '',
              error: `worktree 创建失败: ${errorMessage(err)}`,
            }
          }
        }
      }

      const state: SubagentState = {
        id: subagentId,
        parentId,
        persona,
        capabilityMode: capabilityMode ?? 'all',
        isolation,
        worktreePath: isolation === 'worktree' ? effectiveWorkspace : undefined,
        transcript: resumedState?.transcript ?? [],
        toolState: resumedState?.toolState,
        model: resumedState?.model ?? modelId,
        status: 'running',
        startedAt: resumedState?.startedAt ?? new Date().toISOString(),
      }
      saveSubagentState(state)

      // G-706: createSession 提交 ⇒ 立刻解除清理武装 —— 回收落盘 marker。
      // 此后任何后置小失败都不许 rm -rf 已提交数据(失败半径止于提交点):
      // marker 撤下后启动对账只会走"证明不了⇒保留"臂,永不再把这个目录当可删的自有残留。
      if (worktreeCreated && isolation === 'worktree') {
        reclaimWorktreeMarker(effectiveWorkspace)
      }

      runHook('subagentStart', {
        workspacePath: effectiveWorkspace,
        sessionId: parentId,
        subagentId,
        subagentType: persona,
        toolArgs: { task, isolation, capabilityMode, resumeFrom },
      })

      subagentDepth++
      // Per-ask escalation budget window: one dispatch_subagent task = one ask
      // (upstream workflow "ask"). Nested dispatches (depth > 1) belong to the
      // same top-level ask and keep its window; concurrent siblings share it
      // (begin is a no-op while a window is already open). The 4th ask inside
      // the window is refused as a plain result, not an error — see ask-user.ts.
      beginAskUserEscalationBudget()
      let stopReason: SubagentSettledStatus = 'completed'
      let stopError: string | undefined
      // G-426:exec-budget 到点且仍在推进 ⇒ 转后台(置位见下方 onOuterAbort);
      // 外层 finally 的级联判据与完成通知都要读它,所以声明必须在这一层(跨过内层 try)。
      let detachedToBackground = false
      try {
        setBaseUrl(parentOpts.apiUrl)
        // 凭据续期单点:子代理会覆写全局 provider,这里不接上 refreshAccessToken,
        // dispatch_subagent 之后主会话的 401 自愈就跟着一起没了(六个注册点必须同源)
        registerCliTokenProvider({ baseUrl: parentOpts.apiUrl, startupToken: parentOpts.apiKey })

        const { systemPrompt, ctx } = await setupAgentTools({
          workspacePath: effectiveWorkspace,
          workspaceRoots: parentOpts.workspaceRoots,
          taskWorkspaceId: parentOpts.taskWorkspaceId,
          silent: true,
          // P3 修复:档位与规则必须同批下传;只传 permissionMode 会让 --disallowed-tools
          // 在子代理里结构性失效(落到运行期默认档 'default')。
          ...(parentOpts.permissionMode !== undefined
            ? { permissionMode: parentOpts.permissionMode }
            : {}),
          ...(parentOpts.permissions !== undefined ? { permissions: parentOpts.permissions } : {}),
          // 会话级旁路事实随子 ctx 下发,工具层披露可追溯(L7905 收口;与下方 gate 的 flag 继承同源)
          allowDangerous: parentOpts.allowDangerous,
          // 策略收口到唯一出口:子代理内无人可问 ⇒ 无 prompt,继承父进程 flag;未开即 denied(fail-closed,与旧行为逐路径等价)
          // 86H:子代理里的危险放行同样要进链,归属记父会话 id(parentId)——
          // 否则"父没批、子代理自己放行"这一型在审计面上完全不可见。
          confirmDangerous: createAuditedDangerGate({
            allowDangerous: parentOpts.allowDangerous === true,
            silent: true,
            auditSessionId: parentId,
          }),
          hunkTracker: parentOpts.hunkTracker,
          agentId: subagentId,
          subagentParent: {
            modelId,
            apiUrl: parentOpts.apiUrl,
            apiKey: parentOpts.apiKey,
            allowDangerous: parentOpts.allowDangerous,
            hunkTracker: parentOpts.hunkTracker,
            ...(parentOpts.markdownPersonas && Object.keys(parentOpts.markdownPersonas).length > 0
              ? { markdownPersonas: parentOpts.markdownPersonas }
              : {}),
          },
        })

        const savedTools = listTools()
        let filteredTools: Tool[]
        if (capabilityMode) {
          filteredTools = applyCapabilityMode(savedTools, capabilityMode)
        } else {
          filteredTools = applyPersona(savedTools, persona, markdownPersonas)
        }
        if (userTools && userTools.length > 0) {
          filteredTools = filteredTools.filter((t) => userTools.includes(t.name))
        }
        // 注册三段式③:发布面。缺省(publish 未声明)= 全部可见;显式 publish:['main']
        // 的工具不进子代理清单,避免“主代理能调、子代理也能调”的隐式继承。
        filteredTools = filterToolsForAudience(filteredTools, 'subagent')
        const registryChanged = filteredTools.length !== savedTools.length
        if (registryChanged) {
          clearTools()
          registerTools(filteredTools)
        }

        try {
          // 人格段是**以宿主名义进子代理 system prompt** 的段:上一手只把主代理的注入面收了口,
          // 子代理这侧仍是裸拼 ⇒ 同一型提示两侧不同源(本仓最高频的漂移形态)。
          const personaSection = injectHostSection('subagent_persona', personaConfig.systemPrompt, {
            kind: 'host_directive',
          })
          const finalSystemPrompt = personaSection + '\n\n' + systemPrompt
          const baseMaxIterations =
            userMaxIterations ?? personaConfig.maxIterations ?? SUBAGENT_MAX_ITERATIONS
          const effectiveMaxIterations =
            budget.limits.maxTurns === undefined
              ? baseMaxIterations
              : Math.min(baseMaxIterations, budget.limits.maxTurns)

          const messages = [
            { role: 'system' as const, content: finalSystemPrompt },
            { role: 'user' as const, content: task },
          ]

          // G-426 无活动空闲超时:子 loop 的每一段真实推进(流式输出块/工具调用开始/工具结果)
          // 都回报给外层执行窗,把 `executeWithinExecBudget` 的预算定时器重排回完整预算 ——
          // 仍在推进的慢子代理不再被墙钟杀,真正卡死的才会超时(错误带 idleMs/recoverable);
          // outerCtx.reportExecActivity 缺席(无预算窗)时三个钩子全为 no-op,与改前逐字等价。
          // (钩子定义在 runToolLoop 块外,注释留块外:守门 123 的 S1e 对该块有 800 字符窗口。)
          //
          // G-426 拍板第三件套「超阈值自动后台化 detachParent」:子 loop 的取消通道收进自持的
          // loopAbort,外层 signal 只经 onOuterAbort 转发。exec-budget 到点(reason 前缀
          // `ihui:exec-budget:`,唯一生成处在 tools/index.ts enterGrace;若前缀漂移则按父取消
          // 处理,行为退回改前的"到点即杀",fail-safe)且活动台账显示仍在推进 ⇒ 判据出口判
          // 'detach':解绑外层监听(此后前台取消再无通道能到达 loopAbort —— 前台取消不再杀它)、
          // 状态落 detached_idle、loop 继续跑到自然终态(状态库/subagentStop hook 回收,
          // 前台已由预算窗代结算出 recoverable 的 timeout 结果);真无活动或父级真取消 ⇒ 照旧
          // 中止,与改前逐字同形。
          const loopAbort = new AbortController()
          let lastSubagentActivityAt = Date.now()
          const touchSubagentActivity = (): void => {
            lastSubagentActivityAt = Date.now()
            outerCtx.reportExecActivity?.()
          }
          const onOuterAbort = (): void => {
            const reason: unknown = outerCtx.signal?.reason
            const budgetFired =
              reason instanceof Error && reason.message.startsWith('ihui:exec-budget:')
            const action = budgetFired
              ? resolveSubagentTimeoutAction({
                  idleMs: Date.now() - lastSubagentActivityAt,
                  budgetMs: SUBAGENT_EXEC_BUDGET_MS,
                })
              : 'abort'
            if (action === 'detach') {
              detachedToBackground = true
              outerCtx.signal?.removeEventListener('abort', onOuterAbort)
              const runningState = loadSubagentState(subagentId)
              if (runningState) {
                runningState.status = SUBAGENT_STATUS_DETACHED_IDLE
                saveSubagentState(runningState)
              }
              process.stderr.write(
                `[subagent ${subagentId}] exec budget exhausted while still progressing; detached to background` +
                  ` (foreground cancel no longer kills it; final state lands in the subagent state store)\n`,
              )
              return
            }
            loopAbort.abort(reason instanceof Error ? reason : new Error('ihui:subagent-cancelled'))
          }
          if (outerCtx.signal) {
            // 已在窗内被 abort(如预算到点早于本段执行)⇒ abort 事件不会再派发,必须当场
            // 走一遍同一判据,否则取消永远到不了子 loop(旧直传 signal 的写法没有这个洞)。
            if (outerCtx.signal.aborted) onOuterAbort()
            else outerCtx.signal.addEventListener('abort', onOuterAbort, { once: true })
          }
          const result = await runToolLoop({
            modelId,
            messages,
            ctx,
            maxIterations: effectiveMaxIterations,
            // 取消下发:父取消/exec-budget 到点经 onOuterAbort 转发进自持 loopAbort(见上),
            // `runToolLoop` 把它同时喂给采样调用 ⇒ provider 挂起时这一枚子 loop 不再无限等。
            // 无外层 signal 时传 undefined,与改前逐字等价(signal 本就是可选形参)。
            signal: outerCtx.signal ? loopAbort.signal : undefined,
            onDelta: touchSubagentActivity,
            onToolCall: () => {
              touchSubagentActivity()
              // 工具调用额度在这里扣:第 limit+1 次直接抛,runToolLoop 捕获后
              // 以 error 终态返回;调用方在结果处把它改写成结构化 budget 结论。
              budget.recordToolCall()
            },
            onToolResult: touchSubagentActivity,
          })

          budget.recordTurns(result.iterations)
          const tokenExhaustion = budget.recordTokens(result.usage?.totalTokens ?? 0)
          const exhausted = budget.exhaustion() ?? tokenExhaustion
          const turnLimitHit = isTurnBudgetHit({
            maxTurns: budget.limits.maxTurns,
            stopReason: result.stopReason,
            effectiveMaxIterations,
            iterations: result.iterations,
          })
          if (exhausted || turnLimitHit) {
            const detail =
              exhausted !== null
                ? `${exhausted.kind}: ${exhausted.used}/${exhausted.limit}`
                : `turns: ${result.iterations}/${budget.limits.maxTurns}`
            stopReason = 'failed'
            stopError = `子 agent 预算耗尽(${detail})`
            return {
              success: false,
              output: '',
              error: stopError,
              errorType: 'budget_exhausted',
            }
          }

          const text = result.assistantText.trim()
          if (!text) {
            stopReason = 'failed'
            stopError = `子 agent 未返回内容(stopReason: ${result.stopReason}, ${result.iterations} 轮)`
            return {
              success: false,
              output: '',
              error: stopError,
            }
          }

          if (result.stopReason === 'error' || result.stopReason === 'budget_limited') {
            stopReason = 'failed'
            stopError = `stopReason: ${result.stopReason}`
          }

          const summary =
            text.length > 2000
              ? text.slice(0, 2000) + '\n...(子 agent 输出超过 2000 字符,已截断)'
              : text

          // WorktreeManager 隔离:任务完成后输出 worktree diff,供主 agent 审阅合并
          //
          // 第四十三轮改口:先把产出**收割落盘**(patch/清单/摘要),再把一行结论并进输出。
          // 此前只有 manager 路径把整段 diff 塞进 output（几千行一起吃上下文），
          // 非 manager 路径则连 diff 都没有 —— 收尾直接 remove 等于白干。
          // harvest 失败或不可用时**回退到旧 diffSection**,不因新机制缺席而丢信息。
          let harvestSection = ''
          let harvestPatchPath: string | null = null
          if (worktreeCreated && isolation === 'worktree') {
            try {
              const harvest = harvestWorktreeChanges({
                worktreePath: effectiveWorkspace,
                sourcePath: parentOpts.workspacePath,
                agentId: subagentId,
              })
              harvestSection = `\n\n${formatHarvestLine(harvest)}`
              harvestPatchPath = harvest.patchPath
              if (harvest.summaryPath !== null) {
                harvestSection += `\n[产出摘要] ${harvest.summaryPath}`
              }
              // 第四十四轮:父工作区里若已经堆了多份产出,同一条结论里告诉主 agent 它们能不能合。
              // 少于两份时闭嘴 —— 单份自己就是全部,再喊一句"可以合"只是噪声。
              try {
                const plan = planMerge(loadArtifacts(parentOpts.workspacePath))
                if (plan.artifacts.length > 1) harvestSection += `\n${formatMergePlanLine(plan)}`
              } catch {
                // 计划算不出来不影响收割本身的结论
              }
            } catch (harvestError) {
              harvestSection = `\n\n[产出收割异常] ${errorMessage(harvestError)}`
            }
          }

          let diffSection = ''
          if (harvestPatchPath === null && usedWorktreeManager && parentOpts.worktreeManager) {
            try {
              const wtDiff = parentOpts.worktreeManager.diff(subagentId)
              if (wtDiff.trim().length > 0) {
                diffSection = `\n\n[worktree diff — 分支 ${worktreeBranch ?? 'agent-wt-*'},供主 agent 审阅合并]\n${wtDiff}`
              }
            } catch {
              // diff 失败不阻塞子 agent 结果返回
            }
          }

          return {
            success: result.stopReason !== 'error',
            output: `[子 agent 完成 — ${result.iterations} 轮, stopReason: ${result.stopReason}]\n${summary}${diffSection}${harvestSection}`,
          }

          return {
            success: result.stopReason !== 'error',
            output: `[子 agent 完成 — ${result.iterations} 轮, stopReason: ${result.stopReason}]\n${summary}${diffSection}`,
          }
        } finally {
          if (registryChanged) {
            clearTools()
            registerTools(savedTools)
          }
        }
      } catch (err) {
        stopReason = 'failed'
        if (err instanceof SubagentBudgetExceeded) {
          stopError = `子 agent 预算耗尽(${err.exhaustion.kind}: ${err.exhaustion.used}/${err.exhaustion.limit})`
          return {
            success: false,
            output: '',
            error: stopError,
            errorType: 'budget_exhausted',
          }
        }
        stopError = errorMessage(err)
        return {
          success: false,
          output: '',
          error: `子 agent 执行失败: ${stopError}`,
        }
      } finally {
        subagentDepth--
        // Close the budget window only when the whole top-level ask (including
        // nested dispatches) has settled, so a concurrent sibling keeps it open.
        if (subagentDepth === 0) endAskUserEscalationBudget()

        const endedAt = new Date().toISOString()
        const finalState = loadSubagentState(subagentId)
        if (finalState) {
          finalState.status = stopReason
          finalState.endedAt = endedAt
          if (stopError) finalState.error = stopError
          saveSubagentState(finalState)
        }

        runHook('subagentStop', {
          workspacePath: effectiveWorkspace,
          sessionId: parentId,
          subagentId,
          subagentType: persona,
          reason: stopReason,
          error: stopError,
        })

        // G-426:转后台子代理的自然终态必须出声回收 —— 前台早在预算到点时拿到了
        // recoverable 的 timeout 结果,这里的是"后来跑完了"的唯一通知面(状态库已落
        // 真终态,resumeFrom=<id> 可续;ASCII 文案,守门 70 棘轮不新增中文行)。
        if (detachedToBackground) {
          process.stderr.write(
            `[subagent ${subagentId}] detached subagent settled: stopReason=${stopReason}` +
              ` (foreground already returned a recoverable timeout; final state persisted under id ${subagentId})\n`,
          )
        }

        // G-816029:子代理**没有正常完成**时,它自己派生的在飞后台任务由宿主级联结算。
        // 为什么必须在这里做:子代理与父级 context 隔离,`run_command background` 拿到的
        // task_id 只写在子代理自己的 transcript 里 ⇒ 父级既不知道有这些任务、也没有别的
        // 入口去停它们;不结算就是注册表里没人认领的孤儿(上游同族机制是
        // `cancelRunningRuntimeBackgroundTasks`)。正常完成一律不动 —— 把级联写成无条件
        // 清账,等于杀掉用户让子代理起的长跑构建/服务(反向用例见
        // `apps/cli/tests/subagent-cascade-background.test.ts`)。
        // G-426:exec-budget 到点会 abort 外层合成 signal,但转后台(detachedToBackground)
        // 的子代理并没有被取消 —— 外层 signal 的 aborted 对它只是"前台已放手",不得当作
        // 取消归因,否则自然完成的转后台子代理会被误清账(与"正常完成一律不动"同一条)。
        const cascadeReason = resolveSubagentCascadeReason({
          stopReason,
          aborted: outerCtx.signal?.aborted === true && !detachedToBackground,
        })
        if (cascadeReason) {
          try {
            const report = await settleTasksOwnedByAgent(subagentId, cascadeReason)
            // "发了信号但没等到终态"必须喊出来:未确认不等于已结束(与 killTask 三态同口径)
            if (report.unknown.length > 0) {
              process.stderr.write(
                `[subagent] 级联结算(${cascadeReason})有 ${report.unknown.length}/${report.inFlightAtEntry} 枚未确认终态: ${report.unknown.join(', ')} —— 未确认不等于已结束\n`,
              )
            }
          } catch (err) {
            // 结算失败不得把子代理的收尾整块带崩(worktree 清理与状态落库还在后面),但必须响
            process.stderr.write(
              `[subagent] 级联结算其后台任务失败(${cascadeReason}): ${errorMessage(err)}\n`,
            )
          }
        }

        if (worktreeCreated && isolation === 'worktree') {
          if (stopReason === 'completed' && !keepWorktree) {
            try {
              // 创建/回收共用同一出口(与会话级 enter/exit 工具同一实现):
              // manager 路径 remove 并清理 agent-wt-* 分支,之后补既有 prune;非 manager 路径走 removeWorktree
              removeIsolatedWorktree({
                sourcePath: parentOpts.workspacePath,
                agentId: subagentId,
                path: effectiveWorkspace,
                viaManager: usedWorktreeManager,
                manager: parentOpts.worktreeManager,
                force: true,
              })
            } catch {
              // worktree 清理失败不阻塞主流程,保留供后续手动清理(cleanupStale 兜底)
            }
          }
        }
      }
    },
  }
}

// ───────────────────────────── spawn_parallel 工具 ─────────────────────────────
// 扩展:让 Agent 能并行 fork N 个子进程跑子 agent(真并行,非单进程 async)。
// 与 dispatch_subagent(单进程 async executor)互补:需要 OS 级真并行时用 spawn_parallel。

import {
  spawnParallel as spawnParallelTopology,
  type Topology,
} from '../commands/subagent-collab.js'
// 并发档位单一出口:模型填入值的钳制与默认值都只写在那里
import {
  resolveMaxConcurrency,
  MAX_CONCURRENCY,
  MIN_CONCURRENCY,
} from '../subagents/concurrency-budget.js'
import type { SubagentSpawnRequest, SubagentSpawnResponse } from '@ihui/types'
import {
  assignTeamTask,
  createTeamTaskBoard,
  readTeamTaskSpecs,
  renderTeamTaskBoard,
  settleTeamTask,
  type TeamTaskBoard,
} from '../subagents/shared-task-board.js'
import { sendSubagentFollowup } from '../subagents/worker-pool.js'

/**
 * 创建 subagent_message 工具 —— 双向消息的「主 → 子」那一半（2026-11-30）。
 *
 * 语义边界（不冒充实时插话）：指令投递到子进程 IPC 队列，在它的**轮次边界**消费，
 * 不会切开正在跑的工具循环。子代理会把上一段的结论带进新一轮，所以是"接着干"，
 * 不是"重头再来"。目标 id 已退出时明确报错，不静默丢弃。
 */
export function createSubagentMessageTool(): Tool {
  return {
    name: 'subagent_message',
    description:
      '给仍在运行的子代理追加一条指令(双向消息)。子代理会在当前回合结束后带着上一段结论继续执行;目标已退出/不存在会明确报错。',
    dangerLevel: 'write',
    contract: {
      shape: { visibleToProvider: true, input: { type: 'object' } },
      permission: {
        permissionKey: 'agent.messageSubagent',
        reason: '向运行中的子代理追加指令,改变其后续动作',
        riskLevel: 'write',
        effectScope: 'none',
        requiresApproval: false,
      },
      resultBudget: {
        inlineLimitBytes: 2048,
        providerVisibleLimitBytes: 1024,
        policy: 'truncate',
        preview: { bytes: 512, lines: 8, from: 'head' },
      },
    },
    parameters: {
      subagentId: {
        type: 'string',
        description: '目标子代理 id(spawn_parallel / dispatch_subagent 返回的那个)',
      },
      text: { type: 'string', description: '追加指令原文(一句话交代要补什么)' },
    },
    required: ['subagentId', 'text'],
    async execute(args): Promise<ToolResult> {
      const subagentId = typeof args.subagentId === 'string' ? args.subagentId.trim() : ''
      const text = typeof args.text === 'string' ? args.text.trim() : ''
      if (subagentId === '') return { success: false, output: '', error: '缺少 subagentId' }
      if (text === '') return { success: false, output: '', error: '缺少 text(追加指令不能为空)' }
      const sent = sendSubagentFollowup(subagentId, text)
      if (!sent.ok) {
        return { success: false, output: '', error: sent.reason ?? '投递失败' }
      }
      return {
        success: true,
        output: `已向 ${subagentId} 投递追加指令(轮次边界生效): ${text}`,
      }
    },
  }
}

/**
 * 创建 spawn_parallel 工具 — 让 Agent 能并行 fork N 个子进程跑子 agent。
 *
 * dangerLevel: 'dangerous'(fork 子进程,消耗系统资源)。
 *
 * 与 dispatch_subagent 区别:
 *   - dispatch_subagent:单进程 async executor(共享事件循环,非真并行)
 *   - spawn_parallel:fork 子进程(OS 级真并行,独立 V8 isolate + 事件循环)
 *
 * 参数:
 *   - requests: SubagentSpawnRequest[](每个含 persona/task/model/isolation/maxIterations/timeoutSeconds)
 *   - topology: 协作拓扑(star/mesh/chain/hierarchical,默认 star)
 *   - maxWorkers: 最大并发(未传按 CPU 推导,传入钳到 [MIN, MAX],见 subagents/concurrency-budget.ts)
 */
export function createSpawnParallelTool(parentOpts: SubagentParentOptions): Tool {
  const markdownPersonas = parentOpts.markdownPersonas ?? {}
  const personaNames = listPersonaNames(markdownPersonas)
  return {
    name: 'spawn_parallel',
    description:
      '并行 fork N 个子进程跑子 agent(真并行,OS 级独立进程,非单进程 async)。适合需要真正并行的多子任务场景。每个请求含 persona(角色)/task(任务)/model(模型)/isolation(none/worktree)/maxIterations/timeoutSeconds。可选 topology(star/mesh/chain/hierarchical)和 maxWorkers(并发上限)。',
    dangerLevel: 'dangerous',
    contract: {
      shape: { visibleToProvider: true, input: { type: 'object' } },
      permission: {
        permissionKey: 'agent.spawnParallel',
        reason: '并行 fork N 个 OS 级子进程跑子 agent,消耗系统资源(CPU/内存),危险动作须人确认',
        riskLevel: 'dangerous',
        effectScope: 'system',
        requiresApproval: false,
        confirmation: { mode: 'interactive' },
      },
      resultBudget: {
        inlineLimitBytes: 16 * 1024,
        providerVisibleLimitBytes: 8 * 1024,
        policy: 'truncate',
        preview: { bytes: 2048, lines: 40, from: 'head' },
      },
    },
    parameters: {
      requests: {
        type: 'array',
        description: '子 agent spawn 请求数组',
        items: {
          type: 'object',
          description: '子 agent spawn 请求',
          properties: {
            persona: {
              type: 'string',
              enum: personaNames,
              description: '子代理角色预设,自动配置工具白名单和 system prompt',
            },
            task: { type: 'string', description: '任务描述' },
            model: { type: 'string', description: '模型覆盖(可选)' },
            isolation: {
              type: 'string',
              enum: ['none', 'worktree'],
              // 第四十四轮曾误判此参数不生效(只 grep 了协作层,隔离实现在 worker 池里),第四十五轮已纠正
              description:
                '隔离模式(默认 none)。worktree 会为该子代理建独立工作区(在源仓库的 .worktrees 下),完成后产出自动收割到 .ihui-agent/subagent-artifacts 并回收工作区',
            },
            maxIterations: { type: 'number', description: '最大迭代数(可选)' },
            timeoutSeconds: {
              type: 'number',
              // 净增 0 行的中文文案(守门 70 棘轮):一行写完,语义细节见 worker-pool 头注 G-426 条
              description:
                '无活动超时秒数(可选,默认 300;每次任务活动重排,总上限 3 倍,真正卡死才触发)',
            },
            // W4-09:子进程预算随请求下发；maxTurns 直接收紧 maxIterations，
            // maxToolCalls/maxTokens 由 worker-entry 在子进程内先扣后结算。
            budget: {
              type: 'object',
              description: '子代理独立预算(正整数字段；未知键整份拒收)',
              properties: {
                maxTurns: { type: 'number', description: '最大回合数' },
                maxTokens: { type: 'number', description: '采样 token 上限(回合末结算)' },
                maxToolCalls: { type: 'number', description: '工具调用上限' },
              },
            },
            permissionMode: {
              type: 'string',
              description: '权限档(可选)；inherit=沿用父会话，不传也按 inherit，绝不静默放宽',
            },
          },
          required: ['persona', 'task'],
        },
      },
      topology: {
        type: 'string',
        enum: ['star', 'mesh', 'chain', 'hierarchical'],
        description: '协作拓扑(默认 star)',
      },
      maxWorkers: {
        type: 'number',
        description: `最大并发 worker 数(未传按 CPU 推导;传入会被钳到 ${MIN_CONCURRENCY} 至 ${MAX_CONCURRENCY})`,
      },
      tasks: {
        type: 'array',
        description:
          '团队任务清单(可选)。数量必须与 requests 一致;结果按 id 回填 completed/failed,并在输出尾部给出任务板。',
        items: {
          type: 'object',
          description: '一条团队任务',
          properties: {
            id: { type: 'string', description: '任务 id(唯一)' },
            title: { type: 'string', description: '任务标题(一句话)' },
          },
          required: ['id', 'title'],
        },
      },
    },
    required: ['requests'],
    async execute(args): Promise<ToolResult> {
      const requests = args.requests as SubagentSpawnRequest[] | undefined
      if (!requests || !Array.isArray(requests) || requests.length === 0) {
        return { success: false, output: '', error: '缺少 requests 参数(非空数组)' }
      }

      const topology = (args.topology as Topology) ?? 'star'
      // 模型自填值不信任:钳制在唯一出口里做(旧写法 `(args.maxWorkers as number) ?? 4` 上下限都不管)
      const maxWorkers = resolveMaxConcurrency(
        typeof args.maxWorkers === 'number' ? args.maxWorkers : undefined,
      )

      // 团队任务板（2026-11-30）：可选。数量必须与 requests 一致，否则下标错位会把
      // A 的结果记到 B 头上 —— 这种情况直接拒收，不降级成"忽略 tasks"。
      let taskBoard: TeamTaskBoard | undefined
      if (args.tasks !== undefined) {
        try {
          taskBoard = createTeamTaskBoard(
            `board-${Date.now().toString(36)}`,
            readTeamTaskSpecs(args.tasks),
            requests.length,
          )
        } catch (err) {
          return {
            success: false,
            output: '',
            error: `tasks 非法: ${errorMessage(err)}`,
          }
        }
      }

      // 注入默认 workspacePath 和 model(子 agent 默认在主 agent 工作区跑,用主 agent 模型)
      // W4-09:预算在父侧先解析/拒绝，不把非法值静默放给子进程；maxTurns 直接收紧
      // 实际 maxIterations，保证「预算轮次」就是执行轮次，而不是两套数字互相漂移。
      const reqsWithWorkspace: SubagentSpawnRequest[] = []
      for (const [index, r] of requests.entries()) {
        const persona = (r.persona ?? 'general') as string
        const personaConfig = personaConfigOf(persona, markdownPersonas)
        if (!personaConfig) {
          return {
            success: false,
            output: '',
            error: `requests[${index}].persona 非法: 未知 persona: ${String(r.persona)}(可用:${personaNames.join(' / ')})`,
          }
        }
        let budget
        try {
          budget = parseSubagentBudget(r.budget)
        } catch (err) {
          return {
            success: false,
            output: '',
            error: `requests[${index}].budget 非法: ${errorMessage(err)}`,
          }
        }
        const baseMaxIterations = r.maxIterations ?? personaConfig.maxIterations
        const maxIterations =
          budget.maxTurns === undefined
            ? baseMaxIterations
            : Math.min(baseMaxIterations ?? 25, budget.maxTurns)
        reqsWithWorkspace.push({
          ...r,
          persona: persona as SubagentSpawnRequest['persona'],
          workspacePath: r.workspacePath ?? parentOpts.workspacePath,
          model: r.model ?? personaConfig.model ?? parentOpts.modelId,
          maxIterations,
          budget,
          ...(r.permissionMode !== undefined || parentOpts.permissionMode !== undefined
            ? { permissionMode: r.permissionMode ?? parentOpts.permissionMode }
            : {}),
          ...(r.permissions !== undefined || parentOpts.permissions !== undefined
            ? { permissions: r.permissions ?? parentOpts.permissions }
            : {}),
        })
      }

      try {
        const results: SubagentSpawnResponse[] = await spawnParallelTopology(reqsWithWorkspace, {
          topology,
          maxWorkers,
        })

        // 第四十六轮：交付卡。只取**本轮**这几个 subagentId 的 artifacts ——
        // 父工作区里可能躺着前几轮留下的产出，混进来会让"这份能不能合"指向错的补丁。
        const thisRunIds = new Set(results.map((r) => r.subagentId))
        let summary: string
        try {
          const artifacts = loadArtifacts(parentOpts.workspacePath).filter((artifact) =>
            thisRunIds.has(artifact.agentId),
          )
          summary = renderFanoutSummary(
            results.map((r) => ({
              agentId: r.subagentId,
              status: r.status,
              pid: r.pid,
              ...(r.error === undefined ? {} : { error: r.error }),
            })),
            artifacts,
            planMerge(artifacts),
          )
        } catch {
          // 卡片算不出来就回退到最朴素的清单，不因为新机制缺席而丢结果
          summary = results
            .map(
              (r, i) =>
                `[${i + 1}] ${r.subagentId} (PID ${r.pid}) — ${r.status}${r.error ? ` ERROR: ${r.error}` : ''}`,
            )
            .join('\n')
        }

        const allCompleted = results.every((r) => r.status === 'completed')
        if (taskBoard !== undefined) {
          results.forEach((r, index) => {
            assignTeamTask(taskBoard!, index, r.subagentId)
            // 备注优先级：失败原因 > 进度摘要（进度来自子进程 IPC，双向消息的「子 → 主」面）。
            const lastTool = r.progress?.[r.progress.length - 1]?.tool
            const note =
              r.error ??
              (r.progress !== undefined && r.progress.length > 0
                ? `进度 ${r.progress.length} 步${lastTool === undefined ? '' : `，最后 ${lastTool}`}`
                : undefined)
            settleTeamTask(
              taskBoard!,
              index,
              r.status === 'completed' ? 'completed' : 'failed',
              note,
            )
          })
        }
        const boardText = taskBoard === undefined ? '' : `\n\n${renderTeamTaskBoard(taskBoard)}`
        return {
          success: allCompleted,
          output: `并行 spawn ${results.length} 个子 agent(topology=${topology}):\n${summary}${boardText}`,
          error: allCompleted
            ? undefined
            : `${results.filter((r) => r.status !== 'completed').length} 个子 agent 失败`,
        }
      } catch (err) {
        return {
          success: false,
          output: '',
          error: `spawn_parallel 失败: ${errorMessage(err)}`,
        }
      }
    },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
