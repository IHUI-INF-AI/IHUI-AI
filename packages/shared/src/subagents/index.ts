// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Subagent 派单 + Swarm 拓扑跨端共享类型(2026-07-24 立,多智能体协同)。
 *
 * 2026-07-24 统一:原 @ihui/types/subagent-dispatch.ts 的类型已合并到本文件,
 * @ihui/types/subagent-dispatch.ts 已删除,所有消费者统一从 @ihui/shared/subagents 导入。
 *
 * 契约对齐 apps/api/src/routes/subagent-dispatch.ts:
 *  - POST /subagents/dispatch          → SubagentDispatchResult
 *  - GET  /subagents/active            → SubagentDispatch[]
 *  - POST /subagents/:id/cancel        → { cancelled: boolean }
 *  - POST /subagents/:id/resume        → SubagentResumeResult
 *  - GET  /subagents/topology          → SwarmTopology | SwarmTopologyV2
 *  - GET  /subagents/stats             → SubagentGlobalStats
 *  - GET  /subagents/queue             → SubagentQueueEntry[]
 *  - GET  /subagents/:id/stats         → SubagentDispatchStats
 *  - GET  /subagents/:id/dag           → DagDefinition
 *  - GET  /subagents/:id/quotas        → QuotaUsage
 *  - GET  /subagents/:id/messages      → AgentMessage[]
 */

import type { OrchestrationModeInput } from '../agent-registry/contracts'

/**
 * 5 值旧派单角色。
 * @deprecated P0-03/V2-08（2026-11-27）：新代码用 contracts 的 `AgentRole`（10 内置 + custom）。
 * 保留本别名只为 apps/api 的 `Record<SubagentRole, ...>` 穷尽表、apps/web 的
 * `Record<AgentRole, ...>` 图标/配色表与 5 值派单请求体继续编译；
 * 它不是新注册表契约，新增角色一律走 contracts。
 */
export type SubagentRole = 'researcher' | 'coder' | 'reviewer' | 'architect' | 'debugger'

/**
 * Agent 角色（历史 5 值）。
 * @deprecated 历史 5 值联合，仅为 apps/web / apps/api 的穷尽映射表保持形状；
 * 注册表契约的 `AgentRole`（10 内置 + custom）在
 * `../agent-registry/contracts` 里，barrel 以 `AgentRegistryRole` 暴露。
 */
export type AgentRole = SubagentRole

/**
 * 编排模式兼容层。
 * @deprecated 规范集是 contracts 的 9 模式；本类型额外容纳历史别名
 * `decompose` / `with_communication`，仅用于旧请求体与 UI 选项继续编译。
 * 落库/派发前必须 `normalizeOrchestrationMode()`，不得把别名写进 `agent_runs.mode`。
 */
export type OrchestrationMode = OrchestrationModeInput

/** 优先级(对齐 API Zod priority enum) */
export type DispatchPriority = 'low' | 'normal' | 'high' | 'urgent'

/** 派单状态 */
export type DispatchStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled' | 'paused'

/**
 * 人工注意力(F3 2026-11-02):派单在无人值守执行之外,需要一个人给出回答或复核。
 * `awaiting_answer` = 等回答(缺信息,继续执行会瞎猜);`awaiting_review` = 等复核(结果需人工确认)。
 * 它是**正交于 status 的标记**(不改变执行状态机):进入 = 记录上出现该字段,退出 = 字段删除。
 * 缺省(无该字段)= 不需要人,不要用空字符串/常量冒充「已判过」。
 */
export type DispatchAttention = 'awaiting_answer' | 'awaiting_review'

/**
 * 派单扩展状态(对齐 apps/api/src/services/subagent-dispatch-service.ts 的 ExtendedDispatchStatus,
 * 在 DispatchStatus 基础上增加 preempted(被抢占)/ quota_exceeded(超限)/ interrupted(重启中断)/
 * queued(排队等待槽位))。
 * `interrupted` 是启动恢复的过渡态:进程重启后把 Redis 仍是 running 的记录标记为它,
 * 随即自动转 pending 重新入队;若自动恢复失败,记录停在 interrupted 且可被 resume 接受。
 * `queued` 是 F2(2026-11-02)的真排队态:并发配额满时不拒绝,记录落 queued 并进 Redis zset,
 * 槽位释放后按「优先级 + 先来后到」出队执行。它不是活跃态(不占槽位),但仍是未终态。
 */
