// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button } from '@ihui/ui-react'
import { ChevronRight } from 'lucide-react'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import {
  computeFileChanges,
  computeFileChangesFromDiff,
  deriveTaskStatusBar,
  humanizeToolText,
  describeMcpToolActivity,
  TASK_STATUS_STEPS_VISIBLE_ROWS,
  type TaskStatusBarViewModel,
  type TaskStatusKind,
} from '@ihui/shared/chat'
import { useAgentProgress } from '@/hooks/use-agent-progress'
import { usePaneChatStore } from '@/stores/chat-pane-context'
import type { ChatMessage } from '@/stores/chat'
import {
  STREAM_GROUP_BODY_CLASS,
  STREAM_HEADER_ROW_CLASS,
  STREAM_RUNNING_TEXT_CLASS,
  StreamDelta,
  StreamRow,
  StreamStatusIcon,
  planStepStreamStatus,
  type StreamStatus,
  useStreamStatusLabel,
} from '@/components/chat/stream/stream-ui'
import { HookSummaryCard } from './hook-summary-card'

/**
 * TaskStatusBar —— AI 对话输入框上方的任务进度条。
 *
 * 形态对齐 Qoder 的「步骤进度 + 步骤详情」:一行步骤摘要(此刻在做什么 · 步骤 x / y ·
 * 改了多少文件),点开是步骤详情清单(状态图标 · 序号 · 步骤全文 · 状态词)。
 * 视觉一律复用消息流活动区基元(stream-ui:StreamStatusIcon / StreamRow / StreamDelta),
 * 不再自画卡片框、不再自配图标与状态色 —— 头行无底色无描边,展开体也不铺底色。
 *
 * 数据由两条链路供给:① ai-service 的 plan_updated SSE 事件(权威快照 planSteps);
 * ② 号池通道只发 tool-call-start / tool-result,没有 plan_updated —— 此时由共享层
 * `deriveTaskStatusBar` 把本轮工具调用(toolCalls)折算成步骤,两端同一份口径。
 * 视图推导全部走共享纯函数(packages/shared/src/chat/task-status.ts),本文件只渲染。
 *
 * 空闲(无步骤、无变更、非流式)时返回 null,不占任何高度。
 */

/** 状态条整体态势 → 消息流活动行状态(图标/颜色统一走 stream-ui 基元) */
const KIND_STREAM_STATUS: Record<TaskStatusKind, StreamStatus> = {
  running: 'running',
  completed: 'success',
  partial: 'skipped',
  failed: 'error',
  interrupted: 'skipped',
  idle: 'pending',
}

const EMPTY_PLAN_STEPS: NonNullable<ChatMessage['planSteps']> = []
const EMPTY_TOOL_CALLS: NonNullable<ChatMessage['toolCalls']> = []

/**
 * 留存视图按「已收尾」态势归一:流式中没来得及收口的 in_progress 步按已完成看待,
 * 失败步保留失败 —— 一轮跑完后摘要行仍显示「已完成 · 步骤 x / y」,点开能回看清单。
 */
function settleRetainedView(v: TaskStatusBarViewModel): TaskStatusBarViewModel {
  if (v.kind !== 'running' && v.kind !== 'idle') return v
  const steps = v.steps.map((step) =>
    step.status === 'in_progress' ? { ...step, status: 'completed' as const } : step,
  )
  const failed = steps.some((step) => step.status === 'failed')
  const completed = steps.filter((step) => step.status === 'completed').length
  const total = steps.length
  // 收尾态势必须如实且不把中间步骤失败放大成整轮失败(2027-01-02 深修):
  // 全部 completed 才算已完成;跑完一部分(哪怕个别跳过/失败)归部分完成;一步没成且有 failed 才归失败。
  const kind =
    total > 0 && completed === total
      ? 'completed'
      : total > 0 && completed > 0
        ? 'partial'
        : failed
          ? 'failed'
          : total > 0
            ? 'partial'
            : 'completed'
  return {
    ...v,
    kind,
    active: false,
    steps,
    stepCompleted: completed,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
  }
}
function findLatestActivityMessage(messages: readonly ChatMessage[]): ChatMessage | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i]
    if (message?.role !== 'assistant') continue
    if ((message.planSteps?.length ?? 0) > 0 || (message.toolCalls?.length ?? 0) > 0) return message
  }
  return null
}

function selectPlanSteps(state: {
  messages: ChatMessage[]
}): NonNullable<ChatMessage['planSteps']> {
  return findLatestActivityMessage(state.messages)?.planSteps ?? EMPTY_PLAN_STEPS
}

function selectPlanToolCalls(state: {
  messages: ChatMessage[]
}): NonNullable<ChatMessage['toolCalls']> {
  return findLatestActivityMessage(state.messages)?.toolCalls ?? EMPTY_TOOL_CALLS
}

