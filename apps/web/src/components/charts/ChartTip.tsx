// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌‌​​‌‍​‌‌​‌‍‌‌​​‌‍‍‌​‌​​​‌‍‍‌‌‌​​‌‍‍‌​​‌‌​‌‍​‌​‌‌‌​‍​‌​​‌​‌​‍‍​‌‌​​‌​‍​‌‌​‌​‌‍‌‌​‌‌​‌‍‍​‌​‌‌​‍‍​​‌‌​‌‍‍​​‌‌​‌​‍‍​​‌​‌‌‌‍​​‌‌‌‌​‍‌‌‌​‌‌‍‌‌‌‌​​‍​​‌​‌‌‍‍​‌‌​‌​‌‍​‌​‌‌​‌‍‌‌​‌​​​​‍​​​‌​‌‍​‌‌​‌‌‌‍​‌​​‌‌​‍‌‌​​‌‍​‌​‌‌‍​‌​​‌‌​‍‌‌​​‌‌‍​​‌​‌‌​‍​​‌​​‌‌‍​‌‌​​‌‌‍‌​‍​​‌‌​‌‍​‌‌‍​​‌‌‍​​‌‌​‌‍​‍‌​​​‌‍​‍‌‌​​‌‍​‌​​‌​‌‍​‌‌​​‌​‍‌‌‌​‌​‍⁠
'use client'

import * as React from 'react'
import { Tooltip as RechartsTooltip } from 'recharts'
import { cn } from '@/lib/utils'
import { useWorkspacePopperBoundary } from '@ihui/ui-react'
import { TOOLTIP_MOTION_CLASS, TOOLTIP_SURFACE_CLASS } from '@ihui/ui-react/tooltip'
import { TOOLTIP_MOTION_DURATION_MS } from '@ihui/shared/ui/tooltip-spec'

type RechartsTooltipProps = React.ComponentProps<typeof RechartsTooltip>
type RechartsTipPayloadItem = NonNullable<RechartsTooltipProps['payload']>[number]

/** 与全站 `--ease-unified` 同值的缓动:Recharts 类型只列了关键字,运行时原样写进内联 transition。 */
const UNIFIED_ANIMATION_EASING =
  'cubic-bezier(0.65, 0, 0.35, 1)' as RechartsTooltipProps['animationEasing']

/**
 * Recharts 图表悬停提示气泡统一薄壳。
 *
 * 不复用 Recharts 默认内容:默认内容是白底灰边、黄字/彩字、400ms 动画,与全站 Tooltip 表面/动效不一致。
 * 这里把 Recharts 传入的 active/label/payload 渲染成与 `packages/ui-react/src/components/tooltip.tsx`
 * 完全相同的统一表面(TOOLTIP_SURFACE_CLASS)与统一入场动效(TOOLTIP_MOTION_CLASS:
 * 200ms、--ease-unified、淡入 + 95%→100% + 4px 上滑),每次悬停重新挂载即重播。
 * ECharts 侧由 `EChart.tsx` 的 `applyUnifiedChartTip` 套同一套规格;全项目图表提示只此一条口径。
 */
