// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'

/** 能力评分五维数据（0-100） */
interface CapabilityScores {
  coding: number
  math: number
  reasoning: number
  creative: number
  chinese: number
}

interface CapabilityMatrixSeries {
  id: string
  label?: string
  color?: string
  capabilities: CapabilityScores
}

interface RadarProps {
  capabilities: CapabilityScores
  size?: number
}

interface MatrixProps {
  series: CapabilityMatrixSeries[]
  size?: number
}

const RADAR_LABELS = [
  { key: 'coding', labelKey: 'coding' },
  { key: 'math', labelKey: 'math' },
  { key: 'reasoning', labelKey: 'reasoning' },
  { key: 'creative', labelKey: 'creative' },
  { key: 'chinese', labelKey: 'chinese' },
] as const

const BAR_GRADIENT = 'linear-gradient(90deg, #0e7490 0%, #22d3ee 42%, #6366f1 76%, #c084fc 100%)'
const CORNER_COLOR = '1px solid rgba(103,232,249,0.55)'
// 豁免类别：雷达图刻度装饰渐变,非结构面背景
const TICK_BACKGROUND = 'linear-gradient(90deg, transparent 0 92%, rgba(5,11,22,0.9) 92% 100%)'

function clampScore(value: number): number {
  const n = Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.max(0, Math.min(100, n))
}

