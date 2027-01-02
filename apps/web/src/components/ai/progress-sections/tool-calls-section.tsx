// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Wrench, FileText, Search, FileEdit, Terminal, ChevronRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button, TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
// b76-13 票7(2026-09-30 立):消费侧集合裁尾唯一出口 —— 裁尾与"少列了多少"原子产出,
// 淘汰的条数必须渲染成「N more」露出,不许静默截断(判据见 scripts/check-list-cap-honesty.mjs)。
import { tailWithOmittedCount } from '@ihui/api-client/client'
import { cn } from '@/lib/utils'
import { truncateForDisplay } from './truncate-for-display'
import {
  isExecuteToolCall,
  isExploreToolCall,
  isShellToolCallAwaitingCommand,
  resolveToolCallFamily,
} from '@/lib/explore-tool-call'
import { Tooltip } from '@/components/feedback'
import { FoldableSection, makeToggleExpandHandler } from './foldable-section'
import { describeToolActivityByStatus } from '@ihui/shared/chat'
import { formatDuration } from './foldable-section'
import { CopyButton } from './copy-button'
import type { AgentToolCall, PlanStep } from '@/hooks/use-agent-progress'

interface ToolCallsSectionProps {
  tools: AgentToolCall[]
  /** 2026-09-19 v2:计划步骤列表(含 toolCallIds 时工具卡显示"所属步骤" chip,可选向后兼容) */
  planSteps?: PlanStep[]
}

type ToolCategory = 'read' | 'search' | 'write' | 'exec' | 'other'

// 分类判据单一来源(G-977965 装车,2026-10-03):判据收在 @/lib/explore-tool-call,
// 端内不再另立第二套名单。原实现是四张硬编码 Set 的 `Set.has` 全等比较,
// 既不读 args 也不做词元归一 —— 于是 `run_command` 里的 `rg foo`(只读)与
// `rm -rf`(写)被染成同一个 exec 徽章,而 `execute` 这类不在册名字直接掉进 other 灰。
// 注意与 tool-call-card.tsx 的 FILE_WRITE_TOOLS 区别:那套判的是"这次调用有没有改工作区文件"
// (连接器读写方向),本套判的是"这个工具属不属于副作用族",两者语义不同,故不合并。
function categorize(toolName: string): ToolCategory {
  switch (resolveToolCallFamily(toolName)) {
    case 'file-read':
      return 'read'
    case 'search':
      return 'search'
    case 'file-write':
      return 'write'
    case 'shell':
      return 'exec'
    default:
      return 'other'
  }
}

const CATEGORY_ICON: Record<ToolCategory, React.ComponentType<{ className?: string }>> = {
  read: FileText,
  search: Search,
  write: FileEdit,
  exec: Terminal,
  other: Wrench,
}
const CATEGORY_CLS: Record<ToolCategory, string> = {
  read: 'text-blue-500',
  search: 'text-purple-500',
  write: 'text-amber-500',
  exec: 'text-cyan-500',
  other: 'text-muted-foreground',
}
/** v15: 类别徽章色(对齐 AI 工作台)— bg 5% + text 100% 紧凑徽章 */
const CATEGORY_BADGE_CLS: Record<ToolCategory, string> = {
  read: 'bg-info-tint text-blue-600 dark:text-blue-400',
  search: 'bg-muted-soft text-violet-600 dark:text-violet-400',
  write: 'bg-warning-tint text-amber-600 dark:text-amber-400',
  exec: 'bg-success-tint text-emerald-600 dark:text-emerald-400',
  other: 'bg-muted text-muted-foreground',
}
const CATEGORY_TKEY: Record<ToolCategory, string> = {
  read: 'tools.categoryRead',
  search: 'tools.categorySearch',
  write: 'tools.categoryWrite',
  exec: 'tools.categoryExec',
  other: 'tools.categoryOther',
}

/**
 * shell 族入参级细分的两个附加词条(G-977965 装车,2026-10-03)。
 * 只读探查不另设第五类 ToolCategory —— 那会让 CATEGORY_* 四张查表与
 * 分类计数摘要(`:459` 遍历五值)一起扩面,牵连 i18n 快照与 data-testid 契约;
 * 故 explore 走「执行 · 探查」的行内后缀,awaiting 直接替换执行档文案。
 */
const SHELL_REFINE_TKEY = {
  explore: 'tools.categoryExplore',
  awaiting: 'tools.categoryAwaiting',
} as const

