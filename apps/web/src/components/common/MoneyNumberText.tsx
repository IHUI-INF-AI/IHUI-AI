// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * MoneyNumberText — 全项目金额数字动效的 Web 唯一原生实现（2026-12-24 李总定稿方案 A）。
 *
 * - 与 RN 共用 `@ihui/shared/ui/money-number-spec`：入场 0→金额约 0.8 秒缓出；
 *   金额刷新逐位纵向滚轮约 0.6 秒；
 * - 只有显式 `tone="money"`（余额/充值/奖励金额等涉钱场景）才允许金色高亮；
 *   默认 neutral 只滚数字不扫金；
 * - Web 原生渲染（不引 RN 视图层），不翻牌，系统开启「减少动态效果」直接落位。
 */
import * as React from 'react'
import {
  MONEY_NUMBER_SPEC,
  moneyNumberCanRollDigitByDigit,
  moneyNumberEaseOutCubic,
  moneyNumberHighlightEnabled,
  moneyNumberIsDigit,
  moneyNumberRollSequence,
  type MoneyNumberRollState,
  type MoneyNumberTone,
} from '@ihui/shared/ui/money-number-spec'
import { cn } from '@/lib/utils'

export interface MoneyNumberTextProps {
  /** 原始数值；undefined 表示尚未加载，显示占位符 */
  value?: number
  /** 最终值格式化 */
  format: (value: number | undefined) => string
  /** 数值滚动过程格式化 */
  formatCount: (value: number, target: number) => string
  className?: string
  /** 语义档：只有 money 才允许金色高亮；默认 neutral */
  tone?: MoneyNumberTone
  /** 启动/揭示完成后才开始入场；false 时停在 0 起跑线 */
  revealed?: boolean
  /** 兼容旧的非金额计数器：挂载直接显示终值；默认 true 按方案 A 从 0 入场 */
  enterFromZero?: boolean
}

interface DigitRollProps {
  digits: number[]
  steps: number
  direction: 1 | -1
}

function DigitRoll({ digits, steps, direction }: DigitRollProps) {
  const trackRef = React.useRef<HTMLSpanElement>(null)

  React.useEffect(() => {
    const el = trackRef.current
    if (!el || typeof el.animate !== 'function') return
    const start = direction === 1 ? 'translateY(0)' : `translateY(calc(-1 * ${steps} * 1lh))`
    const end = direction === 1 ? `translateY(calc(-1 * ${steps} * 1lh))` : 'translateY(0)'
    const animation = el.animate([{ transform: start }, { transform: end }], {
      duration: MONEY_NUMBER_SPEC.rollMs,
      easing: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
      fill: 'forwards',
    })
    return () => animation.cancel()
  }, [steps, direction])

  return (
    <span
      className="inline-block overflow-hidden align-baseline"
      style={{ height: '1lh' }}
      data-money-number-digit=""
    >
      <span ref={trackRef} className="flex flex-col" style={{ willChange: 'transform' }}>
        {digits.map((digit, index) => (
          <span
            key={`${index}-${digit}`}
            className="block text-center"
            style={{ height: '1lh', lineHeight: 'inherit' }}
          >
            {digit}
          </span>
        ))}
      </span>
    </span>
  )
}

function RollingRow({ roll }: { roll: MoneyNumberRollState }) {
  const fromChars = Array.from(roll.from)
  const toChars = Array.from(roll.to)
  return (
    <span className="inline-flex items-baseline whitespace-nowrap" data-money-number-roll="">
      {toChars.map((ch, index) => {
        const prev = fromChars[index] ?? ch
        if (prev === ch || !moneyNumberIsDigit(prev) || !moneyNumberIsDigit(ch)) {
          return <React.Fragment key={`${index}-${ch}`}>{ch}</React.Fragment>
        }
        const seq = moneyNumberRollSequence(Number(prev), Number(ch), roll.direction)
        const steps = seq.length - 1
        const digits = roll.direction === 1 ? seq : [...seq].reverse()
        return (
          <DigitRoll
            key={`${index}-${prev}-${ch}`}
            digits={digits}
            steps={steps}
            direction={roll.direction}
          />
        )
      })}
    </span>
  )
}

