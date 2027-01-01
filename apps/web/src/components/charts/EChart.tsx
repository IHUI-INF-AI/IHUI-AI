// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTheme } from 'next-themes'
import { Loading } from '@ihui/ui-react'
import type { EChartsOption } from 'echarts'
import { cn } from '@/lib/utils'
import { chartText, TYPE_STEPS, STROKE_WIDTH } from '@ihui/design-tokens'
import { IHUI_STATIC_FONT_STACK } from '@ihui/shared/design/static-html-fonts'
import {
  TOOLTIP_MOTION_DURATION_MS,
  TOOLTIP_PADDING_X_PX,
  TOOLTIP_PADDING_Y_PX,
} from '@ihui/shared/ui/tooltip-spec'

const ReactECharts = dynamic(() => import('echarts-for-react'), { ssr: false })

/**
 * ECharts 悬停提示气泡统一皮肤(与全站 Tooltip 单源同档:popover 底、强档中性描边、
 * 6px 圆角、12/6 内边距、12/16 字号行高、md 投影、200ms 统一缓动)。
 *
 * ECharts 把 tooltip 渲染在 DOM 里内联样式上,但 canvas 侧取不到计算色;
 * 这里直接写 CSS 变量(`var(--color-popover)` 等),浏览器会按当前明暗/自定义主题解析,
 * 同时保留各调用方的 trigger / formatter / axisPointer 等业务配置。
 * 额外样式写在 extraCssText 末尾:压过 ECharts 自动追加的 nearPointColor 边框、
 * 固定 0.23/1/0.32/1 缓动和默认投影。
 */
const CHART_TOOLTIP_EXTRA_CSS = [
  'border-radius: var(--radius-md)',
  'border-color: var(--color-line-container-strong)',
  'box-shadow: var(--shadow-elevation-md)',
  'font-family: inherit',
  'transition-timing-function: var(--ease-unified)',
].join('; ')

function unifyTooltipConfig<T extends Record<string, unknown>>(tooltip: T): T {
  const textStyle =
    tooltip.textStyle && typeof tooltip.textStyle === 'object'
      ? (tooltip.textStyle as Record<string, unknown>)
      : {}
  return {
    ...tooltip,
    backgroundColor: 'var(--color-popover)',
    borderColor: 'var(--color-line-container-strong)',
    borderWidth: STROKE_WIDTH.base,
    padding: [TOOLTIP_PADDING_Y_PX, TOOLTIP_PADDING_X_PX],
    confine: true,
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    shadowColor: 'transparent',
    textStyle: {
      ...textStyle,
      color: 'var(--color-popover-foreground)',
      fontFamily: IHUI_STATIC_FONT_STACK,
      fontSize: TYPE_STEPS.label.size,
      lineHeight: TYPE_STEPS.label.lineHeight,
    },
    extraCssText: CHART_TOOLTIP_EXTRA_CSS,
    transitionDuration: TOOLTIP_MOTION_DURATION_MS / 1000,
    className: 'ihui-chart-tip',
  } as T
}

/** 给已声明 tooltip 的 ECharts option 套全站统一提示气泡皮肤;未声明 tooltip 的图保持原样。 */
function applyUnifiedChartTip(option: EChartsOption): EChartsOption {
  if (option.tooltip === null || option.tooltip === undefined) return option
  if (Array.isArray(option.tooltip)) {
    return {
      ...option,
      tooltip: option.tooltip.map((item) =>
        item && typeof item === 'object'
          ? unifyTooltipConfig(item as unknown as Record<string, unknown>)
          : item,
      ),
    } as EChartsOption
  }
  if (typeof option.tooltip !== 'object') return option
  return {
    ...option,
    tooltip: unifyTooltipConfig(option.tooltip as unknown as Record<string, unknown>),
  } as EChartsOption
}

interface EChartProps {
  option: EChartsOption
  className?: string
  height?: number | string
  loading?: boolean
  /**
   * true = 走 setOption 增量合并(notMerge=false)。高频轮询的看板用它保住过渡动画:
   * 默认 notMerge 会在每次轮询时重建实例,入场动画从头重播(实测大屏每 20s 整片重画)。
   * 默认 false 保持既有调用方行为不变。
   */
  merge?: boolean
  /** 供读屏使用的图表名称:canvas 内容不可读,至少让容器有一个语义标签。 */
  ariaLabel?: string
}

export function EChart({
  option,
  className,
  height = 300,
  loading,
  merge = false,
  ariaLabel,
}: EChartProps) {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'
  const textColor = chartText(isDark)
  const wrapRef = React.useRef<HTMLDivElement>(null)

  // 工作区侧栏开合(容器查询换列)不会触发 window resize,而 echarts-for-react 只监听 window
  // ⇒ 卡片宽已变、画布仍是旧尺寸。把容器尺寸变化翻译成一次 window resize(经 rAF 合并)。
  React.useEffect(() => {
    const el = wrapRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    let raf = 0
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
    })
    ro.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [loading])

  const themedOption = React.useMemo<EChartsOption>(
    () =>
      applyUnifiedChartTip({
        backgroundColor: 'transparent',
        ...option,
        textStyle: {
          ...(isDark ? { color: textColor } : {}),
          ...(option.textStyle && typeof option.textStyle === 'object' ? option.textStyle : {}),
          fontFamily: IHUI_STATIC_FONT_STACK,
        } as EChartsOption['textStyle'],
      }),
    [option, isDark, textColor],
  )

  const heightStyle = typeof height === 'number' ? `${height}px` : height

  if (loading) {
    return (
      <div
        ref={wrapRef}
        className={cn('flex items-center justify-center text-muted-foreground', className)}
        style={{ height: heightStyle }}
      >
        <Loading iconOnly size="md" className="h-5 w-5" />
      </div>
    )
  }

  return (
    <div
      ref={wrapRef}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      className={cn('w-full', className)}
      style={{ height: heightStyle }}
    >
      <ReactECharts
        option={themedOption}
        notMerge={!merge}
        lazyUpdate
        style={{ height: '100%', width: '100%' }}
        opts={{ renderer: 'canvas' }}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
