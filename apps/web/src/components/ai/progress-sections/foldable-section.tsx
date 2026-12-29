// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { ChevronRight } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { getRelativeTimeParts } from '@/lib/format'

interface FoldableSectionProps {
  title: string
  count?: number
  /** v15: 已完成数量(0-count),用于显示完成度小条 + "3/8" 格式 */
  doneCount?: number
  defaultOpen?: boolean
  children: React.ReactNode
  icon?: React.ComponentType<{ className?: string }>
  'data-testid'?: string
  /** v11: 可访问性 — section 标题用于 aria-label */
  'aria-label'?: string
  /** Phase 20 P1-2: 头部右侧 extra 元素(用于放复制按钮等) */
  headerExtra?: React.ReactNode
  /** 2026-07-31 借鉴 折叠态摘要设计:折叠态显示当前摘要(如"正在:回答"),
   *  让折叠态也有信息密度,无需展开即可知道当前进度 */
  summary?: string
  /** 受控展开态(2026-09-19 立,D1 执行过程智能折叠):传 boolean 时为受控,
   *  展开态完全由父组件驱动(用于"执行中保持展开、完成后自动折叠");
   *  不传则走非受控(内部 state + defaultOpen)。 */
  open?: boolean
  /** 受控模式下的 toggle 回调 */
  onOpenChange?: (open: boolean) => void
}

/** FoldableSection context:支持"展开全部/折叠全部"批量控制 */
interface FoldableSectionContextValue {
  /** null=各子区独立控制 / true=强制展开 / false=强制折叠 */
  expandAll: boolean | null
  setExpandAll: (v: boolean | null) => void
}

const FoldableSectionContext = React.createContext<FoldableSectionContextValue | null>(null)

/** Provider:在父组件包裹所有 FoldableSection,提供批量展开/折叠控制 */
export function FoldableSectionProvider({
  children,
  value,
}: {
  children: React.ReactNode
  value: FoldableSectionContextValue
}) {
  return <FoldableSectionContext.Provider value={value}>{children}</FoldableSectionContext.Provider>
}

/**
 * 格式化毫秒为紧凑耗时字符串。
 *
 * 唯一实现已上收到 `@/lib/format` 的 `formatMs`（2026-12-15）：本处只保留旧名做转出，
 * 13 个消费方的 import 不用改；新代码请直接用 `formatMs`。
 */
export { formatMs as formatDuration } from '@/lib/format'

/** 格式化秒数为短时长(v15 实时计时器)— 紧凑 "12s" / "1m23s" / "1h05m" */
export function formatElapsed(totalSec: number): string {
  if (totalSec < 60) return `${totalSec.toFixed(0)}s`
  if (totalSec < 3600) {
    const m = Math.floor(totalSec / 60)
    const s = totalSec % 60
    return s > 0 ? `${m}m${s.toString().padStart(2, '0')}s` : `${m}m`
  }
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  return `${h}h${m.toString().padStart(2, '0')}m`
}

/** 格式化 ISO 时间戳为相对时间字符串(刚刚 / 5s前 / 2m前 / 1h前)v11 */
export function formatRelativeTime(
  timestamp: string,
  t: (key: string, params?: Record<string, string | number>) => string,
): string {
  const parts = getRelativeTimeParts(timestamp)
  if (!parts) return ''
  if (parts.justNow) return t('relativeTime.justNow')
  const keyByUnit = {
    second: 'relativeTime.secondsAgo',
    minute: 'relativeTime.minutesAgo',
    hour: 'relativeTime.hoursAgo',
    day: 'relativeTime.daysAgo',
  } as const
  return t(keyByUnit[parts.unit], { n: parts.value })
}

/**
 * FoldableSection — 共享折叠子区包装器(对齐 AI 工作台)
 *
 * 特征:
 * - SVG chevron 图标(ChevronRight,展开时 rotate-90)
 * - 可选标题图标(通过 icon prop 传入 lucide-react 组件)
 * - 计数徽章(右对齐,tabular-nums)
 * - 平滑背景色 hover 反馈
 * - rounded-md bg-muted/30 容器,无分割线
 *
 * 注:不 memo 化(children 是 React element,父组件每次 render 创建新引用,memo 无收益)
 */
