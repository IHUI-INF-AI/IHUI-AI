// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { AlertCircle, ChevronRight, Loader2, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { resolveContextDenominatorModel } from '@/lib/usage-fallback'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'

/**
 * 层栈 id(见 @/lib/overlay-stack):
 * - AGENT_TASK_PANE_ID:面板本身(unpin 状态下 Esc 关闭)
 * - AGENT_TASK_HELP_ID:帮助浮层(打开时 Esc 优先关帮助,是内层/栈顶)
 */
const AGENT_TASK_PANE_ID = 'agent-task-progress-pane'
const AGENT_TASK_HELP_ID = 'agent-task-progress-pane-help'
import { TapTarget } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { TooltipProvider } from '@/components/feedback'
import {
  useAgentProgressPaneStore,
  hydrateAgentProgressPaneFromStorage,
} from '@/stores/agent-progress-pane'
import { useChatStore } from '@/stores/chat'
import {
  postQuestionResponse,
  type QuestionAnswerPayload,
  type QuestionResponseStatus,
} from '@/hooks/use-chat/question-response'
import { getModelContextCapacity } from '@ihui/api-client'
import { useProgressJumpStoreForPane } from '@/stores/progress-jump-store'
import { useTimelineStore } from '@/stores/timeline-store'
import { useLoginDialogStore } from '@/stores/login-dialog'
import { useAgentProgress } from '@/hooks/use-agent-progress'
import { useStreamingThrottledMessages } from '@/hooks/use-streaming-throttled-messages'
import { useAgentRuntime } from '@/hooks/use-agent-runtime'
import { useCommandHooksConfig } from '@/hooks/use-command-hooks-config'
import { useHookAuditSummary } from '@/hooks/use-hook-audit-summary'
import type { AgentToolCall } from '@/hooks/use-agent-progress'
import { formatElapsed } from './progress-sections/foldable-section'
import { type BatchStatus } from './progress-sections/batch-header'
import { sortSubagentsForDisplay } from './progress-sections/subagent-display-sort'
import { extractFailedAgentSummaries } from './progress-sections/failed-agent-summary'
import { useLiveSince } from '@/components/chat/stream/stream-ui'
import { ResourceBudget } from './progress-sections/resource-budget'
import { flattenToTimelineEvents } from './progress-sections/timeline-tab'
import {
  KNOWN_FAILURE_KINDS,
  KNOWN_FAILURE_SOURCES,
} from './progress-sections/failure-kind-meta'
import {
  resolveJumpTargetIdByKind,
  resolveJumpTargetIdBySource,
} from './progress-sections/failure-jump'
import { AgentTaskHelpPanel } from './agent-task-help-panel'
import { NextStepsCard } from './progress-sections/next-steps-card'
import { AgentTaskPaneHeader, STEP_BUDGET_TOTAL } from './agent-task-pane-header'
import { AgentTaskPaneBody, EMPTY_TOOLS } from './agent-task-pane-body'
import { MinimizedSummaryBar } from './agent-task-pane-widgets'
export { ReviewStatsBar, deriveReviewStats } from './agent-task-pane-widgets'
export type { ReviewStatsSummary } from './agent-task-pane-widgets'

/**
 * AgentTaskProgressPane — AI 面板右上角的小 popover(2026-07-29 v18)
 *
 * v18 改动(用户规则:"这个展开态的容器怎么拖动不了了呢?之前不是支持的吗"
 * + "位置还是不对啊 应该偏下一些 现在都给顶部按钮都挡上了"):
 * - **删除 React Portal + paneAnchor state + MutationObserver + fallback selector**:
 *   v17 的 portal 方案有 3 大隐患全部命中 — ① querySelector 返回 3 个 ai-side-panel-container
 *   (AI 面板多次渲染 / StrictMode 双调用 / HMR 残留)导致 Pane 错挂到 (0, 0) 关闭态容器;
 *   ② Portal 实际行为在 Next.js streaming + Suspense 下不可靠,Pane.parentElement 在某时机是
 *   body 不是 ai-side-panel-container,right:8 错位;③ 双向 selector 强绑定 + 防御性 fallback
 *   反而把"应该不渲染"的边界情况勉强渲染了 — 看起来"在"实际位置永远错。v18 根除:
 *   Pane 改用 inline JSX,作为 aside inner div(react tree parent)的子元素渲染,
 *   DOM 父级 = CSS containing block = inner div,绝对定位天然正确,0 状态机可漂移。
 * - **恢复拖动功能**:v17 因为 v15 JS 坐标漂移 bug 把拖拽连根拔起,用户要求恢复。
 *   v18 用 **handle 元素 + 纯 DOM style.transform** 实现:
 *   ① 拖动在 header 空白区域启动(整条 header 都是 handle),onMouseDown 用 `closest('button')` 早退
 *      → 不会污染 tab 切换 / 展开全部 / 快捷键 / 置顶 / 最小化 按钮的 onClick 路径,
 *      解决 v13 "拖动状态机吞 click → minimize 按钮不好使"问题;
 *   ② 拖动过程中直接改 paneRef.current.style.transform,不走 setState → 不触发 React 重渲染
 *      → 不影响 MessageList / SubAgentTaskTree 等子组件性能;
 *   ③ 拖动结束后写 localStorage(`pane-drag-v18`),下次加载时从 dataset 恢复偏移,
 *      解决 v15 "用视口绝对坐标 → resize 后位置错"的根因(transform 是相对偏移,无视口依赖)。
 * - **位置调整**:positionStyle 仍是 `top: 8, right: 8`,但 Pane 现在是 aside inner div
 *   (top = header bottom = 56px)的子元素,绝对定位后 Pane 顶部在 viewport 64px
 *   (header 56 + 8 间距),正好避开 header 工具栏(用户规则"应该偏下一些 现在都给顶部按钮
 *   都挡上了")。Pane 高度由 `max-h-[60vh]` + flex 列布局控制,不会超出 inner div 范围。
 *
 * v17 历史(已废弃,保留注释便于追溯):用 React Portal 挂到 ai-side-panel-container +
 * 删除拖拽。根因 — portal target 多实例 + parentElement 在某些时机是 body 不是 container +
 * 双向 selector 强绑定易被破坏 → Pane 错位到 (0, 0) 关闭态容器或"啥都没了"。
 *
 * v15 历史(已废弃):用 React Portal + JS 视口坐标 + 500ms 轮询。根因 — JS 坐标在 React 时序下
 * 永远不稳定,反复出现位置漂移。
 *
 * v13 历史(已废弃):用 onMouseDown 拖拽状态机 + setState 触发 transform。
 * 根因 — setState 拖拽时整个 Pane 重渲染 + 500ms 内多次 setState 容易让 click 路径被吞。
 * v18 改用纯 DOM style.transform,不触发 React 重渲染,根除。
 */

/** 时间窗匹配缓冲(避免边界跨越) */
const TOOL_TIME_WINDOW_TRAILING_MS = 5000
const TOOL_TIME_WINDOW_LEADING_MS = 1000


/**
 * v18:删除 v17 强绑定的 PANE_ANCHOR_SELECTOR / FALLBACK_SELECTOR — Pane 现在是 aside
 * inner div 的 React tree 子元素,DOM 父级 + CSS containing block 都由 React 渲染机制
 * 保证,不再需要 querySelector 双向绑定 selector。彻底根除"双向绑定漏改 → Pane 不渲染"
 * + "selector 找到错位置(关闭态容器 / 多次渲染残留)"的 bug 链。
 */

