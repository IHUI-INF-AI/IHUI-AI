// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  appendResumeEventIdHeader,
  deriveFailureFromBody,
  fetchApi,
  fetchAiServiceJson,
  fetchWithAuthRefresh,
  isAbortError,
} from '../client.js'
import { ACP_METHODS, acpMethodHeaders } from '../agent-protocol.js'
// G-693(2026-10-01 立):读环空闲判据 —— canonical 在 packages/shared/src/utils/stream-idle.ts,
// 本包零依赖不得反向 import(会成环),故走包内逐字移植;漂移由
// tests/g-693-stream-idle-parity.test.ts 钉住(先例:frame-watermark.js / error-serialize.js)。
import {
  isModelStreamIdleError,
  MODEL_STREAM_IDLE_CODE,
  raceStreamRead,
  resolveStreamIdleMs,
} from '../stream-idle.js'
import type {
  ApiResult,
  ApiResponse,
  PermissionMode,
  PermissionDecision,
  DangerLevel,
  SessionStatus,
  SessionState,
  ToolApprovalDecision,
  ToolApprovalRequest,
  ToolApprovalResponse,
  ToolApprovalScope,
} from '@ihui/types'

// ============================================================================
// 本地类型定义(后续可由主线程统一抽取到 packages/types 共享层)
// ============================================================================

// ---- Agent 执行 ----

/**
 * AGENTS.md §8 第 3 步"独立评估校验(禁止模型自评 yes)"的一条硬性指标(执行**前**声明)。
 * 对应 ai-service `GoalCriterionIn`(app/routers/agents.py) —— 键名与本端点其余字段
 * (session_id / max_iterations / stop_reason / checkpoint_id)同处 snake_case 契约面,
 * 不得在此另开一套 camelCase,否则客户端"发了"与服务端"收到了"会不同义。
 * `probe_command` 非空 → 该条由机器证据(本轮真跑过该命令的退出码)定案,校验模型碰不到它;
 * 留空 → 只能语义判定,交独立校验轮逐条判 met/unmet 并引用证据 id。
 */
export interface GoalHardCriterion {
  id: string
  statement: string
  evidence_kind?: 'command' | 'test' | 'file' | 'http' | 'manual'
  required?: boolean
  probe_command?: string
  expected_exit_code?: number
}

/** 独立校验轮回给调用端的结论(§8 要求"落到用户可见处",不是只进日志)。 */
export interface GoalVerification {
  /** achieved | not_achieved | undetermined | blocked | budget_limited | not_run */
  status: string
  /** goal 生命周期档位:前端 goal 状态行按它渲染 */
  goal_status: string
  /** 唯一可当作"完成"的一档:status === 'achieved' */
  treat_as_complete: boolean
  criteria: Array<{
    criterion_id: string
    statement: string
    verdict: 'met' | 'unmet' | 'unknown'
    basis: 'machine' | 'judge' | 'missing-evidence'
    reason: string
    evidence_ids: string[]
    contradicted: boolean
  }>
  independent_request_made: boolean
  judge_model: string | null
  /** status=undetermined / not_run 时的原因(不得当成通过) */
  unavailable_reason: string | null
  independence_warnings: string[]
  consecutive_failures: number
  max_consecutive_failures: number
}

export interface AgentExecuteRequest {
  goal: string
  session_id?: string
  model?: string
  max_iterations?: number
  tools?: string[]
  /**
   * 非空即进入 goal 模式:循环自宣完成后必须先过一次独立校验,
   * 校验未达成 / 未判定一律把 done 帧的 success 写成 false。
   * 不声明 = 现有全部调用方行为逐零差异。
   */
  hard_criteria?: GoalHardCriterion[]
}

export interface AgentExecuteStep {
  iteration?: number
  type: string
  content: string
  stub?: boolean
  step?: number
  plan?: string
  result?: string
}

export interface AgentExecuteResult {
  task_id: string
  session_id: string
  status: string
  iterations: number
  steps: AgentExecuteStep[]
  result: string
  error?: string | null
}

export interface AgentTaskStatus {
  task_id: string
  session_id?: string
  goal?: string
  status: string
  iterations?: number
  steps?: AgentExecuteStep[]
  error?: string
  created_at?: string
  updated_at?: string
  started_at?: string
  message?: string
}

export interface AgentCancelResult {
  task_id: string
  canceled: boolean
  status: string
}

export interface AgentSessionMessage {
  role: string
  content: string
  [key: string]: unknown
}

export interface AgentSession {
  session_id: string
  messages: AgentSessionMessage[]
  count: number
}

export interface AgentSessionList {
  sessions: string[]
  count: number
}

/**
 * `POST /agents/{session_id}/resume` 的响应体(V3 #65 按会话续跑)。
 *
 * 旧形状 `{ session_id, resumed }` 与本仓任何后端路由都不对应(该函数此前打的是
 * `/agents/sessions/{sid}/resume`,FastAPI 面上不存在 ⇒ 恒 404/405,零调用方所以从未暴露),
 * 现按 ai-service `resume_agent_session` 的实际载荷逐字段重写。
 */