export function FoldableSection({
  title,
  count,
  doneCount,
  defaultOpen = false,
  children,
  icon: Icon,
  'data-testid': testId,
  'aria-label': ariaLabel,
  headerExtra,
  summary,
  open: controlledOpen,
  onOpenChange,
}: FoldableSectionProps) {
  const ctx = React.useContext(FoldableSectionContext)
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen)
  // 受控模式(2026-09-19,D1 智能折叠):传 open prop 时展开态完全由父组件驱动;
  // ctx.expandAll 优先(null 时回退到受控值/内部 state)
  const baseOpen = controlledOpen ?? internalOpen
  const open = ctx?.expandAll ?? baseOpen
  const toggle = () => {
    if (controlledOpen !== undefined) {
      // 受控模式:通知父组件(用户手动展开/折叠后,父组件的自动策略让位)
      onOpenChange?.(!open)
      return
    }
    setInternalOpen((v) => !v)
    // 用户手动操作后恢复独立控制
    ctx?.setExpandAll(null)
  }

  // v15: 完成度派生(doneCount 与 count 都有且 doneCount <= count)
  const hasProgress = typeof doneCount === 'number' && typeof count === 'number' && count > 0
  const progressPct = hasProgress
    ? Math.min(100, Math.round(((doneCount as number) / (count as number)) * 100))
    : 0
  const allDone = hasProgress && (doneCount as number) >= (count as number)

  return (
    <div className="mt-1.5 rounded-md transition-colors" data-testid={testId}>
      <Button
        variant="bare"
        size="auto"
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={ariaLabel ?? title}
        data-section-header="true"
        className="flex w-full items-center gap-1.5 py-1 text-left text-body-sm font-medium text-muted-foreground/80 transition-colors hover:text-foreground/90 focus-visible:outline-none"
      >
        <ChevronRight
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-muted-foreground/50 transition-transform duration-150',
            open && 'rotate-90',
          )}
        />
        {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />}
        <span className="flex-1 min-w-0 text-left">{title}</span>
        {/* 借鉴 折叠态摘要设计:折叠态显示当前摘要,展开态隐藏(避免冗余) */}
        {summary && !open && (
          <span
            className="min-w-0 max-w-[40%] truncate text-label font-normal text-muted-foreground/50"
            data-testid={`${testId ?? 'foldable'}-summary`}
          >
            {summary}
          </span>
        )}
        {hasProgress && (
          <span
            className={cn(
              'shrink-0 tabular-nums text-label font-medium',
              allDone ? 'text-emerald-500' : 'text-primary/80',
            )}
            data-testid={`${testId ?? 'foldable'}-progress-text`}
          >
            {doneCount}/{count}
          </span>
        )}
        {headerExtra && (
          <span
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            data-testid={`${testId ?? 'foldable'}-header-extra`}
            // role="presentation" 让 a11y 规则不视为独立交互元素
            // 真正的可交互按钮(子节点)由 headerExtra 自身提供
            role="presentation"
            className="ml-0.5 flex shrink-0 items-center"
          >
            {headerExtra}
          </span>
        )}
      </Button>
      {/* v15: 完成度小条(若有 doneCount)— 全完成时 emerald,部分 primary,无 muted
          精美化(2026-07-31):圆角 + 渐变色 + 更明显的高度 */}
      {hasProgress && (
        <div
          className="mx-2 h-0.5 -mt-0.5 overflow-hidden rounded-md bg-muted/40"
          aria-hidden
          data-testid={`${testId ?? 'foldable'}-progress-bar`}
        >
          <div
            className={cn(
              'h-full rounded-md transition-all duration-300 ease-out',
              allDone ? 'bg-emerald-500/70' : 'bg-primary/60',
            )}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}
      {/* CSS grid 平滑高度动画:grid-template-rows 0fr→1fr,无 height auto 跳变 */}
      <div
        className="grid transition-[grid-template-rows] duration-150 ease-out"
        style={{ gridTemplateRows: open ? '1fr' : '0fr' }}
      >
        <div className="overflow-hidden">
          <div className="px-2 pb-1 pt-0.5">{children}</div>
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 构造详情展开切换处理器(无详情时不响应)。 */
export function makeToggleExpandHandler(
  hasDetail: boolean,
  setExpanded: (updater: (prev: boolean) => boolean) => void,
): () => void {
  return () => {
    if (hasDetail) setExpanded((v) => !v)
  }
}
