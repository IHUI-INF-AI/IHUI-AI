// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import type { ToolApprovalOperationScope, ToolApprovalReasonCode } from '@ihui/api-client'
import type { ToolApprovalRequest } from '@ihui/types'

/** 全局审批请求事件名(executeAgentStream 等消费方收到 SSE tool-approval 后可派发)。 */
export const TOOL_APPROVAL_EVENT = 'ihui:tool-approval'

/**
 * D159(2026-09-30 立):审批弹窗上的**逐请求事实**(视图形态,camelCase)。
 *
 * 线格式是 snake_case,权威清单在 `packages/shared/src/sse/contract.ts`
 * 的 `ToolApprovalExecEnvironmentWire` / `ToolApprovalNetworkTargetWire`,与本型的
 * 键**逐字对应**(只差大小写命名法,与 `approval_id → approvalId` 同一映射规矩)。
 * 本型住在组件这一层,是因为 `@ihui/types` 与两个解析面都不在本票文件清单内 ——
 * 见下方 `ChatStreamToolApprovalRequest` 的注释。
 */
export interface ToolApprovalExecEnvironment {
  /**
   * false = 服务端上报了这件事但**读不到**这次的真值 ⇒ 界面只能写"未上报"。
   * 与"整字段缺席"(回退开关关档)是两态,合成一态就是拿通用文案冒充事实。
   */
  available: boolean
  inSandbox?: boolean
  backend?: string
  /** 只有 local(不隔离)与 docker(隔离)有可读语义;其余 ⇒ undefined,界面不出这行 */
  networkIsolated?: boolean
  degraded?: boolean
  degradeNote?: string
}

/** 本次要连的网络目标(`display` 恒为 `host:port`,不显示归一键/哈希)。 */
export interface ToolApprovalNetworkTarget {
  host: string
  port: number
  protocol: string
  display: string
  reason?: string
}

/** 归一后的词表(未知原因 ⇒ 'unknown',界面按"未知"渲染,不把后端原文当文案直出)。 */
export const NETWORK_DENIAL_REASON_UNKNOWN = 'unknown'

// 批次 2(2026-11-06):结构化审批决策信息的标签映射(与 messages 的 editor.toolApproval
// 同名键对齐)。封闭集外的词在解析层已被丢弃,这里不再兜底造词。
export const REASON_LABEL_KEYS = {
  dangerous_command: 'reasonDangerousCommand',
  destructive_operation: 'reasonDestructiveOperation',
  writes_files: 'reasonWritesFiles',
  deletes_files: 'reasonDeletesFiles',
  executes_command: 'reasonExecutesCommand',
  network_access: 'reasonNetworkAccess',
  database_write: 'reasonDatabaseWrite',
  high_risk_tool: 'reasonHighRiskTool',
  requires_confirmation: 'reasonRequiresConfirmation',
} as const

export const OPERATION_SCOPE_LABEL_KEYS = {
  fs_read: 'scopeFsRead',
  fs_write: 'scopeFsWrite',
  fs_delete: 'scopeFsDelete',
  exec: 'scopeExec',
  network: 'scopeNetwork',
  db: 'scopeDb',
  other: 'scopeOther',
} as const

export const RISK_LABEL_KEYS = {
  low: 'riskLow',
  medium: 'riskMedium',
  high: 'riskHigh',
} as const