export interface AgentResumeResult {
  session_id: string
  /** 成功档只有 `resumed` 一格;其余结论走 HTTP 状态码 + errorCode(见下) */
  outcome: 'resumed'
  changed: boolean
  /** 本次续跑消费的暂停点(由服务端按 session 定位,不是调用方存回来的那个) */
  checkpoint_id: string | null
  /** 续跑结果,形状同 `/agents/execute/resume` 的 result;本端只做透传不解释 */
  result?: unknown
}

/** `POST /agents/{sid}/pause` 的成功结论格(与 Python `PauseOutcome` 成功侧逐值同形)。 */
export type AgentSessionPauseOutcome = 'paused' | 'already_paused'

/**
 * 暂停响应的检查点阶段 —— **这一格决定了调用方绝不能拿 checkpoint_id 去续跑**。
 *
 * 一次暂停会落两个检查点:`eager` 是**按下暂停那一刻**的快照,循环随后还会在轮次边界
 * 落一个更完整的暂停点。拿 eager 那枚去 `POST /agents/execute/resume` 会
 * **重跑一轮已执行的工具调用**(带副作用的工具重跑一次就是真实事故),因此
 * 前端的"继续"一律走 `resumeAgentSession(sessionId)`(服务端按 session 取最新暂停点)。
 * 这里保留该字段只是为了让界面如实说明"暂停点尚未定稿",不是为了传回去。
 */
export type AgentSessionCheckpointStage = 'eager' | 'recorded'

export interface AgentSessionPauseResult {
  session_id: string
  /**
   * `paused` = 本次真的置了暂停位;`already_paused` = 幂等重复调用(`changed` 为 false)。
   * 两态**都必须由后端给出**,端内不得用"我上次点过"自行推断 —— 那是第二套状态机。
   */
  outcome: AgentSessionPauseOutcome
  changed: boolean
  checkpoint_id: string | null
  checkpoint_stage: AgentSessionCheckpointStage
}

/**
 * `/agents/{sid}/pause` 与 `/agents/{sid}/resume` 把结论装在 `{code,message,data}` 里,
 * 而 `fetchAiServiceJson` 的约定是"ai-service 直返裸 JSON,整体作为 data"(本文件其余
 * `/agents/*` 确实如此,如 `/agents/sessions/{id}/messages`)。不在这里剥壳,调用方拿到的
 * `data` 就是整只信封,而**逐调用点各剥一次**正是本仓记过最多次的漂移型。
 */
function unwrapAiServiceEnvelope<T>(
  res: ApiResult<ApiResponse<T>>,
  fallbackMessage: string,
): ApiResult<T> {
  if (!res.success) return res
  const envelope = res.data
  if (envelope && typeof envelope === 'object' && 'code' in envelope) {
    if (envelope.code !== 0 || envelope.data === undefined) {
      return {
        success: false,
        error: envelope.message?.trim() || fallbackMessage,
        status: res.status,
        errorCode: envelope.errorCode,
      }
    }
    return { success: true, data: envelope.data, status: res.status }
  }
  // 后端哪天改成裸返回也不能静默错位:把原样 data 交出去,由调用方的字段判据兜住
  return { success: true, data: envelope as unknown as T, status: res.status }
}

/**
 * 暂停某会话正在跑的 agent loop(V3 #65 补的 HTTP 出口)。
 *
 * 失败格(由 `ApiResult` 的 `status` + `errorCode` 分辨,**不会**被折成一句"失败"):
 * `403 AGENT_PAUSE_FORBIDDEN` 会话属于别人 / `404 AGENT_PAUSE_UNKNOWN_SESSION`
 * / `409 AGENT_PAUSE_NOT_RUNNING` 它现在不在跑
 * / `503 AGENT_PAUSE_CHECKPOINT_UNAVAILABLE` 暂停位已置但没有恢复点(刻意不记成功)。
 *
 * @param sessionId 会话标识(路径寻址;身份由令牌提供,body 里没有可冒充的属主字段)
 * @param reason    可选,仅进服务端审计日志,不参与判定与鉴权
 */
export async function pauseAgentSession(
  sessionId: string,
  reason?: string,
): Promise<ApiResult<AgentSessionPauseResult>> {
  const res = await fetchAiServiceJson<ApiResponse<AgentSessionPauseResult>>(
    `/agents/${encodeURIComponent(sessionId)}/pause`,
    {
      method: 'POST',
      body: JSON.stringify(reason ? { reason } : {}),
    },
  )
  return unwrapAiServiceEnvelope(res, '暂停失败')
}

// ---- SSE 流式事件 ----

