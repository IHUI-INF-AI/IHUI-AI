// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管运行账本的前端视图类型（2026-12-05 提取）。
 *
 * 原先「我的任务」面板内部自存一份，对话任务坞再抄一份，字段一漂就两处对不上。
 * 凡读 `GET /api/agent-registry/runs` 及其 logs 子资源，一律从这里取形状。
 */

/** 运行账本一行。字段与 api `AgentRunView` 对齐，不多造。 */
export interface MasterRunView {
  id: string
  definitionName: string
  /** 定义的中文显示名；老 run 的 definitionName 是机器名，界面优先用这一个。 */
  definitionDisplayName?: string | null
  goal: string
  status: string
  mode: string
  /** 两级编排里这一条是某个对话任务的独立子 run；父 run 也有自己的记录。 */
  parentRunId?: string | null
  createdAt: string
  startedAt: string | null
  endedAt: string | null
  artifactCount: number
  errorMessage: string | null
  metadata?: {
    source?: string
    hierarchy?: string
    requestedMode?: string
    conversationTaskIndex?: number
    conversationTaskId?: string
    leadAgent?: string
    masterSessionId?: string
    dispatchPayload?: {
      goal?: string
      maxConversationTasks?: number
      maxSubTasks?: number
    }
  } | null
}

/** 日志里 type='step' 的 payload：一个执行步骤。 */
export interface MasterRunStep {
  agent?: string
  status?: string
  durationMs?: number
  runId?: string
}

/** 运行日志一行。 */
export interface MasterRunLogItem {
  seq?: number
  type: string
  payload?: MasterRunStep
}

/**
 * 统一视图里一个智能体的运行战绩（2026-12-06 立）。
 *
 * 用户问「这个智能体到底干过活吗、靠不靠谱」，答案不能只靠一次运行记录：
 * 近 7 天跑了多少、总成功率、最近一次是什么结局，三样一起给。
 * 全部来自 api 侧的 group by 聚合，前端不做二次计算。
 */
export interface UnifiedAgentStats {
  runs7d: number
  runsTotal: number
  /** 近 7 天成功率（0–1）；runs7d=0 时无意义，别显示。 */
  successRate: number
  costPoints7d: string
  lastRunAt: string | null
  lastRunStatus: string | null
}

/**
 * 三套体系合并后的统一项（GET /api/agent-registry/unified）。
 * 只读总览：合并的是"看"，写动作仍回各自页面。
 */
export interface UnifiedAgentItem {
  id: string
  source: 'registry' | 'workspace' | 'subagent-role'
  sourceLabel: string
  name: string
  displayName: string
  description: string
  status: string
  role: string
  updatedAt: string
  tools: string[]
  actions: string[]
  /** 工作台项：已接进派单面（有对应 agent_definitions，总管可直接派活）。 */
  dispatchable?: boolean
  definitionName?: string | null
  /** 已接调度时给出对应定义 id，用于打开 MasterAgentEditor（2026-12-06）。 */
  definitionId?: string | null
  /** 注册表项才有：近 7 天/累计战绩与最近结局（2026-12-06）。 */
  stats?: UnifiedAgentStats
}

export interface UnifiedAgentPayload {
  items: UnifiedAgentItem[]
  counts: { registry: number; workspace: number; subagentRole: number; total: number }
  degraded: string[]
  note: string
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