/**
 * V3 #58(2026-09-26 立):主对话流审批请求在通用 ToolApprovalRequest 上附加的路由标记。
 * 两条审批链路的决策回传端点不同,弹窗必须按 channel 分流:
 * - channel='chat-stream' → 主对话流(llm.py _approval_sessions),决策经
 *   postToolApprovalResponse 直连 ai-service `/llm/complete/stream/{id}/approval-response`;
 * - 无 channel(agent 任务流)→ agent_loop_v2 审批注册表,走既有
 *   sendToolApprovalResponse(网关 /agent/approval-response 代理)。
 * 两套注册表互不相通,回错端点会让等待方 120s 超时 —— 这是路由标记存在的理由。
 *
 * D159(2026-09-30 立)再附加**逐请求的执行环境/网络目标事实**。三个字段都是可选:
 * - 全部缺席 = 服务端回退开关 `IHUI_APPROVAL_ENV_REPORT=0` ⇒ 环境区块整块不渲染
 *   (回到本票落地前的形态,不是"渲染成未上报");
 * - `execEnvironment.available === false` = 开关开着而服务端**读不到** ⇒ 必须显示
 *   "未上报"。把这一态渲染成"沙箱内/沙箱外"就是误导用户放行,比不显示更糟
 *   (票第 8 栏爆炸半径;反向对照用例 `tool-approval-environment.test.tsx` 钉住)。
 * `@ihui/types` 的 `ToolApprovalRequest` 不在本票文件清单内,所以扩展形态住在这里 ——
 * 载荷字段清单的权威在 `packages/shared/src/sse/contract.ts`(两份同形,由守门对账)。
 */
export interface ChatStreamToolApprovalRequest extends ToolApprovalRequest {
  channel: 'chat-stream'
  /** 逐请求执行环境(缺席 = 未上报开关关档) */
  execEnvironment?: ToolApprovalExecEnvironment
  /** 本次要连的网络目标(在位才给"允许该目标"三档) */
  networkTarget?: ToolApprovalNetworkTarget
  /** 已被静态策略判死的目标清单("还没有规则"不算被拦) */
  blockedNetworkTargets?: ToolApprovalNetworkTarget[]
  // 批次 2(2026-11-06):结构化审批决策信息(全部可选)。缺席 = 老生产者/描述失败,
  // 弹窗退回 argsPreview 裸 JSON;不是"没有风险/没有目录"。线格式权威在 contract.ts。
  reasonCode?: ToolApprovalReasonCode
  riskLevel?: 'low' | 'medium' | 'high'
  argv?: string[] | null
  cwd?: string | null
  affectedPaths?: string[]
  scope?: ToolApprovalOperationScope
  summary?: string
}

/** 弹窗内部使用的合并形态(agent 任务流也带得上环境字段,不受 channel 标记约束)。 */
export type ApprovalRequestView = ToolApprovalRequest &
  Partial<Omit<ChatStreamToolApprovalRequest, keyof ToolApprovalRequest>>

/** 派发审批请求到全局弹窗(供 executeAgentStream / send-message 等消费方桥接)。 */
export function dispatchToolApprovalRequest(
  req: ToolApprovalRequest | ChatStreamToolApprovalRequest,
): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(TOOL_APPROVAL_EVENT, { detail: req }))
}

// ---------------------------------------------------------------------------
// D158(2026-09-28):审批第四档「批准并把这类命令加入放行」的前端判据。
// 规则是 scope 的正交扩展(独立 state,不塞进 ToolApprovalScope 三档联合);
// 仅 chat-stream 通道 + run_command 显示 —— agent 任务流的网关 schema 会静默
// 丢弃 grant_rule,对那条通道展示该选项等于"看起来有、其实没装车"。
// ---------------------------------------------------------------------------

/** D158 第四档上送的固定口径:按 argv 前 2 个 token 落前缀规则(与后端预填一致)。 */
export const GRANT_RULE_TOKENS = 2

/** D158:高危命令片段最小表(命令全文命中任一片段即要求二次确认)。 */
export const DANGEROUS_COMMAND_PATTERNS: readonly string[] = [
  'rm -rf',
  'rm -fr',
  'mkfs',
  'dd if=',
  'shutdown',
  'reboot',
  'halt',
  'del /f',
  'rd /s',
  ':(){',
]