export interface AgentStreamEvent {
  type: string
  task_id?: string
  session_id?: string
  role?: string
  content?: string
  message?: string
  status?: string
  steps?: string[]
  step?: number
  total?: number
  plan?: string
  result?: string
  usage?: Record<string, unknown>
  trace?: unknown[]
  total_nodes?: number
  total_duration_ms?: number
  node?: string
  duration_ms?: number
  resume_from?: string | null
  stub?: boolean
  /** done 帧携带:循环自身的成功标志(独立校验闸门可能把它收成 false) */
  success?: boolean
  /** done 帧携带:goal 模式下的独立校验结论;未启用校验时为 null/缺字段 */
  verification?: GoalVerification | null
  /** done 帧携带:goal 生命周期档位(achieved/not_achieved/undetermined/blocked/budget_limited) */
  goal_status?: string | null
  [key: string]: unknown
}

export interface PlanProposal {
  steps: string[]
  rationale?: string
}

export interface ToolCallInfo {
  name: string
  args: Record<string, unknown>
}

/** P0-5(2026-09-13):thinking SSE 事件 payload(agents.py "thinking.delta"→"thinking") */
export interface AgentThinkingEvent {
  runId: string
  content: string
  iteration: number | null
  isFinal: boolean
}

/** P0-5(2026-09-13):plan-step SSE 事件 payload(agents.py "plan.step"→"plan-step") */
export interface AgentPlanStepEvent {
  runId: string
  stepIndex: number
  toolName: string
  status: 'started' | 'completed' | 'blocked'
  decision: string | null
  reason: string | null
}

export interface AgentStreamCallbacks {
  onDelta?: (delta: string) => void
  onToolCall?: (toolCall: ToolCallInfo) => void
  /** 高危工具审批请求(2026-08-30 立):AgentLoopV2 审批门发起 tool-approval SSE 事件时触发。
   *  前端据此弹窗请求用户批准/拒绝,再调 sendToolApprovalResponse 回传决策。 */
  onApprovalRequest?: (req: ToolApprovalRequest) => void
  onPlanProposed?: (plan: PlanProposal) => void
  /** P0-5:reasoning 整段透出(前端逐字动画) */
  onThinking?: (data: AgentThinkingEvent) => void
  /** P0-5:工具步骤 started/completed/blocked */
  onPlanStep?: (data: AgentPlanStepEvent) => void
  onDone?: (event: AgentStreamEvent) => void
  /**
   * 第二个参数 `code` 由 G-693(2026-10-01)加:空闲超时命中时递出 'MODEL_STREAM_IDLE',
   * 其余错误为 undefined。理由是"要不要重连"必须按**可识别码**判,不能按文案判
   * (同守门 134/116 那条纪律:身份要随事实一起递出)。可选参数 ⇒ 既有单参调用方逐字不改。
   */
  onError?: (error: string, code?: string) => void
  onEvent?: (event: AgentStreamEvent) => void
}

export interface AgentStreamOptions {
  signal?: AbortSignal
  lastEventId?: string
  baseUrl?: string
  headers?: Record<string, string>
  /**
   * G-693(2026-10-01 立)流**空闲**上限:连续这么多毫秒没收到任何字节即判流死,
   * onError 递出 code='MODEL_STREAM_IDLE'。与取消(signal)分账,互不顶账。
   * 缺省 = DEFAULT_STREAM_IDLE_MS(120_000),刻意大于 ai-service agent SSE 的 30s
   * keep-alive 周期(实测 apps/ai-service/app/routers/agents.py:669-672),因此活连接不会
   * 被误杀,只有"开着但不再送字节"的死连接才会命中;传 `0` = 显式关闭该判据。
   */
  streamIdleMs?: number
}

// ---- A2A ----

export interface A2AAgent {
  id: string
  name: string
  description: string
  capabilities: string[]
  endpoint: string
  [key: string]: unknown
}

export interface A2AAgentList {
  agents: A2AAgent[]
  count: number
}

export interface A2ARegisterAgentRequest {
  id: string
  name: string
  description?: string
  capabilities?: string[]
  endpoint?: string
}

export interface A2ASendTaskRequest {
  name: string
  description?: string
  input?: Record<string, unknown>
  assigned_agent_id?: string
}

export interface A2ATask {
  id: string
  name: string
  description?: string
  input?: Record<string, unknown>
  output?: unknown
  assigned_agent_id?: string
  status: string
  [key: string]: unknown
}

export interface A2ATaskStatus {
  task_id: string
  status: string
  [key: string]: unknown
}

export interface A2ATaskResult {
  task_id: string
  result: unknown
  status: string
  [key: string]: unknown
}

// ---- MCP ----

export interface McpTool {
  name: string
  description: string
  inputSchema?: Record<string, unknown>
  [key: string]: unknown
}

export interface McpToolList {
  tools: McpTool[]
  count: number
}

export interface McpToolCallResult {
  [key: string]: unknown
}

export interface McpSkill {
  name: string
  description: string
  prompt_template: string
}

export interface McpSkillList {
  skills: McpSkill[]
  count: number
}

export interface SlashCommandInfo {
  name: string
  description: string
}

export interface SlashCommandList {
  commands: SlashCommandInfo[]
  count: number
}