export function TaskStatusBar() {
  // 票60 步序四:窗格寻址。根窗格无 Provider ⇒ 单例;非根窗格读各自实例。
  const chatStore = usePaneChatStore()
  const t = useTranslations('taskStatus')
  const statusLabel = useStreamStatusLabel()
  const conversationId = chatStore((s) => s.conversationId)
  const chatStreaming = chatStore((s) => s.isStreaming)
  // 性能(2026-12-17 对标 Chrome):只订阅稳定派生的 planSteps/toolCalls 数组引用。
  // 流式 token 只替换 message.content,appendToMessage 保留这两个数组引用,
  // 因此普通回答逐字输出时状态条不重渲染,也不再扫描整份消息数组。
  const planSteps = chatStore(selectPlanSteps)
  const planToolCalls = chatStore(selectPlanToolCalls)
  const agentProgress = useAgentProgress(conversationId)

  // 两条互斥的数据来源:
  // ① Agent 运行时(LangGraph 线程)—— useAgentProgress 订阅 /agent-langgraph/:threadId/stream,
  //    有会话级 planSteps / changes / currentTask;
  // ② 普通对话 —— plan_updated 由 send-answer 写进"那一条 assistant 消息"的 planSteps,
  //    useAgentProgress 在此模式下是空的。只接①会让状态条在绝大多数对话里永不出现。
  // 线程在流式即视为运行时模式:此时 planSteps 可能尚未生成,但 currentTask 已可用
  const fromAgentRuntime =
    agentProgress.isStreaming ||
    agentProgress.planSteps.length > 0 ||
    agentProgress.changes.length > 0
  const isStreaming = chatStreaming || agentProgress.isStreaming

  // null = 用户未干预,跟随流式状态自动展开/收起
  const [userOpen, setUserOpen] = React.useState<boolean | null>(null)
  const open = userOpen ?? isStreaming

  const fileChanges = React.useMemo(() => {
    if (fromAgentRuntime && agentProgress.changes.length > 0) {
      return computeFileChangesFromDiff(
        agentProgress.changes.map((c) => ({
          path: c.diffInfo.file_path,
          oldContent: c.diffInfo.old_content,
          newContent: c.diffInfo.new_content,
        })),
      )
    }
    return computeFileChanges(planToolCalls.length > 0 ? planToolCalls : undefined)
  }, [fromAgentRuntime, agentProgress.changes, planToolCalls])

  const liveView = React.useMemo(
    () =>
      deriveTaskStatusBar({
        // 条件式移进回调:原写法 `?? []` 在 planMessage 为空时每轮产出新数组,
        // 使 useMemo 依赖每轮都变(与「每次渲染都重算」等价)。现依赖改为稳定输入,
        // 派生值逐次等值,重算次数只减不增。
        planSteps: fromAgentRuntime ? agentProgress.planSteps : planSteps,
        // 号池通道不发 plan_updated,步骤只能从本轮工具调用折算(共享层 derive 内统一折算,
        // 与 RN / 插件同源);agent 线程模式已有权威 planSteps,不混入。
        toolCalls: fromAgentRuntime ? undefined : planToolCalls,
        fileChanges,
        isStreaming,
        overviewStatus: fromAgentRuntime ? agentProgress.overview.status : undefined,
      }),
    [
      fileChanges,
      isStreaming,
      fromAgentRuntime,
      agentProgress.planSteps,
      agentProgress.overview.status,
      planSteps,
      planToolCalls,
    ],
  )

  // 收尾留存(2026-01-02 对齐 Qoder 收尾形态):一轮跑完时客户端消息里的 toolCalls 会被
  // 收口/清掉(落库只留 summary),实时 derive 随即得到 null ⇒ 摘要行一闪而过,结束后就
  // 看不到「已完成 · 步骤 x / y」了。这里把流式期间最后一次有细节的视图留一份:流式结束
  // 且实时视图为空时,按「已收尾」态势继续渲染,点开仍能回看步骤清单;新一轮开跑或切换
  // 会话即作废,不串上一轮的账。
  const retainedRef = React.useRef<{
    conversationId: string | null
    view: TaskStatusBarViewModel
  } | null>(null)
  const prevStreamingRef = React.useRef(isStreaming)
  React.useEffect(() => {
    const justStarted = isStreaming && !prevStreamingRef.current
    prevStreamingRef.current = isStreaming
    if (justStarted) retainedRef.current = null
    if (liveView && liveView.hasDetail) retainedRef.current = { conversationId, view: liveView }
  }, [conversationId, isStreaming, liveView])

  const retained = retainedRef.current
  const view =
    liveView ??
    (!isStreaming && retained && retained.conversationId === conversationId
      ? settleRetainedView(retained.view)
      : null)

  // 极致细化(2027-01-02):步骤清单最高 8 行(192px),再多就在清单内部滚动 —— 10 个任务也不会把
  // 输入区顶爆;当前执行中的步骤一变就把它滚进视野,展开看时永远看得到"正在做哪一步"。
  const listRef = React.useRef<HTMLUListElement | null>(null)
  const listId = React.useId()
  const activeStepIndex = view ? view.steps.findIndex((s) => s.status === 'in_progress') : -1
  const stepTotalOfView = view?.stepTotal ?? 0
  React.useEffect(() => {
    if (!open || activeStepIndex < 0) return
    const runningRow = listRef.current?.querySelector<HTMLElement>('[data-stream-status="running"]')
    // jsdom 没有 scrollIntoView,守卫一下(生产浏览器一定存在)
    if (runningRow && typeof runningRow.scrollIntoView === 'function') {
      runningRow.scrollIntoView({ block: 'nearest' })
    }
  }, [activeStepIndex, open, stepTotalOfView])

  // 流式跑完停在展开态时,清单里还停在最后一步附近;收尾后回到顶部,用户回看从头读起(2027-01-02 v5)。
  const prevStreamingForScrollRef = React.useRef(isStreaming)
  React.useEffect(() => {
    if (prevStreamingForScrollRef.current && !isStreaming && listRef.current) {
      listRef.current.scrollTop = 0
    }
    prevStreamingForScrollRef.current = isStreaming
  }, [isStreaming])

  // 活动文案按 kind + 名称本地化,不回落到 hook 内硬编码的中文 label。
  // 普通对话(非 agent 线程)流式时 currentTask 为 idle kind → 走默认"执行中",
  // 不能把"等待任务开始"当流式标题(那是空闲态文案)。
  const currentTask = agentProgress.currentTask
  const activityLabel = React.useMemo(() => {
    if (!isStreaming) return ''
    switch (currentTask.kind) {
      case 'tool':
        // 界面禁止直显英文工具码名:走双时态活动措辞(本条只在流式期间出现 → 恒为进行时)。
        // D83 接线:MCP 调用带 mcpName 时先走共享层 server×tool 定制措辞,
        // 非 MCP(mcpName 缺省)时定制级按回落链整体不命中,行为与旧 describeToolActivity 等价。
        if (currentTask.toolName) {
          const activity = describeMcpToolActivity({
            serverName: currentTask.mcpName ?? null,
            toolName: currentTask.toolName,
            state: 'running',
            translate: (key, params) => t(key, params),
          })
          // 兜底会回原始码名,码名不得上界面 → 落到下面的 mcp/plugin/通用句式分支
          if (activity !== currentTask.toolName) return activity
        }
        if (currentTask.mcpName) return t('activityMcp', { mcp: currentTask.mcpName })
        if (currentTask.pluginName) return t('activityPlugin', { plugin: currentTask.pluginName })
        return t('activityTool', { tool: currentTask.toolName ?? '' })
      case 'subagent':
        return t('activitySubagent', { name: currentTask.label })
      case 'terminal':
        return t('activityTerminal')
      case 'planning':
        return t('activityPlanning')
      default:
        return t('activityRunning')
    }
  }, [isStreaming, currentTask, t])

  if (!view) return null

  // 收尾态标题用态势词(已完成 / 执行失败 / 已跳过),不拿步骤标题或「等待任务开始」顶替 ——
  // 流式期间 activityLabel 恒为「执行中」,收尾后由态势词接管,与 Qoder 的「已完成 · 步骤 x / y」同形。
  const settledLabel =
    view.kind === 'completed'
      ? t('statusSuccess')
      : view.kind === 'partial'
        ? t('statusPartial')
        : view.kind === 'failed'
          ? t('statusFailed')
          : view.kind === 'interrupted'
            ? t('statusSkipped')
            : ''
  // 当前任务标题(2027-01-02 李总:「计划了 10 个任务,怎么知道 AI 现在进行到第几个、任务名是啥」):
  // 流式执行中且当前有正在做(或下一步待开始)的步骤时,摘要行直接报「第 N / M 个任务:标题」——
  // 序号与标题都取共享层 currentStepIndex/currentStepTitle,不在渲染层重算(各端同一口径)。
  const currentTaskHeadline =
    view.active && view.currentStepIndex > 0 && view.currentStepTitle
      ? t('taskCurrent', {
          current: view.currentStepIndex,
          total: view.stepTotal,
          title: humanizeToolText(view.currentStepTitle, t),
        })
      : ''
  // 全部步骤已跑完、模型还在写最终回答的收尾窗口:不再笼统显示「执行中」,直接告诉用户全部任务已完成。
  // 仅普通对话(currentTask.kind === 'idle')时启用:Agent 线程若还有在跑的子活动,仍优先报活动措辞。
  const allDoneHeadline =
    view.active &&
    !currentTaskHeadline &&
    currentTask.kind === 'idle' &&
    view.stepTotal > 0 &&
    view.stepCompleted === view.stepTotal
      ? t('allTasksDone', { total: view.stepTotal })
      : ''
  const headline =
    currentTaskHeadline ||
    allDoneHeadline ||
    activityLabel ||
    settledLabel ||
    (view.headline ? humanizeToolText(view.headline, t) : '') ||
    t('waiting')
  // 步骤计数走 Qoder 的完成度口径「步骤 {completed} / {total}」;无步骤时不渲染计数
  // (否则流式中会出现"执行中 · 空闲"的矛盾文案);摘要行已报「第 N / M 个任务」或「全部任务已完成」
  // 时不再重复计数,免得两个数并排打架。
  const stepText =
    !currentTaskHeadline && !allDoneHeadline && view.stepTotal > 0
      ? t('stepsProgress', { completed: view.stepCompleted, total: view.stepTotal })
      : ''
  const filesText = view.changedFiles > 0 ? t('filesChanged', { n: view.changedFiles }) : ''

  return (
    <div className="mx-4 mb-2" data-testid="task-status-bar" data-kind={view.kind}>
      <Button
        variant="ghost"
        size="auto"
        type="button"
        onClick={() => setUserOpen(!open)}
        aria-expanded={open}
        aria-controls={view.stepTotal > 0 ? listId : undefined}
        aria-label={open ? t('collapseDetail') : t('expandDetail')}
        className={cn(
          'group/stream-row w-full hover:bg-transparent hover:text-foreground',
          STREAM_HEADER_ROW_CLASS,
        )}
      >
        <StreamStatusIcon status={KIND_STREAM_STATUS[view.kind]} />
        <span
          className={cn(
            'min-w-0 shrink truncate text-foreground',
            view.active && STREAM_RUNNING_TEXT_CLASS,
          )}
          aria-live="polite"
        >
          {headline}
        </span>
        {stepText ? (
          <span className="shrink-0 tabular-nums text-muted-foreground/60">{stepText}</span>
        ) : null}
        {filesText ? <span className="shrink-0 text-muted-foreground/70">{filesText}</span> : null}
        {view.linesKnown && view.changedFiles > 0 ? (
          <StreamDelta added={view.addedLines} removed={view.removedLines} />
        ) : null}
        <span className="min-w-0 flex-1" aria-hidden />
        {view.stepTotal > 0 ? (
          <ChevronRight
            className={cn(
              'h-3.5 w-3.5 shrink-0 text-foreground transition-transform',
              open && 'rotate-90',
            )}
            aria-hidden
          />
        ) : null}
      </Button>

      {open && view.stepTotal > 0 ? (
        <ul
          ref={listRef}
          id={listId}
          className={cn(
            STREAM_GROUP_BODY_CLASS,
            'max-h-48 overflow-y-auto overscroll-contain pt-0.5 pr-1',
          )}
          aria-label={t('stepDetails')}
        >
          {view.steps.map((step) => {
            const rowStatus = planStepStreamStatus(step)
            const stepTitle = humanizeToolText(step.title, t)
            return (
              <li key={step.id} aria-current={step.status === 'in_progress' ? 'step' : undefined}>
                <StreamRow
                  status={rowStatus}
                  kind="plan"
                  title={stepTitle}
                  titleMode="primary"
                  leading={`${step.index}.`}
                  trailing={statusLabel(rowStatus)}
                  elapsedMs={step.durationMs}
                  testId={`task-status-bar-step-${step.id}`}
                />
              </li>
            )
          })}
        </ul>
      ) : null}

      {/* 滚动提示:步骤超过可见行数上限(8 行)时告诉用户清单里还没显示完 —— 否则展开只看到 8 条,容易误以为只有这些 */}
      {open && view.stepTotal > TASK_STATUS_STEPS_VISIBLE_ROWS ? (
        <div
          className={cn(STREAM_GROUP_BODY_CLASS, 'pt-1 text-caption text-muted-foreground/70')}
          data-testid="task-status-bar-scroll-hint"
        >
          {t('stepsScrollHint', { total: view.stepTotal })}
        </div>
      ) : null}

      {/* D86 钩子摘要:只在确有失败/被拦时作为详情区的一行提示,正常态不上屏、不再套白底卡片 */}
      {open ? (
        <div className={STREAM_GROUP_BODY_CLASS}>
          <HookSummaryCard running={isStreaming} />
        </div>
      ) : null}
    </div>
  )
}

export default TaskStatusBar
