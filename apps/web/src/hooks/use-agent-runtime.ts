// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { refreshAccessTokenOnce } from '@ihui/api-client'
import { fetchApi } from '@/lib/api'
import {
  AGENT_TASK_EVENTS,
  parseSelfHealEvent,
  parseThinkingEvent,
  parsePlanStepEvent,
  parseSessionEndEvent,
  parsePermissionModeEvent,
  parseTerminalDeltaEvent,
  parseAgentStatusEvent,
  parseMessageSendEvent,
  parseAgentQuestionEvent,
  parseAgentQuestionResolvedEvent,
  parseHookRunEvent,
} from '@ihui/shared/sse/agent-events'
import type {
  SelfHealEvent,
  AgentPlanStepEvent,
  AgentSessionEndEvent,
  AgentPermissionModeEvent,
  AgentTerminalDeltaEvent,
  AgentTransientStatusEvent,
  AgentMessageSendEvent,
  AgentHookRunEvent,
} from '@ihui/shared/sse/agent-events'
// D27(2026-09-20 立):session_end wire payload 新增可选 deliverables 字段的二次提取。
// shared 白名单解析会丢弃新字段,故在 handler 层从 raw e.data 提取(不碰 shared)。
import { extractSessionDeliverables } from '@/types/agent-delivery'
// 2026-11-21 第 38 项:会话级钩子累计(逐条目计数/耗时),与 hookRuns 同源不同视图。
import {
  EMPTY_HOOK_RUN_STATS,
  accumulateHookRunStats,
  type HookRunStats,
} from '@/hooks/hook-run-stats'
import type { TaskDeliverables } from '@/types/agent-delivery'
// 2026-11-17 立:工作台提问帧落到内联卡。问题体复用聊天侧同一份运行时 schema
// (questionId/prompt/options/allowCustom/allowMultiple/header/expiresAt 一处定义)。
import { parsePendingQuestion } from '@/lib/pending-question'
import type { PendingQuestion } from '@/stores/chat'

export interface AgentSession {
  id: string
  status: string
  children?: AgentSession[]
}

export interface TokenEvent {
  id: string
  type: 'content' | 'tool_call' | 'tool_result'
  value: string
  timestamp: number
}

export interface ToolCallEvent {
  id: string
  tool: string
  args: Record<string, unknown>
  result?: unknown
  status: 'pending' | 'success' | 'error'
  /** L5-8(2026-08-12):工具瞬时失败自动重试次数(>0 显示"重试N次") */
  retryCount?: number
  /** L5-8(2026-08-12):失败错误分类(timeout/connection/http_5xx/http_4xx/cancelled/unknown) */
  errorType?: string
}

// t4 runtime 收敛(2026-09-19):以下 Agent 任务流事件视图类型已迁移至
// @ihui/shared 的 agent-events 单源(事件名常量 + wire/视图双层类型 +
// 逐事件解析器),此处 re-export 维持既有导入面(agent-task-progress-pane 等)不变。
// wire 解析(JSON.parse + 守卫 + snake→camel)由共享 parse* 函数承载,
// 本 hook 仅保留状态组织(FIFO/单值覆盖)职责。
export type {
  SelfHealEvent,
  AgentPlanStepEvent,
  AgentSessionEndEvent,
  AgentPermissionModeEvent,
  AgentTerminalDeltaEvent,
  AgentTransientStatusEvent,
  AgentMessageSendEvent,
}

/** 工作台挂起提问:问题体 + 答复端点所需的 sessionId(2026-11-17 立)。 */
interface AgentPendingQuestion {
  question: PendingQuestion
  sessionId: string
}