export interface SlashCommandResult {
  command: string
  output: string
}

export interface SkillExecuteResult {
  name: string
  result: unknown
}

// ============================================================================
// Agent 执行端点(对应 AI-Service /agents/*)
// ============================================================================

export async function executeAgent(params: AgentExecuteRequest) {
  return fetchAiServiceJson<AgentExecuteResult>('/agents/execute', {
    method: 'POST',
    body: JSON.stringify(params),
  })
}

export async function getAgentStatus(taskId: string) {
  return fetchAiServiceJson<AgentTaskStatus>(`/agents/${encodeURIComponent(taskId)}/status`)
}

export async function cancelAgent(taskId: string) {
  return fetchAiServiceJson<AgentCancelResult>(`/agents/${encodeURIComponent(taskId)}/cancel`, {
    method: 'POST',
  })
}

export async function listAgentSessions() {
  return fetchAiServiceJson<AgentSessionList>('/agents/sessions')
}

export async function getAgentSession(sessionId: string) {
  return fetchAiServiceJson<AgentSession>(
    `/agents/sessions/${encodeURIComponent(sessionId)}/messages`,
  )
}

/**
 * 按**会话**从暂停点续跑(V3 #65)。
 *
 * 与 `POST /agents/execute/resume` 的分工:那条要求调用方自己存住 `checkpoint_id`;
 * 本条只需会话标识 —— 暂停点由服务端按 session 定位。**暂停 → 继续必须走这一条**:
 * pause 响应带回的是 `checkpoint_stage="eager"` 那一刻的快照,拿它的 id 去 execute/resume
 * 会重跑一轮已执行的工具调用(见 `AgentSessionCheckpointStage` 注释)。
 *
 * 失败格:`403 AGENT_RESUME_FORBIDDEN` / `404 AGENT_RESUME_NO_CHECKPOINT` /
 * `409 AGENT_RESUME_NOT_PAUSED`(它正在跑)/ `503 AGENT_RESUME_RESUME_FAILED`。
 *
 * 路径修正说明:本函数此前打 `/agents/sessions/{sid}/resume`,FastAPI 面上没有该路由
 * (`/agents/sessions/*` 只有 GET messages / GET deliverables / DELETE),即**恒 404**;
 * 全仓零调用方所以从未暴露。现指向 `pauseAgentSession` 的对称出口。
 */
export async function resumeAgentSession(sessionId: string): Promise<ApiResult<AgentResumeResult>> {
  const res = await fetchAiServiceJson<ApiResponse<AgentResumeResult>>(
    `/agents/${encodeURIComponent(sessionId)}/resume`,
    {
      method: 'POST',
      // 服务端模型 AgentSessionResumeRequest 无默认值 ⇒ 必须带 body(空对象 = 全部沿用)
      body: JSON.stringify({}),
    },
  )
  return unwrapAiServiceEnvelope(res, '继续失败')
}

// ============================================================================
// A2A 端点(对应 AI-Service /a2a/*)
// ============================================================================

export async function sendA2ATask(params: A2ASendTaskRequest) {
  return fetchAiServiceJson<A2ATask>('/a2a/tasks', {
    method: 'POST',
    body: JSON.stringify(params),
  })
}

export async function getA2ATaskStatus(taskId: string) {
  return fetchAiServiceJson<A2ATaskStatus>(`/a2a/tasks/${encodeURIComponent(taskId)}/status`)
}

export async function getA2ATaskResult(taskId: string) {
  return fetchAiServiceJson<A2ATaskResult>(`/a2a/tasks/${encodeURIComponent(taskId)}/result`)
}

export async function listA2AAgents() {
  return fetchAiServiceJson<A2AAgentList>('/a2a/agents')
}

export async function registerA2AAgent(params: A2ARegisterAgentRequest) {
  return fetchAiServiceJson<A2AAgent>('/a2a/agents/register', {
    method: 'POST',
    body: JSON.stringify(params),
  })
}

// ============================================================================
// MCP 端点(对应 AI-Service /mcp/*)
// ============================================================================

export async function listMCPTools() {
  return fetchAiServiceJson<McpToolList>('/mcp/tools')
}

export async function callMCPTool(name: string, args: Record<string, unknown> = {}) {
  return fetchAiServiceJson<McpToolCallResult>('/mcp/tools/call', {
    method: 'POST',
    body: JSON.stringify({ name, arguments: args }),
  })
}

export async function listMCPSkills() {
  return fetchAiServiceJson<McpSkillList>('/mcp/skills')
}

export async function listSlashCommands() {
  return fetchAiServiceJson<SlashCommandList>('/mcp/slash-commands')
}

export async function executeSlashCommand(command: string, args: string[] = []) {
  return fetchAiServiceJson<SlashCommandResult>('/mcp/slash-commands', {
    method: 'POST',
    body: JSON.stringify({ command, args, ctx: {} }),
  })
}

// ============================================================================
// Skills 端点(对应 AI-Service /mcp/skills)
// ============================================================================