function formatScore(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

/** 五维能力 HUD 矩阵：单模型展示总评分与五条发光能级，多模型时按维度对比 */
export function CapabilityMatrix({ series, size }: MatrixProps) {
  const t = useTranslations('aiNews.capabilityRadar')
  const items = series.filter((item) => item.capabilities)
  const primary = items[0]
  if (!primary) return null

  const isMulti = items.length > 1
  const primaryScores = RADAR_LABELS.map((label) => clampScore(primary.capabilities[label.key]))
  const average =
    Math.round((primaryScores.reduce((sum, score) => sum + score, 0) / RADAR_LABELS.length) * 10) /
    10
  const maxScore = Math.max(...primaryScores)
  const ariaLabel = items
    .map((item) => {
      const prefix = item.label ? `${item.label} ` : ''
      const values = RADAR_LABELS.map(
        (label) => `${t(label.labelKey)} ${formatScore(clampScore(item.capabilities[label.key]))}`,
      ).join(', ')
      return `${prefix}${values}`.trim()
    })
    .join('; ')

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="relative w-full overflow-hidden rounded-xl p-4 text-slate-100"
      style={{
        maxWidth: size,
        backgroundColor: '#050b16',
        backgroundImage: [
          'radial-gradient(circle at 12% -10%, rgba(34,211,238,0.24), transparent 42%)',
          'radial-gradient(circle at 95% 110%, rgba(139,92,246,0.24), transparent 45%)',
          'linear-gradient(rgba(125,211,252,0.065) 1px, transparent 1px)',
          'linear-gradient(90deg, rgba(125,211,252,0.065) 1px, transparent 1px)',
        ].join(','),
        backgroundSize: '100% 100%, 100% 100%, 22px 22px, 22px 22px',
        // 豁免类别：能力雷达主卡内描边与青紫外发光，非层级投影
        boxShadow: 'inset 0 0 0 1px rgba(103,232,249,0.16), 0 18px 42px -28px rgba(34,211,238,0.7)',
      }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute left-2 top-2 h-3 w-3"
        style={{ borderLeft: CORNER_COLOR, borderTop: CORNER_COLOR }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute right-2 top-2 h-3 w-3"
        style={{ borderRight: CORNER_COLOR, borderTop: CORNER_COLOR }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-2 left-2 h-3 w-3"
        style={{ borderBottom: CORNER_COLOR, borderLeft: CORNER_COLOR }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-2 right-2 h-3 w-3"
        style={{ borderBottom: CORNER_COLOR, borderRight: CORNER_COLOR }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{
          background: 'linear-gradient(90deg, transparent, rgba(34,211,238,0.7), transparent)',
        }}
      />

      <div className="relative flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="relative flex h-2 w-2 shrink-0 items-center justify-center" aria-hidden>
            <span className="absolute h-2 w-2 rounded-full bg-cyan-400/60 motion-safe:animate-ping" />
            {/* 豁免类别：能力矩阵状态点青色效果光(非层级投影) */}
            <span className="relative h-1 w-1 rounded-full bg-cyan-200 shadow-[0_0_8px_2px_rgba(34,211,238,0.8)]" />
          </span>
          <span className="truncate text-size-badge font-medium tracking-wide text-cyan-100/85">
            {t('matrixLabel')}
          </span>
        </div>
        <span className="shrink-0 font-mono text-size-badge tabular-nums text-slate-500">
          0—100
        </span>
      </div>

      {!isMulti ? (
        <>
          <div className="relative mt-3 flex items-end justify-between gap-3">
            <div>
              <div className="text-size-badge text-slate-400">{t('overall')}</div>
              <div className="mt-0.5 flex items-baseline gap-1 font-mono">
                <span className="text-title-2 font-semibold tracking-tight tabular-nums text-white">
                  {formatScore(average)}
                </span>
                <span className="text-size-badge text-cyan-300/70">/ 100</span>
              </div>
            </div>
            <div className="flex h-9 items-end gap-1" aria-hidden>
              {primaryScores.map((score, index) => (
                <span
                  key={RADAR_LABELS[index]?.key ?? index}
                  className="w-1 rounded-xs"
                  style={{
                    height: `${Math.max(6, (score / 100) * 36)}px`,
                    background: BAR_GRADIENT,
                    opacity: score === maxScore ? 1 : 0.5,
                    // 豁免类别：能力评分条峰值青色效果光，非层级投影
                    boxShadow:
                      score === maxScore
                        ? '0 0 8px color-mix(in srgb, #22d3ee 65%, transparent)'
                        : undefined,
                  }}
                />
              ))}
            </div>
          </div>

          <div className="relative mt-3.5 space-y-3">
            {RADAR_LABELS.map((label, index) => {
              const score = primaryScores[index] ?? 0
              const isPeak = score === maxScore
              return (
                <div key={label.key}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono text-size-badge tabular-nums text-cyan-300/45">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="truncate text-size-badge font-medium text-slate-200">
                        {t(label.labelKey)}
                      </span>
                      {/* 豁免类别：能力峰值点青色效果光(非层级投影) */}
                      {isPeak ? (
                        <span
                          aria-hidden
                          className="h-1 w-1 shrink-0 rotate-45 bg-cyan-300 shadow-[0_0_6px_1px_rgba(34,211,238,0.8)]"
                        />
                      ) : null}
                    </div>
                    <span
                      className={`font-mono text-label font-semibold tabular-nums ${
                        isPeak ? 'text-cyan-100' : 'text-white'
                      }`}
                    >
                      {formatScore(score)}
                    </span>
                  </div>
                  <div className="relative mt-1.5 h-1.5 rounded-md bg-white/10">
                    <div
                      className="absolute inset-y-0 left-0 overflow-hidden rounded-md"
                      style={{
                        width: `${score}%`,
                        background: BAR_GRADIENT,
                        // 豁免类别：能力评分条青色效果光，非层级投影
                        boxShadow: '0 0 10px color-mix(in srgb, #22d3ee 45%, transparent)',
                      }}
                    />
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-0 rounded-md opacity-70"
                      style={{ backgroundImage: TICK_BACKGROUND, backgroundSize: '10% 100%' }}
                    />
                    <span
                      aria-hidden
                      className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-cyan-100"
                      style={{
                        left: `${score}%`,
                        // 豁免类别：能力评分峰值菱形标记效果光，非层级投影
                        boxShadow: '0 0 8px 2px color-mix(in srgb, #22d3ee 85%, transparent)',
                      }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </>
      ) : (
        <div className="relative mt-3.5 space-y-3">
          {RADAR_LABELS.map((label) => (
            <div key={label.key}>
              <div className="text-size-badge font-medium text-slate-200">{t(label.labelKey)}</div>
              <div className="mt-1.5 space-y-1.5">
                {items.map((item) => {
                  const score = clampScore(item.capabilities[label.key])
                  const color = item.color ?? '#38bdf8'
                  return (
                    <div key={item.id} className="flex items-center gap-2">
                      <div className="relative h-1 flex-1 rounded-md bg-white/10">
                        <div
                          className="absolute inset-y-0 left-0 overflow-hidden rounded-md"
                          style={{
                            width: `${score}%`,
                            background: color,
                            // 豁免类别：能力明细评分条彩色效果光，非层级投影
                            boxShadow: `0 0 8px color-mix(in srgb, ${color} 65%, transparent)`,
                          }}
                        />
                      </div>
                      <span className="w-6 shrink-0 text-right font-mono text-size-badge tabular-nums text-slate-200">
                        {formatScore(score)}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="relative mt-3.5 flex items-center justify-between gap-2 font-mono text-size-badge tabular-nums text-slate-500">
        <span>5D · 0—100</span>
        <span className="flex items-center gap-1" aria-hidden>
          {Array.from({ length: 5 }).map((_, index) => (
            <span
              key={index}
              className="h-1 w-2.5 rounded-xs"
              style={{
                backgroundColor:
                  index < Math.round(average / 20)
                    ? 'rgba(103,232,249,0.65)'
                    : 'rgba(148,163,184,0.25)',
              }}
            />
          ))}
        </span>
      </div>
    </div>
  )
}

/** 单模型能力矩阵（兼容旧调用：CapabilityRadar） */
export function CapabilityRadar({ capabilities, size = 200 }: RadarProps) {
  return <CapabilityMatrix series={[{ id: 'self', capabilities }]} size={size} />
}
