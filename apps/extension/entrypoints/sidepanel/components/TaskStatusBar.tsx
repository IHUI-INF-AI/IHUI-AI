// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TaskStatusBar —— 侧边栏对话页输入框上方的任务进度状态条。
 *
 * 与 web 端 apps/web/src/components/ai/task-status-bar.tsx 同一份语义:
 * 视图推导一律走共享纯函数 `deriveTaskStatusBar`
 * (packages/shared/src/chat/task-status.ts,单一真相源),本文件只渲染,
 * **不得**在此数步骤 / 数文件 / 算百分比(AGENTS.md §3 共享层优先 + §40 守门)。
 *
 * 文案走 @ihui/i18n/messages/shared/*.json 的 `taskStatus` 命名空间(跨端共用,
 * extension 的 I18nProvider 已 mergeMessages(shared, extension))。
 *
 * 空闲(无步骤、无文件变更、非流式)时 derive 返回 null,本组件直接不挂载任何节点。
 */
import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { ChevronDown, ChevronUp, CircleDashed } from 'lucide-react'
import { semanticIconComponent } from '../../../src/lib/generated/semantic-icons'
import { Button, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@ihui/ui-react'
import {
  deriveTaskStatusBar,
  describeToolCall,
  humanizeToolText,
  TASK_STATUS_STEPS_VISIBLE_ROWS,
  type TaskStatusKind,
  type TaskStatusStepView,
} from '@ihui/shared/chat'
import type { PlanStep, PlanStepStatus, TerminalTask } from '@ihui/types'
import type { ToolCall } from '@ihui/types/chat'
import { useI18n } from '../../../src/i18n'
import { makeToolTranslate } from './MessageContent'

/** 步骤状态图标:与消息流内 plan 块同一套语义(对齐 web 端 + 全端真相源) */
// pending/in_progress/completed/failed 是 1:1 通用语义,从真相源取;
// skipped 是 plan 域专属态(真相源无 1:1 key),保留 CircleDashed。
const STEP_ICON: Record<PlanStepStatus, ComponentType<{ className?: string }>> = {
  pending: semanticIconComponent('pending'),
  in_progress: semanticIconComponent('loading'),
  completed: semanticIconComponent('success'),
  failed: semanticIconComponent('error'),
  skipped: CircleDashed,
}

const STEP_ICON_CLS: Record<PlanStepStatus, string> = {
  pending: 'text-muted-foreground/40',
  in_progress: 'text-primary animate-spin',
  completed: 'text-emerald-500',
  failed: 'text-red-500',
  skipped: 'text-muted-foreground/50',
}

/** 步骤状态 → 状态词 i18n 键(bare key,经 tTool 加 taskStatus. 前缀;与 web/RN 同一套词表) */
const STEP_STATUS_KEY: Record<PlanStepStatus, string> = {
  pending: 'stepPending',
  in_progress: 'statusRunning',
  completed: 'statusSuccess',
  failed: 'statusFailed',
  skipped: 'statusSkipped',
}

const KIND_GLYPH: Record<
  TaskStatusKind,
  { icon: ComponentType<{ className?: string }>; cls: string }
> = {
  running: { icon: semanticIconComponent('loading'), cls: 'text-primary animate-spin' },
  completed: { icon: semanticIconComponent('success'), cls: 'text-emerald-500' },
  partial: { icon: CircleDashed, cls: 'text-amber-600 dark:text-amber-400' },
  failed: { icon: semanticIconComponent('error'), cls: 'text-red-500' },
  interrupted: { icon: CircleDashed, cls: 'text-amber-600 dark:text-amber-400' },
  idle: { icon: CircleDashed, cls: 'text-muted-foreground' },
}

interface TaskStatusBarProps {
  /** plan_updated 权威快照(取自最后一条带 planSteps 的 assistant 消息) */
  planSteps: readonly PlanStep[]
  /** 同一条消息的工具调用:文件变更由共享层 computeFileChanges 折叠,端内不数行 */
  toolCalls?: readonly ToolCall[]
  /** 同一条消息的终端任务:仅用于流式期间"此刻在做什么"的文案 */
  terminalTasks?: readonly TerminalTask[]
  /** 该页的流式状态 */
  isStreaming: boolean
}

function StepRow({
  step,
  translate,
}: {
  step: TaskStatusStepView
  translate: (key: string) => string
}) {
  const Icon = STEP_ICON[step.status]
  const title = humanizeToolText(step.title, translate)
  return (
    <li className="flex items-center gap-2 py-0.5" aria-current={step.status === 'in_progress' ? 'step' : undefined}>
      <Icon className={`h-3.5 w-3.5 shrink-0 ${STEP_ICON_CLS[step.status]}`} aria-hidden />
      <span
        className={`min-w-0 flex-1 truncate text-xs ${
          step.status === 'completed'
            ? 'text-muted-foreground line-through'
            : step.status === 'in_progress'
              ? 'font-medium text-foreground'
              : 'text-muted-foreground'
        }`}
      >
        {title}
      </span>
      <span className="shrink-0 text-xs text-muted-foreground/70">
        {translate(STEP_STATUS_KEY[step.status])}
      </span>
    </li>
  )
}

export function TaskStatusBar({
  planSteps,
  toolCalls,
  terminalTasks,
  isStreaming,
}: TaskStatusBarProps) {
  const { t } = useI18n()
  const tTool = useMemo(() => makeToolTranslate(t), [t])
  // null = 用户未干预,跟随流式状态自动展开/收起
  const [userOpen, setUserOpen] = useState<boolean | null>(null)
  const open = userOpen ?? isStreaming

  const view = useMemo(
    () => deriveTaskStatusBar({ planSteps, toolCalls, isStreaming }),
    [planSteps, toolCalls, isStreaming],
  )

  // 极致细化(2027-01-02,与 Web 同口径):限高 8 行的滚动清单 + 当前步骤自动滚进视野。
  // 必须在 early return 之前调用 Hook(否则 Hook 顺序随渲染变化会报错)。
  const listRef = useRef<HTMLUListElement | null>(null)
  const activeStepIndex = view ? view.steps.findIndex((s) => s.status === 'in_progress') : -1
  useEffect(() => {
    if (!open || activeStepIndex < 0) return
    const runningRow = listRef.current?.querySelector<HTMLElement>('[aria-current="step"]')
    if (runningRow && typeof runningRow.scrollIntoView === 'function') {
      runningRow.scrollIntoView({ block: 'nearest' })
    }
  }, [activeStepIndex, open])

  // 流式收尾后清单回到顶部,回看从头读起(2027-01-02 v5,与 Web/RN 同口径)
  const wasStreamingRef = useRef(isStreaming)
  useEffect(() => {
    if (wasStreamingRef.current && !isStreaming && listRef.current) {
      listRef.current.scrollTop = 0
    }
    wasStreamingRef.current = isStreaming
  }, [isStreaming])

  // 流式期间"此刻在做什么":优先展示正在跑的工具 / 终端命令,拿不到名称时留空,
  // 让 view.headline(当前步骤标题)顶上 —— 与 web 端 activityLabel 同一优先级。
  // 界面禁止直显英文工具码名:一行话素材(功能名 + 对象)由共享层 describeToolCall 给出,
  // 端内不再自行从 args 里挖字段;插件/MCP 动态名回落 activityMcp/activityPlugin,
  // 未登记的内置工具名才走 activityTool(带码名)兜底。
  const activityLabel = useMemo(() => {
    if (!isStreaming) return ''
    const runningTool = (toolCalls ?? []).find((call) => call.status === 'running')
    if (runningTool) {
      if (runningTool.serverSource === 'mcp') {
        return t('taskStatus.activityMcp', {
          mcp: runningTool.serverName ?? runningTool.toolName,
        })
      }
      if (runningTool.serverSource === 'plugin') {
        return t('taskStatus.activityPlugin', {
          plugin: runningTool.serverName ?? runningTool.toolName,
        })
      }
      const call = describeToolCall({
        toolName: runningTool.toolName,
        args: runningTool.args,
        status: runningTool.status,
      })
      if (call.nameKey) {
        const title = tTool(call.nameKey)
        return call.subject === '' ? title : `${title} · ${call.subject}`
      }
      return t('taskStatus.activityTool', { tool: runningTool.toolName })
    }
    if ((terminalTasks ?? []).some((task) => task.status === 'running')) {
      return t('taskStatus.activityTerminal')
    }
    return ''
  }, [isStreaming, toolCalls, terminalTasks, t, tTool])

  if (!view) return null

  const { icon: Glyph, cls: glyphCls } = KIND_GLYPH[view.kind]
  // 当前任务序号 + 任务名(2027-01-02 跨端同批,与 Web 同口径):流式执行中报「第 N / M 个任务：标题」
  const currentTaskHeadline =
    view.active && view.currentStepIndex > 0 && view.currentStepTitle
      ? t('taskStatus.taskCurrent', {
          current: view.currentStepIndex,
          total: view.stepTotal,
          title: humanizeToolText(view.currentStepTitle, tTool),
        })
      : ''
  // 全部步骤已完成、模型还在写最终回答:报「全部 N 个任务已完成,正在整理回答」
  const allDoneHeadline =
    view.active &&
    !currentTaskHeadline &&
    view.stepTotal > 0 &&
    view.stepCompleted === view.stepTotal
      ? t('taskStatus.allTasksDone', { total: view.stepTotal })
      : ''
  // 收尾态势标题(2027-01-02 v5,与 Web/RN/小程序同口径):完成/部分完成/失败/中断直接报态势词;
  // partial 指还有步骤被跳过或没跑完,不能冒充「已完成」。
  const settledLabel =
    view.kind === 'completed'
      ? t('taskStatus.statusSuccess')
      : view.kind === 'partial'
        ? t('taskStatus.statusPartial')
        : view.kind === 'failed'
          ? t('taskStatus.statusFailed')
          : view.kind === 'interrupted'
            ? t('taskStatus.statusSkipped')
            : ''
  const headline =
    currentTaskHeadline ||
    allDoneHeadline ||
    activityLabel ||
    (!view.active && settledLabel) ||
    (view.headline ? humanizeToolText(view.headline, tTool) : '') ||
    (view.active ? t('taskStatus.activityRunning') : t('taskStatus.waiting'))
  const stepText =
    !currentTaskHeadline && !allDoneHeadline && view.stepTotal > 0
      ? t('taskStatus.stepsProgress', { completed: view.stepCompleted, total: view.stepTotal })
      : ''
  const filesText =
    view.changedFiles > 0 ? t('taskStatus.filesChanged', { n: view.changedFiles }) : ''

  return (
    <div className="px-2.5 pt-2" data-testid="task-status-bar" data-kind={view.kind}>
      <div className="transition-colors">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="auto" variant="ghost"
                padX="2"
                padY="1.5"
                type="button"
                onClick={() => setUserOpen(!open)}
                aria-expanded={open}
                aria-label={open ? t('taskStatus.collapseDetail') : t('taskStatus.expandDetail')}
                className="gap-0 flex w-full cursor-pointer items-center gap-2 text-left hover:bg-transparent hover:text-foreground"
              >
                <Glyph className={`h-3.5 w-3.5 shrink-0 ${glyphCls}`} aria-hidden />
                <span className="min-w-0 flex-1 truncate text-xs font-medium" aria-live="polite">
                  {headline}
                </span>
                {stepText ? (
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground/70">
                    {stepText}
                  </span>
                ) : null}
                {filesText ? (
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {filesText}
                  </span>
                ) : null}
                {view.linesKnown &&
                view.changedFiles > 0 &&
                (view.addedLines > 0 || view.removedLines > 0) ? (
                  <span className="flex shrink-0 items-center gap-1 text-xs tabular-nums">
                    {view.addedLines > 0 ? (
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {tTool('addedCount', { n: view.addedLines })}
                      </span>
                    ) : null}
                    {view.removedLines > 0 ? (
                      <span className="text-red-600 dark:text-red-400">
                        {tTool('removedCount', { n: view.removedLines })}
                      </span>
                    ) : null}
                  </span>
                ) : null}
                {open ? (
                  <ChevronUp className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-[260px] break-words">
              {headline}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        {open && view.stepTotal > 0 ? (
          <ul
            ref={listRef}
            className="max-h-40 overflow-y-auto overscroll-contain pl-7 pr-2 pb-2"
            aria-label={t('taskStatus.stepDetails')}
          >
            {view.steps.map((step) => (
              <StepRow key={step.id} step={step} translate={tTool} />
            ))}
          </ul>
        ) : null}
        {/* 滚动提示:步骤超过可见行数上限(8 行)时告诉用户清单里还有没显示完的 */}
        {open && view.stepTotal > TASK_STATUS_STEPS_VISIBLE_ROWS ? (
          <div className="pl-7 pr-2 pb-2 text-xs text-muted-foreground/70">
            {t('taskStatus.stepsScrollHint', { total: view.stepTotal })}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default TaskStatusBar
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