// 工具状态四档均与真相源 1:1 同语义(loading/success/error/canceled),统一从真相源取,
// 不再本地挑字形(历史 running=Loader2/success=Check/error=X/cancelled=Ban 与别端漂移)。
const TOOL_STATUS_ICON: Record<
  AgentToolCall['status'],
  React.ComponentType<{ className?: string }>
> = {
  running: semanticIconComponent('loading'),
  success: semanticIconComponent('success'),
  error: semanticIconComponent('error'),
  cancelled: semanticIconComponent('canceled'),
}
const TOOL_STATUS_CLS: Record<AgentToolCall['status'], string> = {
  running: 'text-primary',
  success: 'text-emerald-500',
  error: 'text-red-500',
  cancelled: 'text-muted-foreground',
}

/** 从工具 args 提取关键参数预览(如 file_path / query / command) */
function extractArgPreview(args: Record<string, unknown>): string {
  const keys = ['file_path', 'filePath', 'path', 'filename', 'query', 'pattern', 'command', 'cmd']
  for (const k of keys) {
    const v = args[k]
    if (typeof v === 'string' && v.length > 0) {
      // 路径只取 basename
      if (k.includes('path') || k.includes('file')) {
        const parts = v.split(/[\\/]/)
        return parts[parts.length - 1] ?? v
      }
      // 查询/命令截断
      return v.length > 30 ? v.slice(0, 30) + '…' : v
    }
  }
  return ''
}

/** 格式化 args 为可读 JSON 字符串(用于详情展开) */
function formatArgsJson(args: Record<string, unknown>): string {
  try {
    return JSON.stringify(args, null, 2)
  } catch {
    return String(args)
  }
}

/** 格式化 result 为可读字符串(用于详情展开) */
function formatResultJson(result: unknown): string {
  if (result === undefined || result === null) return ''
  if (typeof result === 'string') return result
  try {
    return JSON.stringify(result, null, 2)
  } catch {
    return String(result)
  }
}

/**
 * ToolCallItem — 单个工具调用项(可点击展开详情)
 *
 * v10 Phase 4.3:
 * - 点击工具行展开/折叠完整 args + result
 * - CSS grid 平滑高度动画(复用 foldable-section 模式)
 * - memo 化:tool 引用稳定时跳过重渲染
 *
 * v10 Phase 5:导出供 SubagentSection 嵌套展示复用
 */