export type ExtendedDispatchStatus =
  DispatchStatus | 'preempted' | 'quota_exceeded' | 'interrupted' | 'queued'

/** DAG 节点定义 */
export interface DagNode {
  id: string
  agentRole: SubagentRole
  task: string
}

/** DAG 边定义 */
export interface DagEdge {
  from: string
  to: string
  condition?: string
}

/** DAG 完整定义 */
export interface DagDefinition {
  nodes: DagNode[]
  edges: DagEdge[]
}

/** 重试配置 */
export interface RetryConfig {
  maxAttempts: number
  delayMs: number
}

/** 资源配额 */
export interface QuotaConfig {
  timeoutMs: number
  tokenQuota: number
  maxRetries: number
}

/** 资源配额使用情况 */
export interface QuotaUsage {
  quota: QuotaConfig
  used: {
    elapsedMs: number
    tokensUsed: number
    retriesUsed: number
  }
  exceeded: boolean
}

/** 派单请求体(对齐 API POST /subagents/dispatch) */
export interface SubagentDispatchInput {
  goal: string
  affectedFiles: string[]
  forbidden?: string[]
  verifyCommands?: string[]
  constraints: string
  deliverables: string
  agentRole?: SubagentRole
  orchestration?: OrchestrationMode
  retry?: RetryConfig
  dag?: DagDefinition
  priority?: DispatchPriority
  quotas?: QuotaConfig
  /** 可选:关联 agent 主表 id,派单运行轨迹持久化到 agent_tasks(2026-08-06 新增) */
  agentId?: string
  /**
   * 可选:会话归属 = chat_conversations.id(D08 ③ Fleet 仪表盘)。
   * 语义单一:这次派单发生在哪个聊天会话里;**没有会话上下文的派单入口不传**,
   * 不许拿 goal 文本反推、不许塞常量顶替(载荷里没有 ⇒ 消费方按「未归属会话」渲染)。
   */
  conversationId?: string
}

/**
 * 派单输入(简化版,对齐 AGENTS.md §11 强制派单格式)。
 * 与 SubagentDispatchInput 的区别:不含 retry/dag/priority/quotas 扩展字段。
 */
export interface DispatchInput {
  goal: string
  affectedFiles: string[]
  forbidden?: string[]
  verifyCommands: string[]
  constraints: string
  deliverables: string
  agentRole?: SubagentRole
  orchestration?: OrchestrationMode
  /** 可选:会话归属 = chat_conversations.id(D08 ③);语义同 SubagentDispatchInput.conversationId */
  conversationId?: string
  /**
   * 可选:工人独立会话 id(超级智能体宿主 roles.executionFor 产出,如 `worker-<ticketId>`)。
   * 只由宿主派发出口从 WorkerAssignment 携带,**不进 HTTP 请求体**;下游按该会话隔离执行上下文。
   */
  sessionId?: string
  /**
   * 可选:工人服务端绝对工作目录(宿主按 IHUI_SUPER_AGENT_WORKSPACE_ROOT 落地后的路径)。
   * 与 roles.executionFor 产出的逻辑目录一一对应;落库后恢复/排队的工人仍知道自己在哪个目录,
   * 不得只留在 prompt 里(§0.3 不得把「收下」写成「已用」)。
   */
  directory?: string
}

/**
 * 派单实例(合并原 shared 和 types 两个版本)。
 * 包含 DispatchInput 的输入字段 + 运行时状态字段。
 */