export interface UseAgentRuntimeReturn {
  sessionTree: AgentSession[]
  loading: boolean
  tokenStream: TokenEvent[]
  toolCallChain: ToolCallEvent[]
  healEvents: SelfHealEvent[]
  /** P0-5:workbench reasoning 累积(多次 thinking 事件拼接,is_final 收尾) */
  thinkingContent: string
  /** P0-5:plan 步骤时间线(step_index 幂等 upsert) */
  planSteps: AgentPlanStepEvent[]
  /** 2026-11-20:逐钩子运行结果 FIFO(最多 MAX_HOOK_RUNS 条,hook.run 帧到达即追加) */
  hookRuns: AgentHookRunEvent[]
  /**
   * 2026-11-21 第 38 项:会话级钩子累计(逐条目计数 + 耗时合计/峰值)。
   * 与 `hookRuns` 同源不同视图 —— FIFO 淘汰不影响累计,面板可报"这一轮 200 次里 3 次超时"。
   */
  hookStats: HookRunStats
  /** P1(2026-09-19):session 结束摘要(最后一次 session_end 事件) */
  sessionEnd: AgentSessionEndEvent | null
  /** P1(2026-09-19):权限模式切换(最后一次 permission-mode 事件) */
  permissionMode: AgentPermissionModeEvent | null
  /** P1(2026-09-19):运行时终端增量输出 FIFO(terminal-delta) */
  terminalDeltas: AgentTerminalDeltaEvent[]
  /** P1(2026-09-19):agent 瞬态状态(resuming/pausing/cancelling) */
  agentStatus: AgentTransientStatusEvent | null
  /** P1(2026-09-19):最近一轮 LLM 请求发出通知(message_send) */
  lastMessageSend: AgentMessageSendEvent | null
  /** D27(2026-09-20 立):session_end wire payload 的 deliverables 二次提取结果
   *  (单值覆盖,session_end 到达时重设;事件缺该字段或解析失败为 null) */
  sessionDeliverables: TaskDeliverables | null
  /**
   * 2026-11-17:工作台挂起提问(question 帧到达即有值,question-resolved 或换 agent 时清空)。
   * 卡片在 agent-task-progress-pane 顶部渲染;答复走同一结构化 REST 端点。
   */
  pendingQuestion: AgentPendingQuestion | null
  connected: boolean
  /**
   * 2026-10-26:运行时事件流**致命**断开的原因(非 null = 流已停,不会再自己活过来)。
   * null = 未判定/正常。瞬态网络抖动不写这里(那是 EventSource 内置重连的职权)。
   */
  streamError: string | null
}

/** 自愈事件 FIFO 上限(单 run 事件量小,50 条足够覆盖长会话) */
const MAX_HEAL_EVENTS = 50
/** plan 步骤 FIFO 上限(长任务步骤数有限,100 条兜底) */
const MAX_PLAN_STEPS = 100
/** terminal-delta FIFO 上限(4 行/帧,200 帧 ≈ 800 行输出,防长命令刷爆内存) */
const MAX_TERMINAL_DELTAS = 200
/** hook-run FIFO 上限(每枚工具调用最多几条钩子,50 帧足够覆盖一次会话的诊断面) */
const MAX_HOOK_RUNS = 50

// 2026-09-19:content 匿名形态已删除(/agents/tasks/stream 全部为命名事件,
// onmessage 运行时不可达),SsePayload 仅保留守门认可的 tool_call/tool_result 分支形态。
type SsePayload = {
  id: string
  tool: string
  args: Record<string, unknown>
  status: ToolCallEvent['status']
  result?: unknown
} & { type: typeof AGENT_TASK_EVENTS.TOOL_CALL | typeof AGENT_TASK_EVENTS.TOOL_RESULT }

function appendHealFifo(prev: SelfHealEvent[], evt: SelfHealEvent): SelfHealEvent[] {
  const next = [...prev, evt]
  return next.length > MAX_HEAL_EVENTS ? next.slice(next.length - MAX_HEAL_EVENTS) : next
}