export async function listSkills() {
  return fetchAiServiceJson<McpSkillList>('/mcp/skills')
}

export async function getSkill(name: string) {
  return fetchAiServiceJson<McpSkill>(`/mcp/skills/${encodeURIComponent(name)}`)
}

export async function executeSkill(name: string, params: Record<string, unknown> = {}) {
  return fetchAiServiceJson<SkillExecuteResult>(`/mcp/skills/${encodeURIComponent(name)}/execute`, {
    method: 'POST',
    body: JSON.stringify(params),
  })
}

// ============================================================================
// MCP 资源与提示词端点(对应 AI-Service /mcp/resources /mcp/prompts)
// ============================================================================

export interface McpResource {
  uri: string
  name?: string
  description?: string
  mimeType?: string
  [key: string]: unknown
}

export interface McpResourceList {
  resources: McpResource[]
  count: number
}

export interface McpResourceReadResult {
  uri: string
  contents: unknown
  [key: string]: unknown
}

export interface McpPromptArgument {
  name: string
  description?: string
  required?: boolean
  [key: string]: unknown
}

export interface McpPrompt {
  name: string
  description: string
  arguments?: McpPromptArgument[]
  [key: string]: unknown
}

export interface McpPromptList {
  prompts: McpPrompt[]
  count: number
}

export interface McpPromptInvokeResult {
  name: string
  messages: unknown
  [key: string]: unknown
}

export async function listMCPResources() {
  return fetchAiServiceJson<McpResourceList>('/mcp/resources')
}

// URI 可能含 `/`(如 file:///path),用 encodeURI 保留路径分隔符,匹配后端 {uri:path} 路由
export async function readMCPResource(uri: string) {
  return fetchAiServiceJson<McpResourceReadResult>(`/mcp/resources/${encodeURI(uri)}`)
}

export async function listMCPPrompts() {
  return fetchAiServiceJson<McpPromptList>('/mcp/prompts')
}

export async function invokeMCPPrompt(name: string, args: Record<string, unknown> = {}) {
  return fetchAiServiceJson<McpPromptInvokeResult>('/mcp/prompts/invoke', {
    method: 'POST',
    body: JSON.stringify({ name, arguments: args }),
  })
}

// ============================================================================
// SSE 流式执行(对应 AI-Service /agents/execute/stream)
// 因 client.ts 未导出 SSE 通用封装,此处使用 fetch 直连 + 显式 options。
// 多端调用方需通过 options.headers 传入 Authorization、options.baseUrl 传入网关地址。
// ============================================================================