export interface SubagentDispatch {
  id: string
  goal: string
  status: DispatchStatus
  agentRole?: SubagentRole
  orchestration?: OrchestrationMode
  priority?: DispatchPriority
  affectedFiles: string[]
  forbidden?: string[]
  verifyCommands?: string[]
  constraints?: string
  deliverables?: string
  result?: string
  createdAt: string
  updatedAt: string
  startedAt?: string
  completedAt?: string
  errorMessage?: string
  /**
   * 会话归属 = chat_conversations.id(D08 ③)。
   * 派单入口没有会话上下文时**这个字段就不存在** ⇒ 消费方按「未归属会话」渲染,
   * 不得用常量或从别处反推顶替(§0.3「没判」不能写成「判过」)。
   */
  conversationId?: string
  /**
   * 租户归属 = 发起派单的登录用户(request.userId)。
   * **只由服务端从鉴权结果写入**,不进 DispatchInput/请求体(schema 里没有 ⇒ 客户端无法自报)。
   * 记录缺失该字段 = 未归属:**不再公开**。启动装载时会先按
   * conversation 属主 → agent_tasks.created_by → 同会话 thread 兄弟 三级回填(见
   * services/subagent-dispatch-service.ts 的 `_loadActiveDispatches`);三源都推不出的才标
   * `ownership='orphan'`,并与"未回填旧档"同档:仅系统管理员可见(判据唯一出口
   * utils/dispatch-ownership.ts)。**先回填、后收紧**的顺序由装载入口保证 ——
   * 回填发生在 runtimes.set 之前,路由读不到尚未推导归属的记录。
   */
  ownerUserId?: string
  /**
   * 归属回填结果标记(2026-11-02,归属回填与 fail-open 收敛)。
   *  `undefined` = 正常(有 ownerUserId 或无需标记);
   *  `'orphan'` = 三级推导(conversation / agentTask / thread 兄弟)全部失败,
   *  记录仍可读但**只对系统管理员可见**(普通用户按不存在处理,路由仍回 404,防枚举)。
   * 该字段只作数据标记与管理面展示,不参与可见性分支(无 ownerUserId 已 fail-closed)。
   */
  ownership?: 'orphan'
  /**
   * 所属 thread 的上一条派单 id(F3 2026-11-02)。
   * 同一 conversationId 的后续派单默认挂到该会话最近一条派单上(会话连续的最小表达);
   * 会话第一条派单**没有该字段**(它是 thread 的起点,不塞自身 id 冒充父节点)。
   * 只由服务端在建单时解析并落库,请求体里没有该字段(客户端不能自报 lineage)。
   */
  parentDispatchId?: string
  /** 人工注意力(F3 2026-11-02);缺省 = 不需要人(语义见 DispatchAttention) */
  attention?: DispatchAttention
  /**
   * 工人独立会话 id / 服务端绝对工作目录(超级智能体宿主派发时写入)。
   * 与 DispatchInput 同义:随派单记录落库,GET /subagents/* 与启动恢复都能读到真实归属,
   * 不靠 prompt 口头约束(§0.3)。
   */
  sessionId?: string
  directory?: string
}

/** 派单结果 */
export interface SubagentDispatchResult {
  dispatch: SubagentDispatch
  outcome: 'success' | 'concurrent_limit' | 'cyclic_dependency'
  error?: string
}

/** Resume 结果 */
export interface SubagentResumeResult {
  resumed: boolean
  dispatch?: SubagentDispatch
  error?: string
}

/** Swarm 拓扑节点 */
export interface SwarmNode {
  id: string
  agentRole: SubagentRole
  status: DispatchStatus
  task: string
}

/** Swarm 拓扑边 */
export interface SwarmEdge {
  from: string
  to: string
  condition?: string
}

/** Swarm 拓扑(节点 + 边) */
export interface SwarmTopology {
  nodes: SwarmNode[]
  edges: SwarmEdge[]
}

// ---------------------------------------------------------------------------
// V2 拓扑类型(原 types/subagent-dispatch.ts,用于 UI 可视化,比 SwarmNode/SwarmEdge 更丰富)
// ---------------------------------------------------------------------------

/** 拓扑节点状态(独立于 DispatchStatus,描述 agent 级实时状态) */
export type TopologyNodeStatus = 'idle' | 'running' | 'waiting' | 'completed' | 'failed'

/** 拓扑节点(agent 实例,含 UI 坐标) */
export interface TopologyNode {
  id: string
  label: string
  role: string
  status: TopologyNodeStatus
  x?: number
  y?: number
}

/** 拓扑边关系类型(对齐 OrchestrationMode 子集 + communication) */
export type TopologyEdgeType =
  'pipeline' | 'parallel' | 'debate' | 'vote' | 'critique' | 'communication'

/** 拓扑边(agent 间关系,含类型和标签用于渲染) */
export interface TopologyEdge {
  from: string
  to: string
  label?: string
  type: TopologyEdgeType
}