/**
 * v20 根除(2026-08-02,用户规则:"div 这里怎么在没有内容时显示空行呢?
 * 空行给用户看吗?合理吗 应该随着 ai 计划规划的任务概要出来然后在里面
 * 显示出来顺序跟当前任务进度啊"):
 * - **删除** v13 的 `PLAN_SKELETON_ROWS = 4` skeleton 假行(50/62/74/86%
 *   宽度的假数据条) — 这是"空内容时给用户看假数据"的反用户行为,
 *   用户明确拒绝"假空行"。
 * - 替代方案:planSteps.length === 0 时:
 *   1) 有 threadId + isStreaming → 显示 1 行真实"等待 AI 规划..."(spinner + 文字),
 *      表达"AI 正在思考,plan 还没下发"的真实状态;
 *   2) 其他情况 → 不渲染任何内容,让 Pane 内部 sections-container
 *      (thinking / currentTask / toolCalls / overview)直接显示实时数据。
 * - 任务列表最终按 AI 下发的 planSteps 数组顺序渲染,
 *   currentTask 摘要条在 sections-container 顶部显示当前进度,顺序自动跟随。
 */

/** 完成态庆祝横幅显示时长 */
const CELEBRATION_DURATION_MS = 3000


// ─── 拖拽底边 clamp(2026-09-22 立) ───────────────────────────────────────────
/**
 * pane 可被拖到任意位置(纯 transform,原本只有"顶部不挡 header"一条 clamp),
 * 实测能把不透明的 pane(z-sticky=990)整块压在对话列右下角的浮动 affordance 列上
 * (32x72 的 `bottom-4 right-4` 跳顶/跳最新钮),使其点不到。
 * 这里给拖拽补第二条 clamp:pane 底边不得越过该 affordance 列的上沿
 * (列高 72 + bottom-4 的 16px = 消息区底部往上 88px 的底部净空带)。
 * 只在水平方向真的与该列重叠时才生效,且**不动 z-index**(层级有 guardian 27/28 双契约)。
 */
const AFFORDANCE_RAIL_TESTID = 'scroll-jump-buttons'

/** @returns 实际生效的 translateY(被带沿顶住时为回退后的值)
 *  导出仅供单测(agent-task-progress-pane.test.tsx)直接验证 clamp 算式。 */
export function clampPaneAboveAffordanceRail(paneEl: HTMLElement, x: number, y: number): number {
  const rail = document.querySelector(`[data-testid="${AFFORDANCE_RAIL_TESTID}"]`)
  paneEl.style.transform = `translate(${x}px, ${y}px)`
  if (!(rail instanceof HTMLElement)) return y
  const railRect = rail.getBoundingClientRect()
  const rect = paneEl.getBoundingClientRect()
  const overlapsHorizontally = rect.right > railRect.left && rect.left < railRect.right
  const overflow = rect.bottom - railRect.top
  if (!overlapsHorizontally || overflow <= 0) return y
  const clampedY = y - overflow
  paneEl.style.transform = `translate(${x}px, ${clampedY}px)`
  return clampedY
}

// ─── G-815977 SV3 对账锚 ──────────────────────────────────────────────

// ─── 主组件(v13:Phase 20 全量集成) ─────────────────────────────────

/** 性能(2026-12-17 对标 Chrome):关闭态只做轻量会话号同步/联动清理,不挂载重型内层。
 * 内层有约 900 行 hooks 与 memo 且订阅整份消息;原实现把 if (!open) return null 放在底部,
 * 关闭时仍会随每个流式 token 完整执行一遍。 */
export function AgentTaskProgressPane() {
  const open = useAgentProgressPaneStore((s) => s.open)
  const threadId = useAgentProgressPaneStore((s) => s.threadId)
  const setThreadId = useAgentProgressPaneStore((s) => s.setThreadId)
  const conversationId = useChatStore((s) => s.conversationId)
  const jumpStore = useProgressJumpStoreForPane()

  React.useEffect(() => {
    hydrateAgentProgressPaneFromStorage()
  }, [])
  React.useEffect(() => {
    if (conversationId !== threadId) setThreadId(conversationId)
  }, [conversationId, threadId, setThreadId])
  React.useEffect(() => {
    if (!open) jumpStore.getState().clearAllLinks()
  }, [open, threadId, jumpStore])

  if (!open) return null
  return <AgentTaskProgressPaneInner />
}