/** 从 argsPreview(JSON,可能被 200 字符截断)尽力还原 run_command 的 argv。 */
export function extractRunCommandArgv(argsPreview: string): string[] {
  try {
    const parsed: unknown = JSON.parse(argsPreview)
    if (parsed && typeof parsed === 'object') {
      const argv = (parsed as { argv?: unknown }).argv
      if (Array.isArray(argv)) {
        const tokens = argv.filter((x): x is string => typeof x === 'string' && x.trim() !== '')
        if (tokens.length > 0) return tokens
      }
      const command = (parsed as { command?: unknown }).command
      if (typeof command === 'string' && command.trim() !== '') {
        return command.trim().split(/\s+/)
      }
    }
  } catch {
    // 截断的 JSON 落到这里,退回原文按空白切词兜底
  }
  const text = argsPreview.trim()
  return text === '' ? [] : text.split(/\s+/)
}

/** 命令全文(小写)是否命中高危片段表。 */
export function isDangerousCommand(argv: readonly string[]): boolean {
  const cmdline = argv.join(' ').toLowerCase()
  return DANGEROUS_COMMAND_PATTERNS.some((p) => cmdline.includes(p))
}

// ---------------------------------------------------------------------------
// D161(2026-09-29 立):审批卡上的四个「决策信息字段」推导层(纯函数)。
//
// 信息源红线:四字段只准从**引擎侧已有的事实**推导(危险档 / 会话归属 / 检查点通道),
// 不得新造人工登记表;推不出来 ⇒ undefined ⇒ 整行不渲染(不显示空标签或"—")。
// 出口「在上下文中处理」本票不做:跳回锚点(待批工具调用在消息流里的落点)对全局
// EventSource 通道的跨会话请求不可机检(目标会话未必挂载),且可见跳转必须关掉
// 决策面(关掉 = 交给后端超时拒绝,语义陷阱)—— 只做字段展示(报告已登记)。
// ---------------------------------------------------------------------------

/** 状态四档(竞品词表对齐;四档标签 key 全部入词表,零死 key)。 */
export type ApprovalCardState = 'blocking' | 'requested' | 'waitingForMe' | 'overdue'

/**
 * 状态四档推导。入参全部是引擎侧/弹窗自身事实:
 * - overdue:审批截止通道(引擎侧今天没有 —— 恒 false,不伪造"已过期");
 * - isCurrent:是否正在展示中(弹窗逐条只渲染 current,排队中的请求不渲染卡片);
 * - belongsToOpenConversation:该审批是否正阻塞当前打开的会话(排队中的条目才分得出
 *   "阻塞眼前"与"等待处理";弹窗目前不渲染排队条目 ⇒ 该通道暂时不可达,词表先挂上)。
 */
export function deriveApprovalCardState(args: {
  isCurrent: boolean
  belongsToOpenConversation: boolean
  overdue: boolean
}): ApprovalCardState {
  if (args.overdue) return 'overdue'
  if (args.isCurrent) return 'waitingForMe'
  if (args.belongsToOpenConversation) return 'blocking'
  return 'requested'
}

/** 四档 → 词表 key(整 Record 覆盖,五语言齐 + 零死 key 的引用面)。 */
export const DECISION_STATE_LABEL_KEYS: Record<ApprovalCardState, string> = {
  blocking: 'stateBlocking',
  requested: 'stateRequested',
  waitingForMe: 'stateWaitingForMe',
  overdue: 'stateOverdue',
}

/** 审批门认识的危险档(与 @ihui/types ToolApprovalDangerLevel 同源)。 */
export const KNOWN_DANGER_LEVELS: ReadonlySet<string> = new Set(['high', 'medium', 'low'])

/**
 * whyNow(为什么现在):审批门在执行前拦下该调用、未决策不执行 —— 这两条都是
 * 引擎侧文档化事实;但**危险档读不出已知值**时,"为什么"就说不完整 ⇒ 无值。
 */
export function deriveWhyNow(
  req: Pick<ApprovalRequestView, 'toolName' | 'dangerLevel'>,
): { toolName: string; dangerLevel: string } | undefined {
  const toolName = typeof req.toolName === 'string' ? req.toolName.trim() : ''
  const dangerLevel = typeof req.dangerLevel === 'string' ? req.dangerLevel : ''
  if (toolName === '' || !KNOWN_DANGER_LEVELS.has(dangerLevel)) return undefined
  return { toolName, dangerLevel }
}