function buildStreamUrl(path: string, baseUrl?: string): string {
  if (/^https?:\/\//i.test(path)) return path
  const normalized = path.startsWith('/api/')
    ? path
    : path.startsWith('/')
      ? `/api${path}`
      : `/api/${path}`
  return baseUrl ? `${baseUrl.replace(/\/$/, '')}${normalized}` : normalized
}

function dispatchSSEEvent(event: AgentStreamEvent, callbacks: AgentStreamCallbacks): void {
  callbacks.onEvent?.(event)
  const type = event.type
  switch (type) {
    case 'message':
      if (event.role === 'assistant' && typeof event.content === 'string') {
        callbacks.onDelta?.(event.content)
      }
      break
    case 'summary':
      if (typeof event.content === 'string') {
        callbacks.onDelta?.(event.content)
      }
      break
    case 'plan':
      callbacks.onPlanProposed?.({
        steps: Array.isArray(event.steps) ? event.steps.map(String) : [],
      })
      break
    case 'tool_call':
      callbacks.onToolCall?.({
        name: typeof event.name === 'string' ? event.name : String(event.name ?? ''),
        args: (event.args as Record<string, unknown>) ?? {},
      })
      break
    case 'tool-approval':
      callbacks.onApprovalRequest?.(toToolApprovalRequest(event))
      break
    // P0-5(2026-09-13):workbench thinking/plan-step 归一化分发
    // (payload 内 snake_case 字段,顶层 content 兜底)
    case 'thinking': {
      const p = (event.payload as Record<string, unknown> | undefined) ?? {}
      const content =
        typeof p.content === 'string'
          ? p.content
          : typeof event.content === 'string'
            ? event.content
            : ''
      callbacks.onThinking?.({
        runId: typeof p.run_id === 'string' ? p.run_id : '',
        content,
        iteration: typeof p.iteration === 'number' ? p.iteration : null,
        isFinal: p.is_final === true,
      })
      break
    }
    case 'plan-step': {
      const p = (event.payload as Record<string, unknown> | undefined) ?? {}
      const rawStatus = typeof p.status === 'string' ? p.status : ''
      callbacks.onPlanStep?.({
        runId: typeof p.run_id === 'string' ? p.run_id : '',
        stepIndex: typeof p.step_index === 'number' ? p.step_index : Number(p.step_index ?? 0),
        toolName: typeof p.tool_name === 'string' ? p.tool_name : '',
        status:
          rawStatus === 'completed' ? 'completed' : rawStatus === 'blocked' ? 'blocked' : 'started',
        decision: typeof p.decision === 'string' ? p.decision : null,
        reason: typeof p.reason === 'string' ? p.reason : null,
      })
      break
    }
    case 'done':
      callbacks.onDone?.(event)
      break
    case 'error':
      callbacks.onError?.(event.message || '未知错误')
      break
    default:
      // status / step_start / step_done / usage / trace / trace_summary / start
      // 由 onEvent 兜底处理(thinking / plan-step 已升级为显式 case,P0-5)
      break
  }
}

/** 把 tool-approval SSE 事件(payload 内 snake_case 字段)归一化为前端 camelCase 审批请求。 */
function toToolApprovalRequest(event: AgentStreamEvent): ToolApprovalRequest {
  const p = (event.payload as Record<string, unknown> | undefined) ?? {}
  return {
    approvalId: typeof p.approval_id === 'string' ? p.approval_id : '',
    toolName: typeof p.tool_name === 'string' ? p.tool_name : '',
    toolCallId: typeof p.tool_call_id === 'string' ? p.tool_call_id : '',
    argsPreview: typeof p.args_preview === 'string' ? p.args_preview : '',
    dangerLevel: (p.danger_level as ToolApprovalRequest['dangerLevel']) ?? 'high',
    sessionId:
      typeof event.session_id === 'string'
        ? event.session_id
        : typeof p.session_id === 'string'
          ? p.session_id
          : '',
  }
}

function parseSSEBlock(block: string, callbacks: AgentStreamCallbacks): void {
  let dataStr = ''
  let eventType: string | undefined
  for (const rawLine of block.split('\n')) {
    const line = rawLine.replace(/\r$/, '')
    if (line.startsWith('event:')) {
      eventType = line.slice(6).trim()
    } else if (line.startsWith('data:')) {
      dataStr += line.slice(5).replace(/^\s/, '')
    }
  }
  if (!dataStr) return
  let event: AgentStreamEvent
  try {
    event = JSON.parse(dataStr) as AgentStreamEvent
  } catch {
    return
  }
  if (!event.type) event.type = eventType || 'message'
  dispatchSSEEvent(event, callbacks)
}

export async function executeAgentStream(
  params: AgentExecuteRequest,
  callbacks: AgentStreamCallbacks,
  options: AgentStreamOptions = {},
): Promise<void> {
  const url = buildStreamUrl('/agents/execute/stream', options.baseUrl)
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
    ...acpMethodHeaders(ACP_METHODS.sessionPrompt),
    ...(options.headers ?? {}),
  }
  // D138(承 V4 #96):续传头的写入收敛到 client.ts 的唯一出口(本文件不再直写该头)
  appendResumeEventIdHeader(headers, options.lastEventId)

  try {
    // 2026-10-26:此前只透传调用方 headers、既不注入凭据也不管 401 ——
    // access(15 分钟)过期后表现为"点了执行没反应"(onError 拿到 401 正文)。
    // 走包内唯一裸 fetch 出口:调用方自带 Authorization 时不覆盖,没带才取当前 token;
    // 401 ⇒ 续期后重放一次(body 是 JSON string,可重放)。重放后仍非 2xx 的响应
    // 仍交给下面同一个 `!resp.ok` 分支报错,文案与状态码一字未改。
    const resp = await fetchWithAuthRefresh(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
      signal: options.signal,
    })

    if (!resp.ok || !resp.body) {
      const text = await resp.text().catch(() => '')
      // 2026-12-18:非 2xx 正文统一走 deriveFailureFromBody —— 网关 HTML/CF 错误页不得原样上屏
      callbacks.onError?.(deriveFailureFromBody(text, resp.status).message)
      return
    }

    const reader = resp.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    // G-693:空闲判据与取消分账 —— 每次 read 各起一个期限(收到任何字节即重置)。
    // 取消命中时抛的是 signal.reason 原物(不造 idle 错),两者在下面 catch 里各自定案。
    const idleMs = resolveStreamIdleMs(options.streamIdleMs)

    for (;;) {
      const { done, value } = await raceStreamRead(reader.read(), {
        idleMs,
        signal: options.signal,
        label: 'agent-runtime',
      })
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let boundary: number
      while ((boundary = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, boundary)
        buffer = buffer.slice(boundary + 2)
        if (block.trim()) parseSSEBlock(block, callbacks)
      }
    }
    if (buffer.trim()) parseSSEBlock(buffer, callbacks)
  } catch (err) {
    // G-693 分支①:空闲命中 —— 连接"开着但不再送字节"。必须按 code 认(不得拿文案判),
    // 且不得伪装成 done(那等于把死流报成正常收尾)。
    if (isModelStreamIdleError(err)) {
      callbacks.onError?.(err.message, MODEL_STREAM_IDLE_CODE)
      return
    }
    // G-693 分支②:取消命中。helper 抛的是 signal.reason 原物,而 reason 未必是
    // DOMException(例如 controller.abort('用户切换会话') 给的是字符串)—— 旧写法只认
    // isAbortError,那种取消会被读成"网络异常"。补 `options.signal?.aborted` 判据后,
    // 取消一律走取消语义(与 AgentPane.tsx:339 注释所述"abort 由内部处理成 onDone"一致);
    // 空闲命中时 signal 未 aborted,因此这条不会遮蔽分支①。
    if (isAbortError(err) || options.signal?.aborted) {
      callbacks.onDone?.({ type: 'done' })
      return
    }
    const message = err instanceof Error ? err.message : '网络异常'
    callbacks.onError?.(message)
  }
}

