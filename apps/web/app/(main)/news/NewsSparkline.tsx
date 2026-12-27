// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// ai-entry-exempt: 非空态：热度迷你曲线无数据时的破折号占位与无障碍标签，不是页面空态
'use client'

interface Props {
  values: readonly (number | null | undefined)[]
  width?: number
  height?: number
  className?: string
  label?: string
}

function buildSegments(values: readonly (number | null | undefined)[]) {
  const finite = values
    .map((value, index) => ({
      index,
      value: typeof value === 'number' && Number.isFinite(value) ? value : null,
    }))
    .filter((point): point is { index: number; value: number } => point.value !== null)
  if (finite.length < 2)
    return { segments: [] as Array<Array<{ x: number; y: number }>>, points: finite }
  let min = Math.min(...finite.map((p) => p.value))
  let max = Math.max(...finite.map((p) => p.value))
  if (max - min < 0.001) {
    min -= 1
    max += 1
  }
  const width = 100
  const height = 32
  const padY = 4
  const total = Math.max(values.length - 1, 1)
  const yOf = (value: number) => height - padY - ((value - min) / (max - min)) * (height - padY * 2)
  const segments: Array<Array<{ x: number; y: number }>> = []
  let current: Array<{ x: number; y: number }> = []
  values.forEach((value, index) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      if (current.length > 1) segments.push(current)
      current = []
      return
    }
    current.push({ x: (index / total) * width, y: yOf(value) })
  })
  if (current.length > 1) segments.push(current)
  return { segments, points: finite }
}

/** 热点榜迷你热度曲线（近 24h 逐小时）。纯 SVG，无第三方图表库。 */
export function NewsSparkline({ values, width = 112, height = 34, className, label }: Props) {
  const { segments } = buildSegments(values)
  if (segments.length === 0) {
    return (
      <span
        className="inline-flex items-center text-caption text-muted-foreground"
        aria-label="暂无热度曲线"
      >
        —
      </span>
    )
  }
  return (
    <svg
      viewBox="0 0 100 32"
      width={width}
      height={height}
      className={className ? `shrink-0 text-orange-500 ${className}` : 'shrink-0 text-orange-500'}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      preserveAspectRatio="none"
    >
      {segments.map((segment, idx) => (
        <polyline
          key={idx}
          points={segment.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  )
}