/**
 * whyYou(为什么找我):审批请求经**你自己的**通道送达(全局任务流 / 本地回调),
 * 归属靠会话 id 说清;chat-stream 通道的 sessionId 可缺席 ⇒ 缺席即无值(不猜归属)。
 */
export function deriveWhyYou(req: Pick<ApprovalRequestView, 'sessionId'>):
  | {
      sessionId: string
    }
  | undefined {
  const sessionId = typeof req.sessionId === 'string' ? req.sessionId.trim() : ''
  return sessionId === '' ? undefined : { sessionId }
}

/**
 * afterDecision(决定后):批准 ⇒ 工具立即执行;拒绝 ⇒ 不执行、结果以 error 回填 LLM
 * (引擎侧既有语义,弹窗头注即此口径)。工具名缺席 ⇒ 无法点名将执行什么 ⇒ 无值。
 */
export function deriveAfterDecision(req: Pick<ApprovalRequestView, 'toolName'>):
  | {
      toolName: string
    }
  | undefined {
  const toolName = typeof req.toolName === 'string' ? req.toolName.trim() : ''
  return toolName === '' ? undefined : { toolName }
}

/** 可逆性通道读数:idle=无会话可查;loading=在读(先不出行);novalue=读失败;value=真值。 */
export type ReversibilityRead =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'novalue' }
  | { kind: 'value'; checkpointCount: number }

export interface ApprovalDialogState {
  /** 当前展示中的审批请求(一次一个,其余排队) */
  current: ApprovalRequestView | null
  /** 排队等待的审批请求 */
  queue: ApprovalRequestView[]
  /** 是否正在提交决策(按钮禁用,防重复提交) */
  sending: boolean
}

export const INITIAL_STATE: ApprovalDialogState = { current: null, queue: [], sending: false }

// ---------------------------------------------------------------------------
// V3 #65/D71:「正在等人决策」这件事的**唯一事实源**。
//
// 为什么要在弹窗这一侧发布、而不是让消费方去猜:审批请求经 DOM CustomEvent 单向流进弹窗,
// 外面**没有任何可查询的状态**,于是 D71 `turn-status` 里最要紧的那一格 `waitingConfirm`
// 在 web 侧结构性拿不到 —— 徽章头注写的"现状无处可见,是用户中断的直接成因",缺的就是
// 这一个出口。在弹窗内部发布 = 状态与它的真正持有者同处一地,不会出现第二套判定。
// ---------------------------------------------------------------------------

let pendingApprovalRequest: ToolApprovalRequest | null = null
export const pendingApprovalListeners = new Set<() => void>()

export function publishToolApprovalPending(req: ToolApprovalRequest | null): void {
  if (pendingApprovalRequest === req) return
  pendingApprovalRequest = req
  for (const listener of pendingApprovalListeners) listener()
}

/** 订阅"是否有一条审批在等人决策"(供 useSyncExternalStore 用)。 */
export function subscribeToolApprovalPending(listener: () => void): () => void {
  pendingApprovalListeners.add(listener)
  return () => {
    pendingApprovalListeners.delete(listener)
  }
}

/** 当前等待决策的审批请求;null = 没有。SSR 快照恒 null(弹窗不在服务端渲染)。 */
export function getToolApprovalPending(): ToolApprovalRequest | null {
  return typeof window === 'undefined' ? null : pendingApprovalRequest
}

export function getToolApprovalPendingSnapshot(): boolean {
  return pendingApprovalRequest !== null
}

/** 是否有一条高危工具审批正等待用户决策 —— `waitingConfirm` 的事实源。 */
export function useToolApprovalPending(): boolean {
  return React.useSyncExternalStore(
    subscribeToolApprovalPending,
    getToolApprovalPendingSnapshot,
    () => false,
  )
}