/** Swarm 拓扑 V2(富 UI 可视化版本,使用 TopologyNode/TopologyEdge) */
export interface SwarmTopologyV2 {
  nodes: TopologyNode[]
  edges: TopologyEdge[]
}

// ---------------------------------------------------------------------------
// API 响应类型(对齐 apps/api/src/utils/response.ts 的 { code, message, data })
// ---------------------------------------------------------------------------

export interface DispatchResponse {
  dispatch: SubagentDispatch
}

export interface ActiveDispatchesResponse {
  dispatches: SubagentDispatch[]
}

export interface CancelDispatchResponse {
  cancelled: boolean
}

export interface TopologyResponse {
  topology: SwarmTopologyV2
}

/**
 * 全局统计(对齐 apps/api GET /subagents/stats,service getStats 实际返回字段)。
 * 实际字段为 { active, completed, failed, total, avgDurationMs, totalTokens },
 * 无 totalDispatches / byRole / byOrchestration / cancelled。
 */
export interface SubagentGlobalStats {
  /** 当前活跃(pending/running)派单数 */
  active: number
  /** 已完成派单数 */
  completed: number
  /** 失败派单数 */
  failed: number
  /** 总派单数(后端 DispatchStats.total,替代旧 totalDispatches) */
  total: number
  /** 平均耗时 ms(总耗时/总派单数) */
  avgDurationMs: number
  /** 累计 token 用量 */
  totalTokens: number
}

/**
 * 单个派单统计(对齐 apps/api GET /subagents/:id/stats,service getDispatchStats 实际返回字段)。
 * 实际字段为 { dispatchId, status, totalDurationMs, totalTokens, estimatedCost, steps },
 * 无 durationMs / tokensUsed / retries / toolCalls / filesChanged。
 */
export interface SubagentDispatchStats {
  /** 派单 ID(后端 DispatchResourceStats.dispatchId) */
  dispatchId: string
  /** 派单状态(含 preempted / quota_exceeded 扩展态) */
  status: ExtendedDispatchStatus
  /** 总耗时 ms */
  totalDurationMs: number
  /** 总 token 用量 */
  totalTokens: number
  /** 估算成本($) */
  estimatedCost: number
  /** 各 agent 步骤明细 */
  steps: Array<{
    agent: string
    durationMs: number
    tokenUsage: { prompt: number; completion: number; total: number }
    attempt: number
    status: 'ok' | 'failed' | 'quota_exceeded'
    error?: string
  }>
}

/**
 * 优先级队列条目(对齐 apps/api GET /subagents/queue,service getQueue 实际返回字段)。
 * 实际字段为 { dispatchId, priority, status, goal, createdAt, position },
 * 使用 dispatchId 而非 id。
 */
export interface SubagentQueueEntry {
  /** 派单 ID(后端 QueueEntry.dispatchId,替代旧 id) */
  dispatchId: string
  goal: string
  priority: DispatchPriority
  status: ExtendedDispatchStatus
  position: number
  createdAt: string
}

/** Agent 间消息(with_communication 模式) */
export interface AgentMessage {
  id: string
  fromAgent: string
  toAgent: string
  content: string
  timestamp: string
  messageType: 'task' | 'review' | 'critique' | 'vote' | 'result'
}

/** 取消响应 */
export interface SubagentCancelResponse {
  cancelled: boolean
}

export {
  isSubagentTerminalStatus,
  settleSubagentOnParentTurnEnd,
  subagentGroupStillActive,
} from './parent-turn-settle'
export {
  DISPATCH_ACTIVE_STATUSES,
  DISPATCH_STATUS_LABELS,
  DISPATCH_STATUS_TONES,
  DISPATCH_TERMINAL_STATUSES,
  dispatchStatusLabel,
  dispatchStatusTone,
  isDispatchActiveStatus,
  isDispatchTerminalStatus,
} from './dispatch-status'
export {
  readChildSurface,
  type ChildRead,
  type ChildRecord,
  type ChildRequest,
  type ChildTool,
} from './child-read'
export {
  DISPATCH_ACTIVE_STATUSES,
  DISPATCH_STATUS_LABELS,
  DISPATCH_STATUS_TONES,
  DISPATCH_TERMINAL_STATUSES,
  dispatchStatusLabel,
  dispatchStatusTone,
  isDispatchActiveStatus,
  isDispatchTerminalStatus,
} from './dispatch-status'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