/** Agent 运行时 Hook:session 列表(fetch)+ 实时 token/工具调用流(SSE)。 */
export function useAgentRuntime(agentId: string | null): UseAgentRuntimeReturn {
  const [sessionTree, setSessionTree] = React.useState<AgentSession[]>([])
  const [loading, setLoading] = React.useState(false)
  const [tokenStream, setTokenStream] = React.useState<TokenEvent[]>([])
  const [toolCallChain, setToolCallChain] = React.useState<ToolCallEvent[]>([])
  /** 2-3 第四批(2026-09-12):自愈事件 FIFO(带 event: self-heal 的命名 SSE 事件) */
  const [healEvents, setHealEvents] = React.useState<SelfHealEvent[]>([])
  /** P0-5(2026-09-13):workbench reasoning 累积(命名 SSE 事件 thinking) */
  const [thinkingContent, setThinkingContent] = React.useState('')
  /** P0-5(2026-09-13):plan 步骤时间线(命名 SSE 事件 plan-step) */
  const [planSteps, setPlanSteps] = React.useState<AgentPlanStepEvent[]>([])
  /**
   * 2026-11-20 第 26 项:hook-run 逐钩子运行结果(命名 SSE 事件 hook-run,FIFO)。
   * 与 hook-failed(钩子自己挂了)分工:这里报"钩子跑了并给出裁决/改写/超时"。
   */
  const [hookRuns, setHookRuns] = React.useState<AgentHookRunEvent[]>([])
  /**
   * 2026-11-21 第 38 项:会话级累计。**刻意与 hookRuns 分开存**:FIFO 只留 50 条,
   * 用它算总数会让"跑过 200 次"被截成"50 次",失败率分母失真。
   */
  const [hookStats, setHookStats] = React.useState<HookRunStats>(EMPTY_HOOK_RUN_STATS)
  /** P1(2026-09-19):session 结束摘要(命名 SSE 事件 session_end,单值覆盖) */
  const [sessionEnd, setSessionEnd] = React.useState<AgentSessionEndEvent | null>(null)
  /** P1(2026-09-19):权限模式切换(命名 SSE 事件 permission-mode,单值覆盖) */
  const [permissionMode, setPermissionMode] = React.useState<AgentPermissionModeEvent | null>(null)
  /** P1(2026-09-19):运行时终端增量输出(命名 SSE 事件 terminal-delta,FIFO) */
  const [terminalDeltas, setTerminalDeltas] = React.useState<AgentTerminalDeltaEvent[]>([])
  /** P1(2026-09-19):agent 瞬态状态(命名 SSE 事件 agent-status,单值覆盖) */
  const [agentStatus, setAgentStatus] = React.useState<AgentTransientStatusEvent | null>(null)
  /** P1(2026-09-19):最近一轮 LLM 请求发出(命名 SSE 事件 message_send,单值覆盖) */
  const [lastMessageSend, setLastMessageSend] = React.useState<AgentMessageSendEvent | null>(null)
  /** D27(2026-09-20 立):session_end 携带的交付清单(命名 SSE 事件二次提取,单值覆盖) */
  const [sessionDeliverables, setSessionDeliverables] = React.useState<TaskDeliverables | null>(
    null,
  )
  /** 2026-11-17:工作台挂起提问（question → 有值；question-resolved 按 questionId 摘除） */
  const [pendingQuestion, setPendingQuestion] = React.useState<AgentPendingQuestion | null>(null)
  const [connected, setConnected] = React.useState(false)
  /** 2026-10-26:流致命断开的原因(见 UseAgentRuntimeReturn.streamError) */
  const [streamError, setStreamError] = React.useState<string | null>(null)
  /**
   * 续期后重建 EventSource 的扳机:bump 一次 ⇒ 本 effect 重跑(cleanup 关掉死流)。
   * 用 nonce 而不是自己 new 一条流,是为了让"重建"与"首次连接"共用同一段注册代码,
   * 不出现第二份 handler 接线(那正是漂移的成因)。
   */
  const [streamNonce, setStreamNonce] = React.useState(0)
  /**
   * 「本次 agent 的这条流已经用过那唯一一次续期」的账。必须跨 effect 重跑存活
   * (nonce  bump 就是一次重跑),且换 agent 时重新记账。
   */
  const authRetryRef = React.useRef<{ agentId: string | null; tried: boolean }>({
    agentId: null,
    tried: false,
  })
  const esRef = React.useRef<EventSource | null>(null)

  React.useEffect(() => {
    if (!agentId) {
      setSessionTree([])
      return
    }
    let cancelled = false
    setLoading(true)
    void (async () => {
      try {
        const res = await fetchApi<{ list?: AgentSession[]; data?: AgentSession[] }>(
          '/api/admin/agent-task',
        )
        if (cancelled) return
        if (res.success) {
          setSessionTree(res.data.list ?? res.data.data ?? [])
        }
      } catch {
        /* 降级空树 */
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [agentId])

  React.useEffect(() => {
    if (!agentId || typeof window === 'undefined' || !('EventSource' in window)) {
      setTokenStream([])
      setToolCallChain([])
      setHealEvents([])
      setThinkingContent('')
      setPlanSteps([])
      setSessionEnd(null)
      setPermissionMode(null)
      setTerminalDeltas([])
      setAgentStatus(null)
      setLastMessageSend(null)
      setSessionDeliverables(null)
      setPendingQuestion(null)
      setConnected(false)
      setStreamError(null)
      return
    }
    const url = `/api/agents/tasks/stream?agentId=${encodeURIComponent(agentId)}`
    const es = new EventSource(url)
    esRef.current = es

    es.onopen = () => {
      setConnected(true)
      setStreamError(null)
      // BUG-11:真正连上 ⇒ 本条流「唯一一次续期」预算重新发放。旧实现只在换 agentId
      // 时复位,同一 agentId 长会话首次续期成功后 tried 恒 true,15 分钟后第二次
      // 401 直接落 unauthorized-after-refresh 永久死透。
      authRetryRef.current = { agentId, tried: false }
    }
    /**
     * 2026-10-26 修「cookie 内那枚 15 分钟 JWT 过期后,运行时事件流静默死透」。
     * EventSource 的 onerror 有两种互斥成因,旧实现把它们混成一桶(一律"交给内置重连"):
     *   - CONNECTING ⇒ 瞬态抖动,浏览器**正在**自动重连 ⇒ 这里不许续期、不许报错
     *     (错了就是把网络抖动读成会话失效,违反"判不出不得登出"红线);
     *   - CLOSED     ⇒ 致命失败(HTTP 401/403/410、内容类型不符),浏览器**不再**重连
     *     ⇒ 旧代码以为还在重连,于是功能哑掉而零报错。
     * 致命档唯一出路 = 换新凭据(cookie 随续期一起重写)后重建一条流,且只重建一次;
     * 续期失败或重建仍致命 ⇒ 置 streamError 并大声记一行(界面文案需补五语言 i18n,
     * 不属本批范围,与 use-agent-stream 尾帧账目同一口径走 console)。
     * 同一条分档口径另见 use-admin-insights-stream.ts / tool-approval-dialog.tsx / useAgentSSE.ts。
     */
    es.onerror = () => {
      setConnected(false)
      if (es.readyState !== EventSource.CLOSED) return
      void (async () => {
        if (authRetryRef.current.agentId !== agentId) {
          authRetryRef.current = { agentId, tried: false }
        }
        if (authRetryRef.current.tried) {
          setStreamError('unauthorized-after-refresh')
          console.error(
            `[use-agent-runtime] agent stream dead: unauthorized-after-refresh agentId=${agentId}`,
          )
          return
        }
        authRetryRef.current = { agentId, tried: true }
        const fresh = await refreshAccessTokenOnce()
        if (fresh) {
          setStreamNonce((n) => n + 1)
          return
        }
        setStreamError('refresh-failed')
        console.error(`[use-agent-runtime] agent stream dead: refresh-failed agentId=${agentId}`)
      })()
    }
    es.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data) as SsePayload
        if (data.type === AGENT_TASK_EVENTS.TOOL_CALL) {
          const d = data as ToolCallEvent & { type: 'tool_call' }
          setToolCallChain((prev) => [
            ...prev,
            {
              id: d.id,
              tool: d.tool,
              args: d.args,
              status: d.status ?? 'pending',
              // L5-8(2026-08-12):透传重试次数/错误分类(AgentLoopV2 事件源)
              retryCount: d.retryCount,
              errorType: d.errorType,
            },
          ])
        } else if (data.type === AGENT_TASK_EVENTS.TOOL_RESULT) {
          const d = data as {
            id: string
            result?: unknown
            status: ToolCallEvent['status']
            retryCount?: number
            errorType?: string
          }
          setToolCallChain((prev) =>
            prev.map((c) =>
              c.id === d.id
                ? {
                    ...c,
                    result: d.result,
                    status: d.status,
                    retryCount: d.retryCount,
                    errorType: d.errorType,
                  }
                : c,
            ),
          )
        }
      } catch {
        /* 忽略非 JSON 事件 */
      }
    }

    // 2-3 第四批(2026-09-12):self-heal 是命名 SSE 事件(带 `event: self-heal` 行),
    // 不触发 onmessage,必须 addEventListener(参照 tool-approval-dialog 模式)。
    // t4(2026-09-19):wire 解析迁移至共享 parseSelfHealEvent,此处仅保留 FIFO 状态组织。
    es.addEventListener(AGENT_TASK_EVENTS.SELF_HEAL, (e) => {
      const evt = parseSelfHealEvent(e.data)
      if (evt) setHealEvents((prev) => appendHealFifo(prev, evt))
    })

    // P0-5(2026-09-13):thinking 是命名 SSE 事件(agents.py "thinking.delta"→"thinking")。
    // reasoning 整段一次性到达,同一 run 多次事件拼接累积;is_final 收尾(当前实现整段透传,追加即可)。
    // t4(2026-09-19):wire 解析迁移至共享 parseThinkingEvent,此处仅保留拼接策略。
    es.addEventListener(AGENT_TASK_EVENTS.THINKING, (e) => {
      const evt = parseThinkingEvent(e.data)
      if (!evt) return
      setThinkingContent((prev) => (prev.length > 0 ? `${prev}\n\n${evt.content}` : evt.content))
    })

    // P0-5(2026-09-13):plan-step 是命名 SSE 事件(agents.py "plan.step"→"plan-step")。
    // started upsert 条目,completed/blocked 更新状态;同 step_index 幂等。
    // t4(2026-09-19):wire 解析迁移至共享 parsePlanStepEvent,此处仅保留幂等 upsert。
    es.addEventListener(AGENT_TASK_EVENTS.PLAN_STEP, (e) => {
      const evt = parsePlanStepEvent(e.data)
      if (!evt) return
      setPlanSteps((prev) => {
        const idx = prev.findIndex((s) => s.stepIndex === evt.stepIndex)
        if (idx === -1) {
          const next = [...prev, evt]
          return next.length > MAX_PLAN_STEPS ? next.slice(next.length - MAX_PLAN_STEPS) : next
        }
        const next = [...prev]
        next[idx] = { ...next[idx]!, ...evt }
        return next
      })
    })

    // 2026-11-20 第 26 项:hook-run 是命名 SSE 事件(hook "hook.run"→"hook-run"),
    // 载荷 {run_id, tool_name, tool_call_id, hooks:[{name,kind,status,durationMs}]}。
    // 空 hooks 帧在共享解析层已被拒(后端同样"空表不发"),这里只做 FIFO 追加。
    es.addEventListener(AGENT_TASK_EVENTS.HOOK_RUN, (e) => {
      const evt = parseHookRunEvent(e.data)
      if (!evt) return
      // 第 38 项:先累计(不受 FIFO 淘汰影响),再追加滚动窗口。
      setHookStats((prev) => accumulateHookRunStats(prev, evt))
      setHookRuns((prev) => {
        const next = [...prev, evt]
        return next.length > MAX_HOOK_RUNS ? next.slice(next.length - MAX_HOOK_RUNS) : next
      })
    })

    // P1(2026-09-19):session_end 是命名 SSE 事件(hook "session.end"→"session_end"),
    // payload {session_id,user_id,success,stop_reason,total_iterations,total_duration_ms}。
    // t4(2026-09-19):wire 解析迁移至共享 parseSessionEndEvent,此处仅保留单值覆盖。
    // D27(2026-09-20 立):共享白名单解析会丢弃新增 deliverables 字段,此处对
    // e.data(raw JSON 字符串)做二次提取,单值覆盖(无该字段/解析失败为 null)。
    es.addEventListener(AGENT_TASK_EVENTS.SESSION_END, (e) => {
      const evt = parseSessionEndEvent(e.data)
      if (evt) setSessionEnd(evt)
      setSessionDeliverables(extractSessionDeliverables(e.data))
    })

    // P1(2026-09-19):permission-mode(hook "permission.mode"→"permission-mode"),
    // 高危工具审批门模式/决策变化,单值覆盖。
    // t4(2026-09-19):wire 解析迁移至共享 parsePermissionModeEvent。
    es.addEventListener(AGENT_TASK_EVENTS.PERMISSION_MODE, (e) => {
      const evt = parsePermissionModeEvent(e.data)
      if (evt) setPermissionMode(evt)
    })

    // P1(2026-09-19):terminal-delta(hook "terminal.delta"→"terminal-delta"),
    // run_command 逐行 stdout/stderr(4 行/帧节流);FIFO 上限 MAX_TERMINAL_DELTAS。
    // t4(2026-09-19):wire 解析迁移至共享 parseTerminalDeltaEvent,此处仅保留 FIFO。
    es.addEventListener(AGENT_TASK_EVENTS.TERMINAL_DELTA, (e) => {
      const evt = parseTerminalDeltaEvent(e.data)
      if (!evt) return
      setTerminalDeltas((prev) => {
        const next = [...prev, evt]
        return next.length > MAX_TERMINAL_DELTAS
          ? next.slice(next.length - MAX_TERMINAL_DELTAS)
          : next
      })
    })

    // P1(2026-09-19):agent-status(hook "agent.status"→"agent-status"),
    // pause/cancel 过渡(resuming/pausing/cancelling),单值覆盖。
    // t4(2026-09-19):wire 解析迁移至共享 parseAgentStatusEvent。
    es.addEventListener(AGENT_TASK_EVENTS.AGENT_STATUS, (e) => {
      const evt = parseAgentStatusEvent(e.data)
      if (evt) setAgentStatus(evt)
    })

    // P1(2026-09-19):message_send(hook "message.send"→"message_send"),
    // 本轮 LLM 请求即将发出,单值覆盖。
    // t4(2026-09-19):wire 解析迁移至共享 parseMessageSendEvent。
    es.addEventListener(AGENT_TASK_EVENTS.MESSAGE_SEND, (e) => {
      const evt = parseMessageSendEvent(e.data)
      if (evt) setLastMessageSend(evt)
    })

    // 2026-11-17(工作台提问闭环):与主聊天流同名同形的两帧。
    // question 体走聊天侧同一份 PendingQuestionSchema(脏帧不入状态,卡片不弹半截);
    // question-resolved 按 questionId 逐字匹配摘除,避免别的问题把自己的卡抹掉。
    es.addEventListener(AGENT_TASK_EVENTS.QUESTION, (e) => {
      const evt = parseAgentQuestionEvent(e.data)
      if (!evt) return
      const question = parsePendingQuestion(evt.question)
      if (!question) return
      setPendingQuestion({ question, sessionId: evt.sessionId })
    })

    es.addEventListener(AGENT_TASK_EVENTS.QUESTION_RESOLVED, (e) => {
      const evt = parseAgentQuestionResolvedEvent(e.data)
      if (!evt) return
      setPendingQuestion((prev) =>
        prev && prev.question.questionId === evt.questionId ? null : prev,
      )
    })

    return () => {
      es.close()
      esRef.current = null
      setConnected(false)
      setThinkingContent('')
      setPlanSteps([])
      setSessionEnd(null)
      setPermissionMode(null)
      setTerminalDeltas([])
      setAgentStatus(null)
      setLastMessageSend(null)
      setHookRuns([])
      setSessionDeliverables(null)
      setPendingQuestion(null)
      // 2026-11-08(W-09):切换 agentId 时一并清空事件派生状态。
      // 漏掉这四项会让 A 的 token 流/工具链挂到 B 上(toolCallChain 还是追加写)。
      // 第 38 项:累计同批清空(否则 A 的超时计数会挂到 B 的失败率里)。
      setHookStats(EMPTY_HOOK_RUN_STATS)
      setTokenStream([])
      setToolCallChain([])
      setHealEvents([])
      setStreamError(null)
    }
    // streamNonce 变化 = 续期后要求重建这条流(见 es.onerror 的致命档分支)
  }, [agentId, streamNonce])

  return {
    sessionTree,
    loading,
    tokenStream,
    toolCallChain,
    healEvents,
    thinkingContent,
    planSteps,
    hookRuns,
    hookStats,
    sessionEnd,
    permissionMode,
    terminalDeltas,
    agentStatus,
    lastMessageSend,
    sessionDeliverables,
    pendingQuestion,
    connected,
    streamError,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