export function MoneyNumberText({
  value,
  format,
  formatCount,
  className,
  tone = 'neutral',
  revealed = true,
  enterFromZero = true,
}: MoneyNumberTextProps) {
  const formatRef = React.useRef(format)
  formatRef.current = format
  const formatCountRef = React.useRef(formatCount)
  formatCountRef.current = formatCount
  const highlightEnabled = moneyNumberHighlightEnabled(tone)

  const [reduceMotion, setReduceMotion] = React.useState(false)
  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReduceMotion(query.matches)
    sync()
    query.addEventListener?.('change', sync)
    return () => query.removeEventListener?.('change', sync)
  }, [])

  const [displayText, setDisplayText] = React.useState(() => {
    if (value === undefined || value <= 0) return format(value)
    return enterFromZero && revealed ? formatCount(0, value) : format(value)
  })
  const [roll, setRoll] = React.useState<MoneyNumberRollState | null>(null)
  const [highlighted, setHighlighted] = React.useState(false)
  const settledValueRef = React.useRef<number | undefined>(
    enterFromZero || value === undefined || value <= 0 ? undefined : value,
  )

  React.useEffect(() => {
    let cancelled = false
    let rafId: number | null = null
    let timerId: ReturnType<typeof setTimeout> | null = null
    let highlightTimer: ReturnType<typeof setTimeout> | null = null

    const fmt = formatRef.current
    const fmtCount = formatCountRef.current
    const clearPending = () => {
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId)
        rafId = null
      }
      if (timerId) {
        clearTimeout(timerId)
        timerId = null
      }
      if (highlightTimer) {
        clearTimeout(highlightTimer)
        highlightTimer = null
      }
    }

    const startHighlight = () => {
      if (!highlightEnabled) return
      setHighlighted(true)
      if (highlightTimer) clearTimeout(highlightTimer)
      highlightTimer = setTimeout(() => setHighlighted(false), MONEY_NUMBER_SPEC.highlightInMs)
    }

    const scheduleNext = (fn: () => void) => {
      if (typeof requestAnimationFrame === 'function') {
        rafId = requestAnimationFrame(fn)
      } else {
        timerId = setTimeout(fn, 16)
      }
    }

    const runCountUp = (from: number, to: number, duration: number, highlight: boolean) => {
      setRoll(null)
      if (highlight) startHighlight()
      const startAt = Date.now()
      const unitBasis = Math.max(from, to)
      const tick = () => {
        if (cancelled) return
        const progress = Math.min(1, (Date.now() - startAt) / duration)
        if (progress >= 1) {
          setDisplayText(fmt(to))
          settledValueRef.current = to
          return
        }
        setDisplayText(fmtCount(from + (to - from) * moneyNumberEaseOutCubic(progress), unitBasis))
        scheduleNext(tick)
      }
      setDisplayText(fmtCount(from, unitBasis))
      scheduleNext(tick)
    }

    const runRoll = (fromText: string, toText: string, direction: 1 | -1, nextValue: number) => {
      setRoll({ from: fromText, to: toText, direction })
      startHighlight()
      timerId = setTimeout(() => {
        if (cancelled) return
        setRoll(null)
        setDisplayText(toText)
        settledValueRef.current = nextValue
      }, MONEY_NUMBER_SPEC.rollMs + 30)
    }

    if (reduceMotion || value === undefined || value <= 0) {
      clearPending()
      setRoll(null)
      setHighlighted(false)
      setDisplayText(fmt(value))
      if (!reduceMotion) settledValueRef.current = value
    } else if (!revealed) {
      clearPending()
      setRoll(null)
      setDisplayText(enterFromZero ? fmtCount(0, value) : fmt(value))
    } else {
      const settled = settledValueRef.current
      if (settled === undefined) {
        if (enterFromZero) {
          runCountUp(0, value, MONEY_NUMBER_SPEC.enterMs, false)
        } else {
          setDisplayText(fmt(value))
          settledValueRef.current = value
        }
      } else if (value !== settled) {
        const fromText = fmt(settled)
        const toText = fmt(value)
        if (fromText === toText) {
          setRoll(null)
          setDisplayText(toText)
          settledValueRef.current = value
        } else if (moneyNumberCanRollDigitByDigit(fromText, toText)) {
          runRoll(fromText, toText, value > settled ? 1 : -1, value)
        } else {
          runCountUp(settled, value, MONEY_NUMBER_SPEC.rollMs, true)
        }
      }
    }

    return () => {
      cancelled = true
      clearPending()
    }
  }, [value, reduceMotion, revealed, enterFromZero, highlightEnabled])

  const highlightStyle: React.CSSProperties = highlighted
    ? {
        color: 'var(--color-master-gold)',
        transition: `color ${MONEY_NUMBER_SPEC.highlightInMs}ms ease-out`,
      }
    : { transition: `color ${MONEY_NUMBER_SPEC.highlightOutMs}ms ease-in-out` }

  return (
    <span
      className={cn('inline-block whitespace-nowrap tabular-nums', className)}
      style={highlightStyle}
      data-money-number-tone={tone}
    >
      {roll ? <RollingRow roll={roll} /> : displayText}
    </span>
  )
}