// ============================================================================
// 工具审批响应(2026-08-30 立,对应 AI-Service /api/agents/approval-response)
// 前端审批弹窗 → /api/ai/agent/approval-response(api 层代理)→ ai-service
// ============================================================================

export interface SendToolApprovalParams {
  /** 审批请求 id(tool-approval SSE 事件返回) */
  approvalId: string
  /** 用户决策:approve=批准 / reject=拒绝 */
  decision: ToolApprovalDecision
  /**
   * D84 审批作用域(2026-09-23 立,遵循统一工程规范):
   * once=仅本次(不落授权) / session=本会话同键免弹窗 / always=跨会话同键免弹窗。
   * 缺省 session(兼容旧调用方);授权按 cache_key 精确匹配,不放大到全局。
   */
  scope?: ToolApprovalScope
  /** 用户附带原因(可选,拒绝理由为主),透传到 ai-service 决策提示/审计 */
  reason?: string
}

export async function sendToolApprovalResponse(
  params: SendToolApprovalParams,
): Promise<ToolApprovalResponse> {
  const res = await fetchApi<ToolApprovalResponse>('/ai/agent/approval-response', {
    method: 'POST',
    body: JSON.stringify({
      approvalId: params.approvalId,
      decision: params.decision,
      ...(params.scope !== undefined ? { scope: params.scope } : {}),
      ...(params.reason !== undefined ? { reason: params.reason } : {}),
    }),
  })
  if (!res.success) throw new Error(res.error ?? '审批响应失败')
  return res.data
}

// ============================================================================
// /agent-runtime/* 新路径(第十五轮 API + AI-Service 同步暴露)
// 与上方 /agents/* 旧路径并存,前端各端逐步切换至本组函数。
// ============================================================================

export interface ExecuteAgentRuntimeParams {
  message: string
  mode?: PermissionMode | string
  sessionId?: string
  botId?: string
  /** 幂等键。同一认证用户重复提交只保留一张工单,不再次派工。不能用来改权限。 */
  triggerId?: string
  /** 没点名智能体的候选。服务端默认观察模式只记录,不派工。 */
  proactive?: boolean
}

export interface ExecuteAgentRuntimeResult {
  sessionId: string
  mode: string
  received: string
}

export async function executeAgentRuntime(
  params: ExecuteAgentRuntimeParams,
): Promise<ExecuteAgentRuntimeResult> {
  const res = await fetchApi<ExecuteAgentRuntimeResult>('/agent-runtime/execute', {
    method: 'POST',
    body: JSON.stringify(params),
  })
  if (!res.success) throw new Error(res.error)
  return res.data
}

export interface AgentRuntimeStreamCallbacks {
  onSession?: (data: { sessionId: string }) => void
  onPermission?: (data: {
    mode: string
    toolName?: string
    dangerLevel?: DangerLevel | string
    decision: PermissionDecision | string
  }) => void
  onPlan?: (data: { plan: string }) => void
  onDelta?: (data: { content: string }) => void
  onDone?: (data: { sessionId: string; status: string; summary?: string }) => void
  onError?: (data: { message: string }) => void
  onEvent?: (event: string, data: unknown) => void
}

export interface AgentRuntimeStreamOptions {
  lastEventId?: string
  signal?: AbortSignal
  baseUrl?: string
  headers?: Record<string, string>
}

function parseAgentRuntimeSSEBlock(block: string, callbacks: AgentRuntimeStreamCallbacks): void {
  let eventName: string | undefined
  let dataStr = ''
  for (const rawLine of block.split('\n')) {
    const line = rawLine.replace(/\r$/, '')
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim()
    } else if (line.startsWith('data:')) {
      dataStr += line.slice(5).replace(/^\s/, '')
    }
  }
  if (!eventName || !dataStr) return
  let data: unknown
  try {
    data = JSON.parse(dataStr)
  } catch {
    data = dataStr
  }
  callbacks.onEvent?.(eventName, data)
  switch (eventName) {
    case 'session':
      callbacks.onSession?.(data as { sessionId: string })
      break
    case 'permission':
      callbacks.onPermission?.(
        data as {
          mode: string
          toolName?: string
          dangerLevel?: string
          decision: string
        },
      )
      break
    case 'plan':
      callbacks.onPlan?.(data as { plan: string })
      break
    case 'delta':
      callbacks.onDelta?.(data as { content: string })
      break
    case 'done':
      callbacks.onDone?.(data as { sessionId: string; status: string; summary?: string })
      break
    case 'error':
      callbacks.onError?.(data as { message: string })
      break
  }
}