function ChartTipContent({
  active,
  payload,
  label,
  labelFormatter,
  formatter,
  itemSorter,
}: RechartsTooltipProps) {
  const boundary = useWorkspacePopperBoundary()
  const boundaryWidth = boundary ? boundary.getBoundingClientRect().width : 0
  const maxWidth =
    boundaryWidth > 0 ? Math.min(384, Math.max(160, Math.floor(boundaryWidth - 16))) : undefined
  if (!active || !payload || payload.length === 0) return null

  const items = itemSorter
    ? [...payload].sort((a, b) => {
        const left = itemSorter(a)
        const right = itemSorter(b)
        if (left === right) return 0
        return left > right ? 1 : -1
      })
    : payload

  const hasLabel = label !== undefined && label !== null && label !== ''
  const finalLabel =
    hasLabel && labelFormatter ? labelFormatter(label, payload) : (label as React.ReactNode)

  const rows = items.map((entry: RechartsTipPayloadItem, index: number) => {
    if (entry.type === 'none' || entry.hide) return null
    let finalName: React.ReactNode = entry.name
    let finalValue: React.ReactNode = entry.value
    const entryFormatter = entry.formatter ?? formatter
    if (
      entryFormatter &&
      entry.value !== undefined &&
      entry.value !== null &&
      entry.name !== undefined &&
      entry.name !== null
    ) {
      const formatted = entryFormatter(entry.value, entry.name, entry, index, payload)
      if (Array.isArray(formatted)) {
        finalValue = formatted[0] as React.ReactNode
        finalName = formatted[1] as React.ReactNode
      } else {
        finalValue = formatted as React.ReactNode
      }
    }
    if (
      (finalName === null || finalName === undefined) &&
      (finalValue === null || finalValue === undefined)
    ) {
      return null
    }
    return (
      <div
        key={`${String(entry.dataKey ?? entry.name ?? 'item')}-${index}`}
        className="flex items-center gap-1.5"
      >
        {entry.color ? (
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 shrink-0 rounded-md"
            style={{ backgroundColor: entry.color }}
          />
        ) : null}
        {finalName !== null && finalName !== undefined ? (
          <span className="text-popover-foreground/70">{finalName}</span>
        ) : null}
        {finalValue !== null && finalValue !== undefined ? (
          <span className="font-medium tabular-nums">
            {finalValue}
            {entry.unit}
          </span>
        ) : null}
      </div>
    )
  })

  return (
    <div
      role="tooltip"
      style={maxWidth ? { maxWidth } : undefined}
      className={cn(
        'pointer-events-none w-max max-w-[min(24rem,calc(100vw-2rem))] break-words',
        TOOLTIP_SURFACE_CLASS,
        TOOLTIP_MOTION_CLASS,
        'slide-in-from-bottom-1',
      )}
    >
      {hasLabel ? <div className="mb-0.5 font-medium">{finalLabel}</div> : null}
      {rows}
    </div>
  )
}

type ChartTipProps = RechartsTooltipProps

export function ChartTip({ cursor, content, ...props }: ChartTipProps) {
  return (
    <RechartsTooltip
      {...props}
      animationDuration={TOOLTIP_MOTION_DURATION_MS}
      animationEasing={UNIFIED_ANIMATION_EASING}
      cursor={cursor ?? { fill: 'var(--color-line-divider)' }}
      content={
        content ?? ((tipProps) => <ChartTipContent {...(tipProps as RechartsTooltipProps)} />)
      }
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌‌​​‌‍​‌‌​‌‍‌‌​​‌‍‍‌​‌​​​‌‍‍‌‌‌​​‌‍‍‌​​‌‌​‌‍​‌​‌‌‌​‍​‌​​‌​‌​‍‍​‌‌​​‌​‍​‌‌​‌​‌‍‌‌​‌‌​‌‍‍​‌​‌‌​‍‍​​‌‌​‌‍‍​​‌‌​‌​‍‍​​‌​‌‌‌‍​​‌‌‌‌​‍‌‌‌​‌‌‍‌‌‌‌​​‍​​‌​‌‌‍‍​‌‌​‌​‌‍​‌​‌‌​‌‍‌‌​‌​​​​‍​​​‌​‌‍​‌‌​‌‌‌‍​‌​​‌‌​‍‌‌​​‌‍​‌​‌‌‍​‌​​‌‌​‍‌‌​​‌‌‍​​‌​‌‌​‍​​‌​​‌‌‍​‌‌​​‌‌‍‌​‍​​‌‌​‌‍​‌‌‍​​‌‌‍​​‌‌​‌‍​‍‌​​​‌‍​‍‌‌​​‌‍​‌​​‌​‌‍​‌‌​​‌​‍‌‌‌​‌​‍⁠