function AgentTaskProgressPaneInner() {
  const t = useTranslations('ai.pane')
  const open = useAgentProgressPaneStore((s) => s.open)
  const threadId = useAgentProgressPaneStore((s) => s.threadId)
  const setThreadId = useAgentProgressPaneStore((s) => s.setThreadId)
  const pinned = useAgentProgressPaneStore((s) => s.pinned)
  const togglePin = useAgentProgressPaneStore((s) => s.togglePin)
  const closePane = useAgentProgressPaneStore((s) => s.closePane)
  const setProgress = useAgentProgressPaneStore((s) => s.setProgress)

  // v9: 展开全部/折叠全部控制
  const [expandAll, setExpandAll] = React.useState<boolean | null>(null)

  // Phase 19: BatchHeader 折叠状态(默认折叠,避免初次打开时 pane 太长)
  const [batchCollapsed, setBatchCollapsed] = React.useState<boolean>(true)

  // v13: 快捷键帮助面板开关(pane 打开时按 ? 弹出,Esc 或点关闭按钮收起)
  const [showHelp, setShowHelp] = React.useState<boolean>(false)

  // Phase 23(2026-07-29):最小化模式 — pane 不完全隐藏,显示 1-2 行摘要条
  const [isMinimized, setIsMinimized] = React.useState<boolean>(false)

  // v15: 实时计时器 tick(state-only,每 1000ms 递增,触发 Pane 内部重渲染)
  // 仅在 isStreaming / sessionStart 存在时启用,避免空闲 tick 浪费
  const [elapsedTick, setElapsedTick] = React.useState<number>(0)

  // v15: mounted 标志(SSR 安全 — createPortal 需要 document.body,SSR 时不存在)
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => {
    setMounted(true)
  }, [])

  // Phase 24(2026-07-29):客户端 mount 后同步 localStorage 中的 open/pinned 状态,
  // 避免 SSR 用默认值 false/true,CSR 却是 true 触发 hydration 错误
  // (与 agent-progress-trigger.tsx 的 hydrate 互为冗余 — hydrationApplied flag 保证幂等)
  React.useEffect(() => {
    hydrateAgentProgressPaneFromStorage()
  }, [])

  // 从 useChatStore 同步 conversationId + 读取 messages(用于 planStep↔message 关联)
  // 性能(2026-12-17 对标 Chrome):面板打开时也不逐 token 重渲染 900+ 行内层;
  // 流式期间按 250ms 采样 messages(非流式立即同步),关联映射与上下文分母仍实时可感。
  const conversationId = useChatStore((s) => s.conversationId)
  const chatMessagesRaw = useChatStore((s) => s.messages)
  const chatIsStreaming = useChatStore((s) => s.isStreaming)
  const chatMessages = useStreamingThrottledMessages(chatMessagesRaw, chatIsStreaming)
  React.useEffect(() => {
    if (conversationId !== threadId) {
      setThreadId(conversationId)
    }
  }, [conversationId, threadId, setThreadId])

  // v18:删除 v17 的 paneAnchor state + MutationObserver + fallback selector。
  // Pane 现在是 aside inner div 的 inline JSX 子元素(在 ai-side-panel.tsx 的
  // `<div className="relative min-h-0 flex-1">` 内),DOM 父级 + CSS containing block
  // 都是 inner div,绝对定位天然锚定到 AI 面板右上角。
  // - 不再需要 querySelector 找锚点 → 根除"3 个 ai-side-panel-container 选错" + "双向
  //   data-testid 漏改" + "Portal target 在某些时机是 body 不是 container"的所有 v17 隐患。
  // - 不再需要 MutationObserver 监听 body 子节点变化 → 减少 1 个全局监听器。
  // - 不再需要 `if (!paneAnchor) return null` → 加载即渲染,0 状态机可漂移。

  const progress = useAgentProgress(open ? threadId : null)
  const { planSteps, isStreaming, subagents, tools, changes, terminals, overview } =
    progress

  // P0-5(2026-09-13):workbench 运行时链路(/agents/tasks/stream 命名事件)。
  // - runtimeThinking:loop_v2 reasoning 整段(多次事件拼接),chat 流无内容时兜底展示
  // - runtimePlanSteps:工具步骤 started/completed 时间线(step_index 幂等)
  // P1(2026-09-19):workbench 运行时新状态(session_end/permission-mode/
  // terminal-delta/agent-status/message_send)。注意 hook 可能尚未下发这些字段
  // (另一位开发者并行开发中),运行时为 undefined,渲染侧一律真值守卫。
  const runtime = useAgentRuntime(open && threadId ? threadId : null)
  const { agentStatus: runtimeAgentStatus } = runtime

  // 2026-11-20 第 26 项:hook-run 只展示"最近一帧"(每帧已是同一工具调用的全部钩子),
  // 钩子状态三态各自配色;文案进 i18n 目录,不在组件里手写中文。
  const lastHookRun = runtime.hookRuns[runtime.hookRuns.length - 1]
  // 2026-11-21 第 41 项:内存态累计为 0(刷新页面/重进会话)时回落到台账摘要。
  // 会话号只有收到过 hook.run 帧才知道 ⇒ 没有帧时按"本机台账全量"查,文案里写明。
  const hookAuditStats = useHookAuditSummary(
    lastHookRun?.sessionId ?? null,
    Boolean(open && threadId) && runtime.hookStats.total === 0,
  )
  // 2026-11-20 第 31 项:钩子配置面只读自述 —— 只在"配了但不生效"时给一行提示,
  // trusted/未配置都不打扰(前者已正常工作,后者是合法默认档)。
  const hookConfig = useCommandHooksConfig(Boolean(open && threadId))
  const hookConfigNotice =
    hookConfig?.status === 'untrusted'
      ? t('runtimeHookConfigUntrusted', { count: hookConfig.specs.length })
      : hookConfig?.status === 'invalid'
        ? t('runtimeHookConfigInvalid')
        : null
  // 2026-11-21 第 32 项:未受信任时补一句"上一次是谁登记的" —— 只有审计元数据在,
  // "谁改的/为什么失效"才有落点;旧信任文件没有这两个键时整句不出现。
  const hookConfigStaleBy =
    hookConfig?.status === 'untrusted' && hookConfig.trustedBy
      ? t('runtimeHookConfigStaleBy', { by: hookConfig.trustedBy })
      : null

  // 工作台答复:与聊天侧同一条结构化 REST(不发起新一轮、不新增用户消息)。
  // 失败向上抛给卡片(卡片自带失败提示与重试),不在这里吞掉。
  const submitWorkbenchQuestion = React.useCallback(
    async (
      sessionId: string,
      response: QuestionAnswerPayload,
    ): Promise<QuestionResponseStatus | void> => {
      const outcome = await postQuestionResponse(sessionId, response)
      if (outcome.kind === 'failed') throw new Error(outcome.message)
      return outcome.kind === 'blocking' ? outcome.status : undefined
    },
    [],
  )

  // v15: 实时计时器 — 仅在 streaming 或 sessionStart 存在时每秒 tick,空闲时停止
  // elapsed 派生:基于 sessionStart + 累计 tick 秒数,避免依赖当前 Date.now()(避免重渲染后时间跳变)
  // 2026-12-12 根治静置高 CPU:只在流式进行中计时。会话结束后 sessionStart 仍非 null,旧条件会让已完成会话每秒重渲染整个进度面板。
  const shouldTick = isStreaming && overview.sessionStart !== null
  React.useEffect(() => {
    if (!shouldTick) return
    const id = window.setInterval(() => {
      setElapsedTick((n) => n + 1)
    }, 1000)
    return () => window.clearInterval(id)
  }, [shouldTick])
  const elapsedLabel = React.useMemo<string>(() => {
    if (overview.sessionStart === null) return ''
    const startMs = Date.parse(overview.sessionStart)
    if (Number.isNaN(startMs)) return ''
    // elapsedTick 触发 setInterval 强制重算(本身不参与计算),此处读取以满足 eslint 检查
    const _tick = elapsedTick
    void _tick
    const totalSec = Math.floor((Date.now() - startMs) / 1000)
    return formatElapsed(totalSec)
  }, [overview.sessionStart, elapsedTick])

  // v15: 失败计数(派生)— failed subagent + failed tool
  const failureCount = React.useMemo<number>(() => {
    const failedSubagents = subagents.filter(
      (s) => s.status === 'failed' || s.status === 'dead',
    ).length
    const failedTools = tools.filter((t) => t.status === 'error').length
    const failedTerminals = terminals.filter((t) => t.status === 'failed').length
    return failedSubagents + failedTools + failedTerminals
  }, [subagents, tools, terminals])

  // v9: token 统计(汇总 planSteps + subagents 的 tokenUsage)
  const totalTokens = React.useMemo(() => {
    const planTokens = planSteps.reduce((sum, s) => sum + (s.tokenUsage ?? 0), 0)
    const subagentTokens = subagents.reduce((sum, s) => sum + (s.tokenUsage ?? 0), 0)
    return planTokens + subagentTokens
  }, [planSteps, subagents])

  const tokenRate = React.useMemo(() => {
    if (!overview.sessionStart || totalTokens === 0) return 0
    const startMs = Date.parse(overview.sessionStart)
    if (Number.isNaN(startMs)) return 0
    const elapsedSec = (Date.now() - startMs) / 1000
    if (elapsedSec < 1) return 0
    return Math.round(totalTokens / elapsedSec)
  }, [overview.sessionStart, totalTokens])

  const etaMs = React.useMemo<number | null>(() => {
    if (planSteps.length === 0) return null
    const completed = planSteps.filter(
      (s) => s.status === 'completed' && s.durationMs !== undefined,
    )
    if (completed.length === 0) return null
    const avgMs = completed.reduce((sum, s) => sum + (s.durationMs ?? 0), 0) / completed.length
    const remaining = planSteps.filter((s) => s.status === 'pending').length
    return remaining > 0 ? Math.round(avgMs * remaining) : null
  }, [planSteps])

  /**
   * 上下文占用百分比的分母**必须取模型真实容量出口** `getModelContextCapacity`,不能写死 128000:
   * 此前这里是"除以一个写死的容量字面量"(正是 `apps/web/tests/agent-pane-context-denominator.test.ts`
   * 禁止的形态),而全站只有 `gpt-4o` 等少数模型真的是 128K ——
   * 换成 32K 的模型就把 100% 显示成 39%,换成 200K 的显示成 64%,而且数字看着"很合理",
   * 用户没有任何线索去怀疑它。同一件事在发送侧早就走这个出口了(`resume-stream.ts` 的
   * `contextLimit: getModelContextCapacity(store.currentModel)`),两处算同一个分母必漂,
   * 所以这里改成引用同一份出口。
   *
   * G-1101879(2026-10-08):分母的**模型来源**改为"用量帧回带的 model"优先 —— 后端
   * `model=='auto'` 会按可用性自动路由到别的厂商,拿会话当前选中模型当分母与实际窗口不一致
   * (选 auto/32K 却路由到 200K 时占用率整体偏小)。用量帧缺席时回落会话当前模型,
   * 选择逻辑收在 `resolveContextDenominatorModel` 一份实现里。
   */
  const currentModel = useChatStore((s) => s.currentModel)
  // 复用上方同一份流式节流消息(旧实现这里又订阅了一次 s.messages,同帧双倍重渲染)
  const messages = chatMessages
  const usageByMessageId = useChatStore((s) => s.usageByMessageId)
  const usageFrameModel = React.useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const msg = messages[i]
      if (!msg || msg.role !== 'assistant') continue
      const model = usageByMessageId[msg.id]?.model
      if (model) return model
    }
    return ''
  }, [messages, usageByMessageId])
  const capacity = getModelContextCapacity(
    resolveContextDenominatorModel({ usageModel: usageFrameModel, sessionModel: currentModel }),
  )
  const contextUsage =
    totalTokens > 0 && capacity > 0 ? Math.min(100, (totalTokens / capacity) * 100) : 0

  // v10: completedCount + progressPct 用 useMemo 缓存
  const { completedCount, progressPct } = React.useMemo(() => {
    if (planSteps.length === 0) return { completedCount: 0, progressPct: 0 }
    const completed = planSteps.filter((s) => s.status === 'completed').length
    return {
      completedCount: completed,
      progressPct: (completed / planSteps.length) * 100,
    }
  }, [planSteps])

  // v13: 完成态庆祝横幅(全部 plan steps completed 时短暂显示)
  const [showCelebration, setShowCelebration] = React.useState<boolean>(false)
  const celebrationShownRef = React.useRef<boolean>(false)
  React.useEffect(() => {
    const allComplete = planSteps.length > 0 && progressPct >= 100
    if (allComplete && !celebrationShownRef.current) {
      celebrationShownRef.current = true
      setShowCelebration(true)
      const id = window.setTimeout(() => setShowCelebration(false), CELEBRATION_DURATION_MS)
      return () => window.clearTimeout(id)
    }
    // 当有新的 pending step 出现(任务重置/新 plan)时,重置庆祝标志以便再次触发
    if (!allComplete && planSteps.length === 0) {
      celebrationShownRef.current = false
    }
    return undefined
  }, [planSteps, progressPct])

  // v17 终极根治:删除 Phase 23 "idle 状态自动展开最小化面板" useEffect
  // 根因:这个 effect 在 `isMinimized && progressPct === 0 && tools.length === 0`
  //      时立刻 `setIsMinimized(false)`,把用户的 minimize 操作秒级撤销。
  //      表现为"按了 minimize 按钮,Pane 没变化"——按钮没坏,是 effect 在背后 reset。
  //      正确语义:minimize 完全由用户控制,点 minimize = 真要最小化,直到主动点展开为止。
  //      不允许任何"自动展开"逻辑干扰用户操作(自动展开的副作用是"按钮好像坏了")。
  // Phase 23(2026-07-29 立):idle 状态自动展开最小化面板
  // 当 AI 不在执行时(progressPct=0 且无工具调用),自动退出最小化模式
  // useEffect 依赖用原始 primitive(`progressPct` number / `tools.length` number),
  // 避免数组/对象引用每 render 新建导致的 effect 无限重跑(§useEffect 依赖项含对象引用陷阱)
  // React.useEffect(() => {  // <-- 2026-07-29 注释保留,v17 已删除
  //   if (isMinimized && progressPct === 0 && tools.length === 0) {
  //     setIsMinimized(false)
  //   }
  // }, [isMinimized, progressPct, tools.length])

  // Phase 16: 进度环状态推导
  const ringState: 'idle' | 'in_progress' | 'completed' = React.useMemo(() => {
    if (planSteps.length === 0) return 'idle'
    if (progressPct >= 100) return 'completed'
    if (isStreaming) return 'in_progress'
    return 'idle'
  }, [planSteps.length, progressPct, isStreaming])

  // 同步 planSteps 进度到 store(供 trigger 显示 "01/06" 格式)
  React.useEffect(() => {
    const total = planSteps.length
    const currentIdx = planSteps.findIndex((s) => s.status === 'in_progress')
    const current = currentIdx >= 0 ? currentIdx + 1 : 0
    setProgress(current, total)
  }, [planSteps, setProgress])

  // Phase 19: planStep ↔ message 映射(时间窗 + 索引兜底)
  const planStepLinkMap = React.useMemo(() => {
    const m = new Map<string, { messageId: string; preview: string }>()
    const assistantMsgs = chatMessages.filter((msg) => msg.role === 'assistant')
    planSteps.forEach((step, idx) => {
      let match: { messageId: string; preview: string } | null = null
      // 1) 时间窗匹配:startedAt ~ endedAt
      if (step.startedAt && step.endedAt) {
        const startMs = Date.parse(step.startedAt)
        const endMs = Date.parse(step.endedAt)
        if (!Number.isNaN(startMs) && !Number.isNaN(endMs)) {
          const found = assistantMsgs.find(
            (msg) => msg.createdAt >= startMs && msg.createdAt <= endMs,
          )
          if (found) match = { messageId: found.id, preview: found.content.slice(0, 80) }
        }
      }
      // 2) 索引兜底
      if (!match) {
        const fallback = assistantMsgs[idx]
        if (fallback) match = { messageId: fallback.id, preview: fallback.content.slice(0, 80) }
      }
      if (match) m.set(step.id, match)
    })
    return m
  }, [planSteps, chatMessages])

  // Phase 19: 把映射写入 ProgressJumpStore(供跨组件反向联动)
  const jumpStore = useProgressJumpStoreForPane()
  const linkPlanStepToMessage = jumpStore((s) => s.linkPlanStepToMessage)
  React.useEffect(() => {
    planStepLinkMap.forEach((link, stepId) => {
      linkPlanStepToMessage(stepId, link.messageId)
    })
  }, [planStepLinkMap, linkPlanStepToMessage])

  // Phase 19: 切换会话时清空联动状态(避免脏数据)
  React.useEffect(() => {
    if (!open) {
      jumpStore.getState().clearAllLinks()
    }
  }, [open, threadId, jumpStore])

  // Phase 19: 每个 plan step 关联的工具调用
  // 2026-09-19 v2:优先 toolCallIds 精确匹配(plan_updated 事件携带,权威关联);
  // 缺失时回退时间窗启发式(TOOL_TIME_WINDOW_* 缓冲兜底)
  const toolsByStep = React.useMemo(() => {
    const map = new Map<string, readonly AgentToolCall[]>()
    // 工具 ID 索引(精确匹配用,避免每个步骤全量扫描)
    const toolsById = new Map<string, AgentToolCall>()
    tools.forEach((t) => toolsById.set(t.id, t))
    planSteps.forEach((step) => {
      // 1) 精确匹配:后端下发的 toolCallIds
      if (step.toolCallIds && step.toolCallIds.length > 0) {
        const exact = step.toolCallIds
          .map((id) => toolsById.get(id))
          .filter((t): t is AgentToolCall => t !== undefined)
        map.set(step.id, exact)
        return
      }
      // 2) 时间窗兜底:startedAt/endedAt ± 缓冲
      const startMs = step.startedAt ? Date.parse(step.startedAt) : Number.NaN
      const endMs = step.endedAt ? Date.parse(step.endedAt) : Date.now()
      if (Number.isNaN(startMs)) {
        map.set(step.id, EMPTY_TOOLS)
        return
      }
      const related = tools.filter((t) => {
        const tStart = Date.parse(t.startedAt)
        return (
          !Number.isNaN(tStart) &&
          tStart >= startMs - TOOL_TIME_WINDOW_LEADING_MS &&
          tStart <= endMs + TOOL_TIME_WINDOW_TRAILING_MS
        )
      })
      map.set(step.id, related)
    })
    return map
  }, [planSteps, tools])

  // Phase 19: BatchHeader 状态推导(running / completed / failed / partial)
  const subagentBatchStats = React.useMemo<{
    agentCount: number
    completedCount: number
    failedCount: number
    /** 深化O(2026-11-17):运行中子代理数 —— running 状态时批次头显示"·N 个运行中" */
    runningCount: number
    status: BatchStatus
    /** 深化G(2026-11-17):瓶颈子代理 —— 运行中耗时最久者(handle+已跑时长 ms)。无运行中则为 null。深化M:带 spawnedAt 供实时跳动 */
    bottleneck: { handle: string; elapsedMs: number; spawnedAt: string } | null
    /** 深化I(2026-11-17):跨子代理聚合对比 —— 总 token + 平均耗时(仅有终态 durationMs 者),缺省 0/null */
    totalTokens: number
    avgDurationMs: number | null
    /**
     * 深化J(2026-11-17):失败模式分布 —— { failureKind: 计数 }。
     * 只统计已知桶（在 FAILURE_KIND_META 里），unknown 不计入。空对象 = 无已知桶失败。
     */
    failureKindDist: Record<string, number>
    /**
     * 深化K(2026-11-17):失败来源分布 —— { failureSource: 计数 }。
     * failureSource 与 failureKind 正交:本维度回答"失败发生在哪一环"(上游/本地/网络/工具),
     * 只统计非空四桶(provider/runtime/network/tool,在 KNOWN_FAILURE_SOURCES 里),空串/unknown 不计入。
     * 空对象 = 无已知来源失败(全部空串或无失败)。
     */
    failureSourceDist: Record<string, number>
  }>(() => {
    const completedCount = subagents.filter((s) => s.status === 'done').length
    const failedCount = subagents.filter((s) => s.status === 'failed' || s.status === 'dead').length
    const running = subagents.filter((s) => s.status === 'running' || s.status === 'spawned').length
    let status: BatchStatus = 'completed'
    if (running > 0) status = 'running'
    else if (failedCount > 0 && completedCount > 0) status = 'partial'
    else if (failedCount > 0) status = 'failed'
    // 深化G:从 spawn 时间推算运行中子代理已耗时,取最久者为瓶颈(spawnedAt 缺席者跳过,不猜)
    // 深化M:同时带上 spawnedAt —— 供瓶颈块 useLiveSince 实时跳动(单行秒表跳动但批次瓶颈静态会让两处数字矛盾)
    let bottleneck: { handle: string; elapsedMs: number; spawnedAt: string } | null = null
    const now = Date.now()
    for (const s of subagents) {
      if (s.status !== 'running' && s.status !== 'spawned') continue
      const startMs = Date.parse(s.spawnedAt)
      if (Number.isNaN(startMs)) continue
      const elapsedMs = Math.max(0, now - startMs)
      if (!bottleneck || elapsedMs > bottleneck.elapsedMs) {
        bottleneck = { handle: s.handle, elapsedMs, spawnedAt: s.spawnedAt }
      }
    }
    // 深化I:跨子代理聚合 —— 总 token(全部累计)+ 平均耗时(仅取有后端权威 durationMs 的已完成者)
    const totalTokens = subagents.reduce((sum, s) => sum + (s.tokenUsage ?? 0), 0)
    const durations = subagents
      .map((s) => s.durationMs)
      .filter((d): d is number => typeof d === 'number')
    const avgDurationMs =
      durations.length > 0
        ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
        : null
    // 深化J:失败模式分布 —— 遍历 subagents,failureKind 命中已知桶时计数,unknown 跳过
    const failureKindDist: Record<string, number> = {}
    for (const s of subagents) {
      if (!s.failureKind || !KNOWN_FAILURE_KINDS.has(s.failureKind)) continue
      failureKindDist[s.failureKind] = (failureKindDist[s.failureKind] ?? 0) + 1
    }
    // 深化K:失败来源分布 —— 与 failureKind 正交,遍历 subagents,failureSource 命中非空四桶时计数,空串/unknown 跳过
    const failureSourceDist: Record<string, number> = {}
    for (const s of subagents) {
      if (!s.failureSource || !KNOWN_FAILURE_SOURCES.has(s.failureSource)) continue
      failureSourceDist[s.failureSource] = (failureSourceDist[s.failureSource] ?? 0) + 1
    }
    return {
      agentCount: subagents.length,
      completedCount,
      failedCount,
      runningCount: running,
      status,
      bottleneck,
      totalTokens,
      avgDurationMs,
      failureKindDist,
      failureSourceDist,
    }
  }, [subagents])

  // 深化N(2026-11-17):子代理展示排序 —— 待审批 > 运行中 > 失败 > 完成;同级保持原顺序。
  // 多子代理并行时不让用户翻找"正在跑的"和"出错的";纯逻辑抽在 subagent-display-sort.ts(单一真相源)。
  const sortedSubagents = React.useMemo(() => sortSubagentsForDisplay(subagents), [subagents])

  // 深化Q(2026-11-17):批次失败子代理折叠态归因概览 —— 用户不展开批次即知"谁挂了+为什么"。
  // 只在有失败子代理时非空;纯逻辑抽在 failed-agent-summary.ts(单一真相源)。
  const failedSummaries = React.useMemo(() => extractFailedAgentSummaries(subagents), [subagents])

  // Phase 19: 时间线事件写入 TimelineStore(供 TimelineTab 渲染)
  const setEvents = useTimelineStore((s) => s.setEvents)
  React.useEffect(() => {
    const fallbackTs = new Date().toISOString()
    const events = flattenToTimelineEvents({
      plans: planSteps.map((p) => ({
        id: p.id,
        step: p.step,
        status: p.status,
        timestamp: p.startedAt ?? p.endedAt ?? fallbackTs,
        explanation: p.explanation,
      })),
      subagents: subagents.map((s) => ({
        id: s.id,
        nickname: s.nickname,
        handle: s.handle,
        status: s.status,
        spawnedAt: s.spawnedAt,
        currentTask: s.currentTask,
      })),
      tools: tools.map((t) => ({
        id: t.id,
        toolName: t.toolName,
        status: t.status,
        startedAt: t.startedAt,
        durationMs: t.durationMs,
      })),
    })
    setEvents(events)
  }, [planSteps, subagents, tools, setEvents])

  // Phase 19: 监听 pendingJumpToMessage → 最佳努力滚动到消息
  // (jumpStore 已在上方按窗格解析:本组件与 MessageList 不在同一窗格时不再互抢这次跳转)
  const pendingJump = jumpStore((s) => s.pendingJumpToMessage)
  React.useEffect(() => {
    if (!pendingJump) return
    const { messageId } = pendingJump
    const el = document.querySelector(`[data-message-id="${messageId}"]`) as HTMLElement | null
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [pendingJump])

  // Phase 19: 高亮推导(从 store 派生 isHighlighted)
  const hoveredPlanStepId = jumpStore((s) => s.hoveredPlanStepId)
  const hoveredMessageId = jumpStore((s) => s.hoveredMessageId)
  const isStepHighlighted = React.useCallback(
    (stepId: string, linkedMessageId: string | null): boolean => {
      if (hoveredPlanStepId === stepId) return true
      if (linkedMessageId && hoveredMessageId === linkedMessageId) return true
      return false
    },
    [hoveredPlanStepId, hoveredMessageId],
  )

  // 层栈注册:面板 open → 入栈;帮助 showHelp → 入栈(成为栈顶,内层)。
  // close/unmount → 出栈。pushOverlay 幂等,StrictMode 双跑 effect 不会产生重复项。
  React.useEffect(() => {
    if (!open) return
    pushOverlay(AGENT_TASK_PANE_ID)
    return () => popOverlay(AGENT_TASK_PANE_ID)
  }, [open])

  React.useEffect(() => {
    if (!open || !showHelp) return
    pushOverlay(AGENT_TASK_HELP_ID)
    return () => popOverlay(AGENT_TASK_HELP_ID)
  }, [open, showHelp])

  // Esc 关闭(unpin 状态下生效) + 帮助面板关闭
  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el) {
        const tag = el.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable) {
          return
        }
      }
      // 帮助面板打开时,Esc 优先关帮助(帮助是栈顶内层)
      if (e.key === 'Escape' && showHelp) {
        // 只让栈顶那一层消费 Esc:帮助是栈顶时才关帮助
        if (!isTopOverlay(AGENT_TASK_HELP_ID)) return
        e.preventDefault()
        setShowHelp(false)
        return
      }
      if (e.key === 'Escape' && !pinned) {
        // 只让栈顶那一层消费 Esc:面板是栈顶时才关面板(帮助关闭后面板成为栈顶)
        if (!isTopOverlay(AGENT_TASK_PANE_ID)) return
        e.preventDefault()
        closePane()
      }
      // 2026-09-22 键位归属:`?` 唯一归全局快捷键面板(use-permission-mode-cycle),本面板帮助走 header 钮
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, pinned, closePane, showHelp])

  // v11: 折叠子区键盘导航
  const onSectionsKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement
    if (!target.matches('[data-section-header]')) return
    const container = e.currentTarget
    const headers = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[data-section-header]'),
    )
    if (headers.length === 0) return
    const currentIdx = headers.indexOf(target as HTMLButtonElement)
    if (currentIdx === -1) return
    let nextIdx = currentIdx
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        nextIdx = (currentIdx + 1) % headers.length
        break
      case 'ArrowUp':
        e.preventDefault()
        nextIdx = (currentIdx - 1 + headers.length) % headers.length
        break
      case 'Home':
        e.preventDefault()
        nextIdx = 0
        break
      case 'End':
        e.preventDefault()
        nextIdx = headers.length - 1
        break
      default:
        return
    }
    headers[nextIdx]?.focus()
  }

  // click-outside 关闭
  // v17 终极根治:删除 isDragging 拦截(无拖拽状态机,click 路径纯粹)
  const paneRef = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (!open || pinned) return
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node
      if (paneRef.current && !paneRef.current.contains(target)) {
        // 2026-11-04 第四轮:两个开合锚点都必须放行 —— 抽屉里的设置行(trigger)与
        // 底栏常驻状态芯片(status)。若只放行 trigger,点芯片时 mousedown 先 closePane、
        // 随后 click 再 togglePane,净效果是"点了没反应"(面板关了又立刻开)。
        // 两枚可能同时存在(流式 + 抽屉打开),故逐个 contains 而不是 querySelector 取首个。
        const triggers = document.querySelectorAll(
          '[data-testid="agent-progress-trigger"], [data-testid="agent-progress-status"]',
        )
        for (const el of Array.from(triggers)) {
          if (el.contains(target)) return
        }
        closePane()
      }
    }
    const id = window.setTimeout(() => {
      document.addEventListener('mousedown', onClick)
    }, 0)
    return () => {
      window.clearTimeout(id)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open, pinned, closePane])

  // Phase 17: 自动滚动逻辑
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const [autoScroll, setAutoScroll] = React.useState(true)
  const [showJumpToLatest, setShowJumpToLatest] = React.useState(false)

  const onScroll = React.useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    const atBottom = distanceFromBottom < 20
    setAutoScroll(atBottom)
    setShowJumpToLatest(!atBottom && el.scrollHeight > el.clientHeight + 50)
  }, [])

  React.useEffect(() => {
    const el = scrollRef.current
    if (!el || !autoScroll) return
    const id = requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight
    })
    return () => cancelAnimationFrame(id)
  }, [
    planSteps,
    tools.length,
    subagents.length,
    changes.length,
    terminals.length,
    progress.overview.content,
    autoScroll,
  ])

  const jumpToLatest = React.useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    setAutoScroll(true)
  }, [])

  // v15: 滚动到首个失败项(subagent/tool/terminal)
  const scrollToFirstFailure = React.useCallback(() => {
    const failedSubagent = paneRef.current?.querySelector(
      '[data-testid^="subagent-item-"][data-status="failed"], [data-testid^="subagent-item-"][data-status="dead"]',
    )
    const failedTool = paneRef.current?.querySelector('[data-status="error"]')
    const first = failedSubagent ?? failedTool
    if (first instanceof HTMLElement) {
      first.scrollIntoView({ behavior: 'smooth', block: 'center' })
      // 视觉提示:短暂高亮 600ms
      first.classList.add('animate-flash-highlight')
      window.setTimeout(() => first.classList.remove('animate-flash-highlight'), 700)
    }
  }, [])

  // BatchHeader 折叠切换回调
  const onBatchCollapsedChange = React.useCallback((next: boolean) => setBatchCollapsed(next), [])

  // 深化W(2026-11-17):点失败模式徽章 → 展开批次 + 滚动到首个该类失败子代理。
  // 深化Y(2026-11-17):失败来源徽章同构 —— 目标决策抽到 failure-jump.ts 纯函数(可测),组件只管滚动。
  // 折叠态先 setBatchCollapsed(false) 触发重渲染,再 requestAnimationFrame 等 DOM 挂载后定位。
  // 找不到匹配子代理时静默忽略(理论上不会发生:徽章计数 >0 意味着至少有一个该类失败)。
  const jumpToFailedSubagentBy = React.useCallback((targetId: string | null) => {
    if (!targetId) return
    setBatchCollapsed(false)
    requestAnimationFrame(() => {
      const el = paneRef.current?.querySelector(`[data-testid="subagent-task-tree-${targetId}"]`)
      if (el instanceof HTMLElement) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        el.classList.add('animate-flash-highlight')
        window.setTimeout(() => el.classList.remove('animate-flash-highlight'), 700)
      }
    })
  }, [])

  const jumpToFailedSubagentByKind = React.useCallback(
    (kind: string) => {
      jumpToFailedSubagentBy(resolveJumpTargetIdByKind(sortedSubagents, kind))
    },
    [jumpToFailedSubagentBy, sortedSubagents],
  )

  // 深化Y(2026-11-17):失败来源徽章定位 —— 按来源(上游/本地/网络/工具)定位首个失败子代理。
  // 与深化W 的"按失败模式"正交:用户既能"限流集中→定位"也能"都发生在上游→定位"。
  const jumpToFailedSubagentBySource = React.useCallback(
    (source: string) => {
      jumpToFailedSubagentBy(resolveJumpTargetIdBySource(sortedSubagents, source))
    },
    [jumpToFailedSubagentBy, sortedSubagents],
  )
  // 深化M(2026-11-17):批次瓶颈"已跑"实时跳动 —— 与单行秒表(useLiveElapsed)对齐,不再冻结。
  // hook 必须在顶层无条件调用;瓶颈未定(spawnedAt 缺席)时 useLiveSince 内部回落,不造残标。
  const bottleneckLiveMs = useLiveSince(
    subagentBatchStats.status === 'running',
    subagentBatchStats.bottleneck?.spawnedAt,
    subagentBatchStats.bottleneck?.elapsedMs ?? null,
  )

  // v18 拖动 handle(2026-07-29 立,用户规则"之前不是支持的吗"):
  // ⚠️ Hooks 必须在 return null 之前调用,否则报 "Rendered more hooks than during the previous render"。
  // - 纯 DOM style.transform,不走 React state → 不触发重渲染
  // - onMouseDown 用 closest('button') 早退 → 不污染 button click 路径
  //   (minimize / pin / expand-all / help / tab 按钮 100% 触发原 onClick)
  // - 拖动结束后写 localStorage(`pane-drag-v18`),下次 mount 时从 useEffect 恢复
  // - 用 transform 而非视口坐标 → resize 后偏移仍正确(相对 inner div,不是 viewport)
  const onHandleMouseDown = React.useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    // 仅 button / [role="button"] / input 区域早退,其余 header 空白区域启动拖动
    if ((e.target as HTMLElement).closest('button, [role="button"], input')) return
    e.preventDefault()
    e.stopPropagation()
    const startX = e.clientX
    const startY = e.clientY
    const paneEl = paneRef.current
    if (!paneEl) return
    // 读取已有 transform(可能从 localStorage 恢复过)
    const baseTransform = paneEl.style.transform || ''
    const match = baseTransform.match(/translate\(([-0-9.]+)px,\s*([-0-9.]+)px\)/)
    const baseX = match?.[1] ? parseFloat(match[1]) : 0
    const baseY = match?.[2] ? parseFloat(match[2]) : 0
    let lastDx = 0
    let lastDy = 0
    const onMove = (ev: MouseEvent) => {
      lastDx = ev.clientX - startX
      // clampPaneAboveAffordanceRail 返回"实际生效"的 Y(底边被 affordance 带顶住时会回退)
      lastDy = clampPaneAboveAffordanceRail(paneEl, baseX + lastDx, baseY + (ev.clientY - startY))
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      // 持久化到 localStorage(v19 key,与恢复逻辑保持一致)
      // 同时 clamp Y 不让 Pane 顶部 < 8px(viewport),防止下次刷新挡 header 按钮
      try {
        const safeY = Math.max(lastDy, -64)
        localStorage.setItem('pane-drag-v19', JSON.stringify({ x: baseX + lastDx, y: safeY }))
      } catch {
        // localStorage 写入失败(隐私模式 / 配额满)→ 静默忽略
      }
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }, [])

  // v18:从 localStorage 恢复拖动偏移(v15 视口坐标 vs v18 transform 偏移的差异 —
  // v18 是相对 inner div 的偏移,不是视口绝对坐标,resize 后无需重新校准)
  //
  // v19 加固(2026-07-29 立,用户规则"位置还是不对啊 应该偏下一些"):
  // - 边界检查:getBoundingClientRect 读 Pane 实际位置,如果顶部 < 安全阈值(64+8=72px
  //   即 header 底部 + 8px 间距),说明 localStorage 残留了 v18 拖动数据(用户拖到了
  //   屏幕顶部),自动删除并重置到默认位置。这是"位置挡按钮"的根因防护。
  // - key 迁移:v18 → v19,清掉旧 localStorage 数据,防止 v18 错位状态被新代码读取。
  React.useEffect(() => {
    const el = paneRef.current
    if (!el) return
    try {
      // v19 一次性清理 v18 残留
      localStorage.removeItem('pane-drag-v18')
      const saved = localStorage.getItem('pane-drag-v19')
      if (saved) {
        const { x, y } = JSON.parse(saved) as { x: number; y: number }
        // 边界 clamp:Y 不能让 Pane 顶部小于 0(viewport 顶部 0 安全阈值)
        // 视口 0 - inner div 顶部 72px = -72px,所以 Y 不能小于 -72
        // 留 8px buffer,clamp 到 -64px 之内(让 Pane 顶部最高位于 viewport 8px,正好避开 header)
        const safeY = Math.max(y, -64)
        // 底边同样要过一遍 affordance clamp(旧 localStorage 里可能存着压住钮的偏移)
        clampPaneAboveAffordanceRail(el, x, safeY)
      }
    } catch {
      // localStorage 读取失败或 JSON 解析失败 → 静默忽略
    }
  }, [open])

  // v18 终极方案:Pane 是 aside inner div(`<div className="relative min-h-0 flex-1">`)
  // 的 inline JSX 子元素,绝对定位天然锚定到 inner div 右上角。
  // - inner div 顶部 = aside 顶部 + 56(header) = viewport 64px
  // - Pane top:8 → viewport 72px,正好避开 header 56 工具栏(用户规则"应该偏下一些")
  // - Pane right:8 → inner div 右边 8px
  // - AI 面板 resize / open / close / window resize → Pane 0 JS 自动跟随(浏览器原生排版)
  // - 拖动用纯 DOM style.transform(不影响 React state,不影响 Pane 位置计算)
  const positionStyle: React.CSSProperties = {
    position: 'absolute',
    top: 8,
    right: 8,
  }

  // 登录弹窗打开时隐藏 pane(避免 z-popover 2001 浮在 z-modal 2000 遮罩之上)
  const isLoginOpen = useLoginDialogStore((s) => s.isOpen)

  // v18:删除 `if (!paneAnchor) return null`(没有 portal anchor 概念了)
  if (!open || !mounted) return null
  if (isLoginOpen) return null

  // Phase 23(2026-07-29):最小化模式 — 渲染摘要条替代完整面板
  // 2026-08-01 修复:AI 未在执行(planSteps 空 + 非流式 + 无工具调用)时不渲染摘要条,
  // 避免显示 "0 工具调用 · 0%" 假数据静态条(用户反馈"全都是假的")。
  // isMinimized 状态保留(不违背 v17"minimize 完全由用户控制"),仅不渲染假数据 UI;
  // 当 AI 真正执行且产生工具调用时,摘要条随真实数据动态显示。
  if (isMinimized) {
    const hasActiveExecution = planSteps.length > 0 || isStreaming || tools.length > 0
    if (!hasActiveExecution) return null
    return (
      <div
        className="absolute z-sticky"
        style={positionStyle}
        data-testid="pane-minimized-container"
      >
        <MinimizedSummaryBar
          progress={progressPct}
          toolCallCount={tools.length}
          subagentCount={subagents.length}
          onExpand={() => setIsMinimized(false)}
        />
      </div>
    )
  }

  // v18 终极方案:inline JSX,Pane 是 aside inner div 的子元素。
  // - 绝对定位 top:8 right:8 → 锚定 inner div 右上角(viewport 64px,避开 header 56)
  // - 拖动用纯 DOM style.transform(handle 元素 + onHandleMouseDown 启动)
  // - 内部 button click 路径不被污染(handle onMouseDown 用 closest('button') 早退)
  return (
    <TooltipProvider>
      <div
        ref={paneRef}
        className={cn(
          // z-sticky(990) < z-modal(2000):登录弹窗遮罩盖住 pane,CSS 层级保底
          // (2026-07-31 根因修复:原 z-popover=2001 > z-modal=2000,pane 浮在登录框之上)
          'absolute z-sticky',
          'flex w-full min-[768px]:w-[280px] max-h-[60vh] flex-col',
          'overflow-hidden rounded-lg border border-stroke-strong bg-popover text-popover-foreground shadow-elevation-md',
        )}
        style={positionStyle}
        role="complementary"
        aria-label={t('ariaLabel')}
        data-testid="agent-progress-pane"
      >
        <AgentTaskPaneHeader
          planSteps={planSteps}
          progressPct={progressPct}
          ringState={ringState}
          isStreaming={isStreaming}
          elapsedLabel={elapsedLabel}
          expandAll={expandAll}
          setExpandAll={setExpandAll}
          showHelp={showHelp}
          setShowHelp={setShowHelp}
          pinned={pinned}
          togglePin={togglePin}
          setIsMinimized={setIsMinimized}
          onHandleMouseDown={onHandleMouseDown}
        />

        {/* v13: 完成态庆祝横幅(全部 plan steps completed 时显示 3s) */}
        {showCelebration && (
          <div
            className="flex shrink-0 items-center gap-1.5 bg-emerald-500/10 px-2 py-1 text-size-caption text-emerald-700 dark:text-emerald-300"
            role="status"
            aria-live="polite"
            data-testid="pane-celebration-banner"
          >
            {/* 2026-11-21 定档:完成庆祝是"已结束"态 —— 图标既不 opacity 呼吸,也不挂进行中的扫光 */}
            <Sparkles className="h-3 w-3 shrink-0" aria-hidden />
            <span className="flex-1 truncate">{t('celebrate')}</span>
          </div>
        )}

        {/* v19: 对话终点「下一步推荐」卡片 — 流结束(isStreaming=false)且有消息时显示,
            点击建议写入 chat store 草稿并自动发送;流式重启时组件内部重置 dismissed */}
        <NextStepsCard
          steps={planSteps}
          tools={tools}
          visible={!isStreaming && chatMessages.length > 0}
          onDismiss={() => {}}
          data-testid="pane-next-steps-card"
        />

        {/* v15: 失败状态条 — 当有 failed subagent/tool/terminal 时显示,点击滚动到首个失败项 */}
        {failureCount > 0 && (
          <TapTarget
            type="button"
            onClick={scrollToFirstFailure}
            className="flex shrink-0 w-full items-center gap-1.5 bg-destructive/10 px-2 py-1 text-left text-size-caption text-destructive transition-colors hover:bg-destructive/20"
            aria-live="polite"
            data-testid="pane-failure-banner"
          >
            <AlertCircle className="h-3 w-3 shrink-0" aria-hidden />
            <span className="flex-1 truncate">{t('failureBanner', { n: failureCount })}</span>
            <ChevronRight className="h-2.5 w-2.5 shrink-0 text-destructive/80" aria-hidden />
          </TapTarget>
        )}

        {/* P1(2026-09-19):agent 瞬态状态横幅 — pause/cancel/resume 过渡提示 */}
        {runtimeAgentStatus && (
          <div
            className="flex shrink-0 items-center gap-1.5 bg-amber-500/10 px-2 py-1 text-size-caption text-amber-700 dark:text-amber-300"
            role="status"
            aria-live="polite"
            data-testid="pane-runtime-agent-status"
          >
            <Loader2 className="h-3 w-3 shrink-0 animate-spin" aria-hidden />
            <span className="flex-1 truncate">
              {runtimeAgentStatus.status === 'resuming'
                ? t('runtimeStatusResuming')
                : runtimeAgentStatus.status === 'pausing'
                  ? t('runtimeStatusPausing')
                  : t('runtimeStatusCancelling')}
            </span>
          </div>
        )}

        {/* v13: 键盘快捷键帮助面板(VSCode 风格,按 ? 弹出,Esc 关闭) */}
        {/* v13: 键盘快捷键帮助面板(VSCode 风格,按 ? 弹出,Esc 关闭) —— 2026-12-12 O76a-2 搬到 agent-task-help-panel.tsx */}
        {showHelp && <AgentTaskHelpPanel t={t} onClose={() => setShowHelp(false)} />}

        {/* Phase 19: 移动端 ResourceBudget 块模式(无法在 header 内联时降级到内容顶部) */}
        {planSteps.length > 0 && (
          <div
            className="bg-muted/30 px-2 py-1 min-[640px]:hidden"
            data-testid="pane-step-budget-block-wrapper"
          >
            <ResourceBudget
              used={planSteps.length}
              total={STEP_BUDGET_TOTAL}
              label={t('stepBudgetLabel')}
              variant="block"
              active={isStreaming}
              data-testid="pane-step-budget-block"
            />
          </div>
        )}

        <AgentTaskPaneBody
          progress={progress}
          runtime={runtime}
          threadId={threadId}
          scrollRef={scrollRef}
          onScroll={onScroll}
          planStepLinkMap={planStepLinkMap}
          toolsByStep={toolsByStep}
          isStepHighlighted={isStepHighlighted}
          completedCount={completedCount}
          totalTokens={totalTokens}
          tokenRate={tokenRate}
          etaMs={etaMs}
          contextUsage={contextUsage}
          hookAuditStats={hookAuditStats}
          hookConfigNotice={hookConfigNotice}
          hookConfigStaleBy={hookConfigStaleBy}
          expandAll={expandAll}
          setExpandAll={setExpandAll}
          onSectionsKeyDown={onSectionsKeyDown}
          subagentBatchStats={subagentBatchStats}
          batchCollapsed={batchCollapsed}
          onBatchCollapsedChange={onBatchCollapsedChange}
          bottleneckLiveMs={bottleneckLiveMs}
          failedSummaries={failedSummaries}
          sortedSubagents={sortedSubagents}
          onJumpFailedByKind={jumpToFailedSubagentByKind}
          onJumpFailedBySource={jumpToFailedSubagentBySource}
          showJumpToLatest={showJumpToLatest}
          onJumpToLatest={jumpToLatest}
          onSubmitQuestion={submitWorkbenchQuestion}
        />
      </div>
    </TooltipProvider>
  )
}

export default AgentTaskProgressPane
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