export const ToolCallItem = React.memo(function ToolCallItem({
  tool,
  stepLabel,
}: {
  tool: AgentToolCall
  /** 2026-09-19 v2:所属步骤标签(由 ToolCallsSection 反向匹配 planSteps.toolCallIds 生成,可选) */
  stepLabel?: string
}) {
  const t = useTranslations('ai.pane')
  const tStatus = useTranslations('taskStatus')
  // 双时态活动行(D98/D102):running "正在读取文件" / success "已读取文件";error·cancelled 只出功能名
  const toolDisplayName = React.useMemo(
    () =>
      describeToolActivityByStatus({
        toolName: tool.toolName,
        status: tool.status,
        translate: (key, params) => tStatus(key, params),
      }),
    [tool.toolName, tool.status, tStatus],
  )
  const [expanded, setExpanded] = React.useState(false)
  // 入参级细分(G-977965 装车,2026-10-03):只按工具名分类会把 shell 整族压成一档,
  // 于是 `rg foo` 与 `rm -rf` 同色。这里按 args 把 shell 族再劈成三档,
  // 就地适配字段名(渲染层 toolName/args → 判据层 kind/input),不改判据接口去迁就渲染层。
  const shellShape = { kind: tool.toolName, input: tool.args }
  const cat = categorize(tool.toolName)
  const shellRefinement: 'awaiting' | 'explore' | 'execute' | null =
    cat === 'exec'
      ? isShellToolCallAwaitingCommand(shellShape)
        ? 'awaiting'
        : isExploreToolCall(shellShape)
          ? 'explore'
          : isExecuteToolCall(shellShape)
            ? 'execute'
            : null
      : null
  const CatIcon = CATEGORY_ICON[cat]
  const StatusIcon = TOOL_STATUS_ICON[tool.status]
  const argPreview = extractArgPreview(tool.args)
  const resultText = formatResultJson(tool.result)
  const hasDetail = Object.keys(tool.args).length > 0 || resultText.length > 0

  const toggleExpand = makeToggleExpandHandler(hasDetail, setExpanded)

  return (
    <div className="rounded-md transition-colors hover:bg-accent/40">
      <TapTarget asChild><div
        className={cn('flex items-center gap-1.5 px-1 py-0.5', hasDetail && 'cursor-pointer')}
        onClick={toggleExpand}
        role={hasDetail ? 'button' : undefined}
        aria-expanded={hasDetail ? expanded : undefined}
        tabIndex={hasDetail ? 0 : undefined}
        onKeyDown={(e) => {
          if (hasDetail && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            toggleExpand()
          }
        }}
        data-testid={`tool-item-${tool.id}`}
        data-status={tool.status}
      >
        {hasDetail && (
          <ChevronRight
            className={cn(
              'h-3 w-3 shrink-0 text-muted-foreground/60 transition-transform duration-150',
              expanded && 'rotate-90',
            )}
          />
        )}
        {!hasDetail && <span className="w-3 shrink-0" />}
        <CatIcon className={cn('h-3.5 w-3.5 shrink-0', CATEGORY_CLS[cat])} />
        <StatusIcon
          className={cn(
            'h-3.5 w-3.5 shrink-0',
            TOOL_STATUS_CLS[tool.status],
            tool.status === 'running' && 'animate-spin',
          )}
        />
        {/* v15: 类别徽章(对齐 AI 工作台)— read/search/write/exec 紧凑色标 */}
        <span
          className={cn(
            'shrink-0 rounded-md px-1 text-size-badge font-medium uppercase tracking-wider',
            CATEGORY_BADGE_CLS[cat],
          )}
          data-testid={`tool-cat-${tool.id}`}
          data-shell-refinement={shellRefinement ?? undefined}
        >
          {t(shellRefinement === 'awaiting' ? SHELL_REFINE_TKEY.awaiting : CATEGORY_TKEY[cat])}
          {shellRefinement === 'explore' ? ` · ${t(SHELL_REFINE_TKEY.explore)}` : ''}
        </span>
        <code
          className="shrink-0 font-mono text-size-caption text-muted-foreground"
          data-tool-name={tool.toolName}
        >
          {toolDisplayName}
        </code>
        {/* 2026-09-19 v2:所属步骤 chip(planSteps.toolCallIds 精确匹配,超长截断由 Tooltip 兜底) */}
        {stepLabel && (
          <Tooltip content={stepLabel}>
            <span
              className="max-w-28 shrink-0 truncate rounded-md bg-muted-soft px-1 text-size-badge text-primary/80"
              data-testid={`tool-step-${tool.id}`}
            >
              {stepLabel}
            </span>
          </Tooltip>
        )}
        {argPreview && (
          <Tooltip content={argPreview}>
            <span className="flex-1 truncate font-mono text-size-caption text-muted-foreground/70">
              {argPreview}
            </span>
          </Tooltip>
        )}
        {/* #23 撤回未执行工具卡(2026-09-13 立):cancelled 状态显示撤回徽章 */}
        {tool.status === 'cancelled' && (
          <span
            className="shrink-0 rounded-md bg-muted px-1 text-size-badge text-muted-foreground"
            data-testid={`tool-revoked-${tool.id}`}
          >
            {t('tools.revoked')}
          </span>
        )}
        {tool.durationMs !== undefined && tool.status !== 'running' && (
          <span className="shrink-0 text-size-caption tabular-nums text-muted-foreground/70">
            {formatDuration(tool.durationMs)}
          </span>
        )}
      </div></TapTarget>
      {/* 详情展开区:完整 args + result */}
      {hasDetail && (
        <div
          className="grid transition-[grid-template-rows] duration-150 ease-out"
          style={{ gridTemplateRows: expanded ? '1fr' : '0fr' }}
        >
          <div className="overflow-hidden">
            <div className="space-y-1 px-3 pb-1 pt-0.5 text-size-caption leading-relaxed">
              {Object.keys(tool.args).length > 0 && (
                <div>
                  <div className="flex items-center gap-1">
                    <span className="font-medium text-muted-foreground/60">{t('tools.args')}</span>
                    <CopyButton
                      text={formatArgsJson(tool.args)}
                      aria-label={t('tools.copyArgs')}
                      data-testid={`tool-copy-args-${tool.id}`}
                    />
                  </div>
                  <pre className="mt-0.5 max-h-24 overflow-auto whitespace-pre-wrap break-all rounded-md bg-muted-soft p-1 font-mono text-size-caption text-muted-foreground/90">
                    {truncateForDisplay(formatArgsJson(tool.args), 500, (total) =>
                      t('terminal.truncated', { total }),
                    )}
                  </pre>
                </div>
              )}
              {resultText && (
                <div>
                  <div className="flex items-center gap-1">
                    <span className="font-medium text-muted-foreground/60">
                      {t('tools.result')}
                    </span>
                    <CopyButton
                      text={resultText}
                      aria-label={t('tools.copyResult')}
                      data-testid={`tool-copy-result-${tool.id}`}
                    />
                  </div>
                  <pre
                    className={cn(
                      'mt-0.5 max-h-24 overflow-auto whitespace-pre-wrap break-all rounded-md p-1 font-mono text-size-caption',
                      tool.status === 'error'
                        ? 'bg-danger-tint text-red-500/90'
                        : 'bg-muted-soft text-muted-foreground/90',
                    )}
                  >
                    {truncateForDisplay(resultText, 500, (total) =>
                      t('terminal.truncated', { total }),
                    )}
                  </pre>
                </div>
              )}
              {tool.error && (
                <div>
                  <div className="flex items-center gap-1">
                    <span className="font-medium text-red-500/80">{t('tools.error')}</span>
                    <CopyButton
                      text={tool.error}
                      aria-label={t('tools.copyError')}
                      data-testid={`tool-copy-error-${tool.id}`}
                    />
                  </div>
                  <pre className="mt-0.5 max-h-24 overflow-auto whitespace-pre-wrap break-all rounded-md bg-danger-tint p-1 font-mono text-size-caption text-red-500/90">
                    {tool.error}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
})

type ToolStatusFilter = 'all' | 'running' | 'success' | 'error' | 'cancelled'

const STATUS_FILTER_TKEY: Record<ToolStatusFilter, string> = {
  all: 'tools.filterAll',
  running: 'tools.filterRunning',
  success: 'tools.filterSuccess',
  error: 'tools.filterError',
  // #23: cancelled(已撤回)复用 tools.revoked 文案
  cancelled: 'tools.revoked',
}

/**
 * ToolCallsSection — 工具调用折叠子区
 *
 * v8 对齐 AI 工作台:
 * - 标题带 Wrench 图标
 * - 分类颜色编码(read=蓝/search=紫/write=琥珀/exec=青)
 * - 分类图标(FileText/Search/FileEdit/Terminal)
 * - 参数预览(file_path basename / query / command)
 * - 状态 SVG 图标(Loader2/Check/X)
 *
 * v10 Phase 4.1 memo + Phase 4.3 详情展开:
 * - React.memo 包装,tools 引用稳定时跳过重渲染
 * - ToolCallItem 子组件 memo 化,单个 tool 变化不影响其他 tool
 * - 点击工具行展开完整 args + result(CSS grid 动画)
 *
 * v11: 复制按钮 + 状态过滤
 */
export const ToolCallsSection = React.memo(function ToolCallsSection({
  tools,
  planSteps,
}: ToolCallsSectionProps) {
  const t = useTranslations('ai.pane')
  // 2026-09-19 v2:所属步骤 chip 文案(chat.plan.stepOf 命名空间)
  const tPlan = useTranslations('chat.plan')
  // v9: 搜索过滤(hooks 必须在条件返回之前调用)
  const [searchQuery, setSearchQuery] = React.useState('')
  // v11: 状态过滤
  const [statusFilter, setStatusFilter] = React.useState<ToolStatusFilter>('all')

  // 2026-09-19 v2:工具 ID → 所属步骤标签(反向遍历 planSteps.toolCallIds 精确匹配;
  // 同一工具只归属第一个命中的步骤)
  const stepLabelByToolId = React.useMemo(() => {
    const m = new Map<string, string>()
    if (!planSteps || planSteps.length === 0) return m
    planSteps.forEach((step, idx) => {
      if (!step.toolCallIds || step.toolCallIds.length === 0) return
      const label = tPlan('stepOf', { index: idx + 1, step: step.step })
      for (const toolId of step.toolCallIds) {
        if (!m.has(toolId)) m.set(toolId, label)
      }
    })
    return m
  }, [planSteps, tPlan])

  const statusCounts = React.useMemo(() => {
    const counts = { all: tools.length, running: 0, success: 0, error: 0, cancelled: 0 }
    for (const tool of tools) {
      counts[tool.status]++
    }
    return counts
  }, [tools])

  const filteredTools = React.useMemo(() => {
    let result = tools
    if (statusFilter !== 'all') {
      result = result.filter((tool) => tool.status === statusFilter)
    }
    if (!searchQuery.trim()) return result
    const q = searchQuery.toLowerCase()
    return result.filter(
      (tool) =>
        tool.toolName.toLowerCase().includes(q) ||
        JSON.stringify(tool.args).toLowerCase().includes(q),
    )
  }, [tools, searchQuery, statusFilter])

  // v10: 分类计数 + 摘要用 useMemo 缓存(避免每次 render 重新计算)
  const { summary, recentTools, omittedToolCount } = React.useMemo(() => {
    if (tools.length === 0) return { summary: '', recentTools: [], omittedToolCount: 0 }
    const categoryCounts: Record<ToolCategory, number> = {
      read: 0,
      search: 0,
      write: 0,
      exec: 0,
      other: 0,
    }
    for (const tool of tools) {
      categoryCounts[categorize(tool.toolName)]++
    }
    const summaryParts: string[] = []
    for (const cat of ['read', 'search', 'write', 'exec', 'other'] as const) {
      if (categoryCounts[cat] > 0) {
        summaryParts.push(`${t(CATEGORY_TKEY[cat])} ${categoryCounts[cat]}`)
      }
    }
    // b76-13 票7:裁尾走唯一出口,omittedToolCount 是「还有 N 项」的唯一事实来源(0 时无占位)
    const { items: recentItems, omittedCount } = tailWithOmittedCount(filteredTools)
    return {
      summary: summaryParts.join(' · '),
      recentTools: recentItems,
      omittedToolCount: omittedCount,
    }
  }, [tools, filteredTools, t])

  // G-5 智能折叠(2026-09-19 立,遵循统一工程规范):执行中保持展开,全部结束后自动折叠为摘要行。
  // 用户手动展开/折叠(onOpenChange)后由用户接管;新一轮工具开始执行时重置回自动策略。
  // 注意:hooks 必须在条件早返回之前调用(React 规则)。
  const anyRunning = tools.some((tool) => tool.status === 'running')
  const [userOpenOverride, setUserOpenOverride] = React.useState<boolean | null>(null)
  React.useEffect(() => {
    if (anyRunning) setUserOpenOverride(null)
  }, [anyRunning])

  if (tools.length === 0) return null

  const autoOpen = anyRunning ? true : (userOpenOverride ?? false)

  const showStatusFilter = statusCounts.error > 0 || statusCounts.running > 0

  return (
    <FoldableSection
      title={t('tools.title')}
      count={tools.length}
      icon={Wrench}
      data-testid="tool-calls-section"
      open={autoOpen}
      onOpenChange={setUserOpenOverride}
      summary={summary || undefined}
    >
      <div className="space-y-0.5 text-label leading-relaxed">
        {summary && <div className="text-size-caption text-muted-foreground/60">{summary}</div>}
        {/* v11: 状态过滤 chips(有失败/运行中时显示) */}
        {showStatusFilter && (
          <div className="flex items-center gap-0.5" data-testid="tool-status-filter">
            {(['all', 'running', 'success', 'error', 'cancelled'] as const).map((f) => {
              const count = statusCounts[f]
              if (f !== 'all' && count === 0) return null
              return (
                <Button variant="ghost" size="auto" padX="1" padY="0.5"
                  key={f}
                  type="button"
                  onClick={() => setStatusFilter(f)}
                  aria-pressed={statusFilter === f}
                  className={'hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal ' + (cn( 'rounded-md .5 text-size-caption transition-colors', statusFilter === f ? 'bg-muted-soft text-primary' : 'text-muted-foreground/60 hover:bg-accent/40 hover:text-foreground', ))}
                  data-testid={`tool-filter-${f}`}
                >
                  {t(STATUS_FILTER_TKEY[f])} {count}
                </Button>
              )
            })}
          </div>
        )}
        {/* v9: 搜索框(工具数量>5时显示) */}
        {tools.length > 5 && (
          <SearchInput
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('tools.searchPlaceholder')}
            size="sm"
            wrapperClassName="mb-1 w-full"
            data-testid="tool-search-input"
          />
        )}
        {recentTools.map((tool) => (
          <ToolCallItem key={tool.id} tool={tool} stepLabel={stepLabelByToolId.get(tool.id)} />
        ))}
        {omittedToolCount > 0 && (
          <div className="text-size-caption text-muted-foreground/60">
            {t('tools.moreItems', { n: omittedToolCount })}
          </div>
        )}
        {searchQuery && filteredTools.length === 0 && (
          <div className="text-size-caption text-muted-foreground/60">{t('tools.noMatch')}</div>
        )}
      </div>
    </FoldableSection>
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