export async function executeAgentRuntimeStream(
  params: ExecuteAgentRuntimeParams,
  callbacks: AgentRuntimeStreamCallbacks,
  options: AgentRuntimeStreamOptions = {},
): Promise<void> {
  const url = buildStreamUrl('/agent-runtime/execute/stream', options.baseUrl)
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
    ...acpMethodHeaders(ACP_METHODS.sessionPrompt),
    ...(options.headers ?? {}),
  }
  // D138(承 V4 #96):续传头的写入收敛到 client.ts 的唯一出口(本文件不再直写该头)
  appendResumeEventIdHeader(headers, options.lastEventId)

  try {
    // 2026-10-26:同 executeAgentStream —— 走包内唯一裸 fetch 出口(补凭据 + 401 续期后重放一次)。
    const resp = await fetchWithAuthRefresh(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
      signal: options.signal,
    })

    if (!resp.ok || !resp.body) {
      const text = await resp.text().catch(() => '')
      // 2026-12-18:同 executeAgentStream —— 机器错误页不得当错误文案透给回调方
      callbacks.onError?.({ message: deriveFailureFromBody(text, resp.status).message })
      return
    }

    const reader = resp.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let boundary: number
      while ((boundary = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, boundary)
        buffer = buffer.slice(boundary + 2)
        if (block.trim()) parseAgentRuntimeSSEBlock(block, callbacks)
      }
    }
    if (buffer.trim()) parseAgentRuntimeSSEBlock(buffer, callbacks)
  } catch (err) {
    if (isAbortError(err)) {
      callbacks.onDone?.({ sessionId: '', status: 'aborted' })
      return
    }
    const message = err instanceof Error ? err.message : '网络异常'
    callbacks.onError?.({ message })
  }
}

export async function listAgentRuntimeSessions(params?: {
  limit?: number
  offset?: number
}): Promise<{ sessions: SessionState[]; total: number }> {
  const qs = new URLSearchParams()
  if (params?.limit !== undefined) qs.set('limit', String(params.limit))
  if (params?.offset !== undefined) qs.set('offset', String(params.offset))
  const query = qs.toString()
  const url = query ? `/agent-runtime/sessions?${query}` : '/agent-runtime/sessions'
  const res = await fetchApi<{ sessions: SessionState[]; total: number }>(url)
  if (!res.success) throw new Error(res.error)
  return res.data
}

export async function getAgentRuntimeSession(sessionId: string): Promise<SessionState> {
  const res = await fetchApi<SessionState>(
    `/agent-runtime/sessions/${encodeURIComponent(sessionId)}`,
  )
  if (!res.success) throw new Error(res.error)
  return res.data
}

export async function resumeAgentRuntimeSession(
  sessionId: string,
): Promise<{ sessionId: string; status: string }> {
  const res = await fetchApi<{ sessionId: string; status: string }>(
    `/agent-runtime/sessions/${encodeURIComponent(sessionId)}/resume`,
    { method: 'POST' },
  )
  if (!res.success) throw new Error(res.error)
  return res.data
}

export async function getAgentRuntimeStatus(sessionId: string): Promise<{
  sessionId: string
  status: SessionStatus | string
  messageCount: number
}> {
  const res = await fetchApi<{
    sessionId: string
    status: SessionStatus | string
    messageCount: number
  }>(`/agent-runtime/${encodeURIComponent(sessionId)}/status`)
  if (!res.success) throw new Error(res.error)
  return res.data
}

export async function cancelAgentRuntime(
  sessionId: string,
): Promise<{ sessionId: string; status: string }> {
  const res = await fetchApi<{ sessionId: string; status: string }>(
    `/agent-runtime/${encodeURIComponent(sessionId)}/cancel`,
    { method: 'POST' },
  )
  if (!res.success) throw new Error(res.error)
  return res.data
}

export interface CheckAgentRuntimePermissionParams {
  toolName: string
  mode?: PermissionMode | string
  dangerLevel?: DangerLevel | string
}

export async function checkAgentRuntimePermission(
  params: CheckAgentRuntimePermissionParams,
): Promise<{
  toolName: string
  mode: string
  dangerLevel: string
  decision: PermissionDecision | string
}> {
  const qs = new URLSearchParams()
  qs.set('toolName', params.toolName)
  if (params.mode !== undefined) qs.set('mode', String(params.mode))
  if (params.dangerLevel !== undefined) qs.set('dangerLevel', String(params.dangerLevel))
  const res = await fetchApi<{
    toolName: string
    mode: string
    dangerLevel: string
    decision: PermissionDecision | string
  }>(`/agent-runtime/permission/check?${qs.toString()}`)
  if (!res.success) throw new Error(res.error)
  return res.data
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
