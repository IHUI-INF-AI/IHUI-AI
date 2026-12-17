// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import type { useTranslations } from 'next-intl'
import { Unplug } from 'lucide-react'

import { cn } from '@/lib/utils'
import { formatBytes, formatPercentValue } from '@/lib/format'
import type { StatusTone } from './unknown-state'
import { DATA_TZ, tzParts } from './data-time'

export type WallboardT = ReturnType<typeof useTranslations<'admin.wallboard'>>

export function fmtBytes(n: number | null | undefined): string {
  return formatBytes(n, { space: false })
}

export function fmtPct(v: number | null | undefined, digits = 2): string {
  return formatPercentValue(v, { digits })
}

export function fmtClockDigits(d: Date): string {
  // 时钟也必须走数据侧时区:值班机换个系统时区,读数就会与服务端聚合错开一整天,
  // 而画面看着完全正常(见 data-time.ts 头注)。
  const p = tzParts(d)
  return `${p.dateKey} ${p.hms}`
}

/**
 * 秒级时钟独立成件:原先父组件每秒 setState,整棵树(17 个面板 + 全部图表容器)跟着
 * 重渲染;数据年龄与「今天第几小时」只需要 5s 粒度,秒级刷新收在时钟自己身上。
 */
export function LiveClock() {
  const [now, setNow] = React.useState(() => new Date())
  React.useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="wb-num text-size-body-sm leading-tight font-semibold tabular-nums text-foreground">
      {fmtClockDigits(now)}
    </div>
  )
}

/**
 * 随语言变化的展示工具(人读文案走 t 的字面量键,数字走 locale)。
 * 每次渲染重建即可,调用点都在渲染期,不进依赖数组。
 */
export function makeFmt(locale: string, t: WallboardT) {
  return {
    fmtInt(n: number | null | undefined): string {
      if (typeof n !== 'number' || !Number.isFinite(n)) return '—'
      return Math.round(n).toLocaleString(locale)
    },
    fmtCompact(n: number | null | undefined): string {
      if (typeof n !== 'number' || !Number.isFinite(n)) return '—'
      const abs = Math.abs(n)
      if (abs >= 1e4) return new Intl.NumberFormat(locale, { notation: 'compact' }).format(n)
      return Math.round(n).toLocaleString(locale)
    },
    fmtRate(bytesPerSec: number | null | undefined): string {
      if (typeof bytesPerSec !== 'number' || !Number.isFinite(bytesPerSec)) return '—'
      return `${fmtBytes(bytesPerSec)}/s`
    },
    fmtDuration(seconds: number | null | undefined): string {
      if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return '—'
      // <60s 必须落到秒档:原实现直接落到「N分」⇒ 3 秒聚合龄显示成「0分」。
      if (seconds < 60) return t('durationSecs', { s: Math.max(0, Math.floor(seconds)) })
      const d = Math.floor(seconds / 86400)
      const h = Math.floor((seconds % 86400) / 3600)
      // 0 位不写出来:「1天0小时」「3天0小时」在运行时长/临期里读着像精度丢失。
      if (d > 0) return h > 0 ? t('durationDays', { d, h }) : t('durationDaysOnly', { d })
      const m = Math.floor((seconds % 3600) / 60)
      if (h > 0) return m > 0 ? t('durationHours', { h, m }) : t('durationHoursOnly', { h })
      return t('durationMins', { m })
    },
    fmtClock(iso: string | null | undefined): string {
      if (!iso) return '—'
      const d = new Date(iso)
      if (Number.isNaN(d.getTime())) return '—'
      return tzParts(d).hms
    },
    /** 事件流用:当天只显示时分秒,跨天补 MM-DD(否则隔夜事件看不出哪一天)。
     *  「今天」按数据侧时区判定 —— 用浏览器时区会把跨零点的隔夜事件当成本日。 */
    fmtStamp(iso: string | null | undefined): string {
      if (!iso) return '—'
      const d = new Date(iso)
      if (Number.isNaN(d.getTime())) return '—'
      const p = tzParts(d)
      if (p.dateKey === tzParts(new Date()).dateKey) return p.hms
      const md = d.toLocaleDateString(locale, {
        month: '2-digit',
        day: '2-digit',
        timeZone: DATA_TZ,
      })
      return `${md} ${p.hms}`
    },
    fmtAgo(iso: string | null | undefined): string {
      if (!iso) return '—'
      const ts = new Date(iso).getTime()
      if (Number.isNaN(ts)) return '—'
      const diff = Date.now() - ts
      if (diff < 60_000) return t('agoSecs', { n: Math.max(1, Math.floor(diff / 1000)) })
      if (diff < 3_600_000) return t('agoMins', { n: Math.floor(diff / 60_000) })
      if (diff < 86_400_000) return t('agoHours', { n: Math.floor(diff / 3_600_000) })
      return t('agoDays', { n: Math.floor(diff / 86_400_000) })
    },
  }
}

// ===================== 迷你 UI 构件(切角面板/状态点/迷你条) =====================

export function Panel({
  title,
  icon,
  right,
  className,
  bodyClassName,
  children,
}: {
  title: string
  icon?: React.ReactNode
  right?: React.ReactNode
  className?: string
  bodyClassName?: string
  children: React.ReactNode
}) {
  return (
    <section
      className={cn(
        'ui-lift wb-panel relative flex min-h-0 flex-col rounded-xl border border-stroke-default bg-card',
        className,
      )}
    >
      <header className="flex shrink-0 items-center gap-2 px-3 pt-2 pb-1">
        {/* 豁免类别:大屏面板标题色条的状态灯效果光(取 --color-info 同色 8px 扩散,非层级投影) */}
        <span className="h-3 w-[3px] rounded-xs bg-info shadow-[0_0_8px_color-mix(in_srgb,var(--color-info)_80%,transparent)]" />
        {icon ? <span className="text-info-text/70">{icon}</span> : null}
        <h2 className="wb-display text-size-body-sm font-semibold tracking-[0.18em] text-foreground uppercase">
          {title}
        </h2>
        <div className="ml-auto flex items-center gap-2">{right}</div>
      </header>
      <div className={cn('min-h-0 flex-1 overflow-hidden p-3', bodyClassName)}>{children}</div>
    </section>
  )
}

export function Dot({ tone }: { tone: StatusTone | 'idle' }) {
  const color =
    tone === 'ok'
      ? 'bg-success shadow-[0_0_6px_color-mix(in_srgb,var(--color-success)_90%,transparent)]' // 豁免类别:大屏状态点灯的 success 取色效果光,非层级投影
      : tone === 'warn'
        ? 'bg-warning shadow-[0_0_6px_color-mix(in_srgb,var(--color-warning)_90%,transparent)]' // 豁免类别:大屏状态点灯的 warning 取色效果光,非层级投影
        : tone === 'bad'
          ? 'bg-destructive shadow-[0_0_6px_color-mix(in_srgb,var(--color-destructive)_90%,transparent)]' // 豁免类别:大屏状态点灯的 destructive 取色效果光,非层级投影
          : tone === 'unknown'
            ? 'bg-muted-foreground/60'
            : 'bg-muted-foreground'
  return <span className={cn('inline-block h-1.5 w-1.5 rounded-full', color)} />
}

/** 数据源状态三态:未到数(undefined)必须落灰,不得默认染红(§0.3 未判定不冒充故障)。 */
export function sourceTone(state: string | undefined): StatusTone | 'idle' {
  return state === 'up' ? 'ok' : state === 'down' ? 'bad' : 'unknown'
}

export function MiniBar({ pct, tone }: { pct: number; tone?: 'ok' | 'warn' | 'bad' }) {
  const t = tone ?? (pct >= 90 ? 'bad' : pct >= 70 ? 'warn' : 'ok')
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-xs bg-muted">
      <div
        className={cn(
          'h-full rounded-xs transition-[width] duration-700',
          t === 'bad'
            ? 'bg-gradient-to-r from-destructive to-warning'
            : t === 'warn'
              ? 'bg-gradient-to-r from-warning to-warning/70'
              : 'bg-gradient-to-r from-info to-success',
        )}
        style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
      />
    </div>
  )
}

export function StatCell({
  label,
  value,
  unit,
  tone,
  hint,
}: {
  label: string
  value: string
  unit?: string
  tone?: StatusTone | 'accent'
  /** 第二行小字:解释读数口径(如"其中仍可选中 2"),不参与配色判定 */
  hint?: string
}) {
  return (
    <div className="rounded-lg border border-stroke-default bg-muted/60 px-2.5 py-2">
      <div className="text-size-badge tracking-[0.12em] text-muted-foreground">{label}</div>
      <div
        className={cn(
          'wb-num whitespace-nowrap mt-0.5 text-size-subtitle leading-tight font-semibold',
          tone === 'bad'
            ? 'text-danger-text'
            : tone === 'warn'
              ? 'text-warning-text'
              : tone === 'accent'
                ? 'text-info-text'
                : tone === 'unknown'
                  ? 'text-muted-foreground'
                  : 'text-foreground',
        )}
      >
        {value}
        {unit ? (
          <span className="ml-0.5 text-size-caption text-muted-foreground">{unit}</span>
        ) : null}
      </div>
      {hint ? (
        <div className="mt-0.5 text-size-badge leading-tight text-muted-foreground">{hint}</div>
      ) : null}
    </div>
  )
}

/**
 * 面板内的「标签 + 读数」一行。label 与 value 必须是同一父节点下的纯文本元素 ——
 * 面板测试按 `parentElement.textContent` 逐行断言(如「新访客28」),中间不能夹包装层。
 * `note` 是行内状态标记(如「今日静默」),不参与读数。
 */
export function MeterRow({
  label,
  value,
  note,
  tone,
}: {
  label: string
  /** 复合读数(如 `4,200 / 300`)请拆成多个元素传进来:面板测试按**精确文本**取单个数字 */
  value: React.ReactNode
  note?: string
  tone?: StatusTone
}) {
  return (
    <div className="flex items-center gap-1.5 rounded-md bg-muted/50 px-2 py-1">
      <span className="min-w-0 truncate text-size-badge text-foreground">{label}</span>
      {note ? <span className="shrink-0 text-size-badge text-muted-foreground">{note}</span> : null}
      <span
        className={cn(
          'wb-num ml-auto shrink-0 text-size-badge',
          tone === 'bad'
            ? 'text-danger-text'
            : tone === 'warn'
              ? 'text-warning-text'
              : 'text-info-text',
        )}
      >
        {value}
      </span>
    </div>
  )
}

/**
 * 页面排行里的端前缀(四端同表):web 写裸路径,RN/小程序/插件按埋点前缀拆出来单独着色 ——
 * 否则「这个页面是谁在用」在大屏上读不出来。
 */
export function platformPrefixOf(url: string): {
  prefix: string | null
  rest: string
  tone: string
} {
  if (url.startsWith('/rn/')) return { prefix: '/rn/', rest: url.slice(4), tone: 'text-violet-400' }
  if (url.startsWith('/mp/')) return { prefix: '/mp/', rest: url.slice(4), tone: 'text-amber-400' }
  if (url.startsWith('/ex/'))
    return { prefix: '/ex/', rest: url.slice(4), tone: 'text-emerald-400' }
  return { prefix: null, rest: url, tone: '' }
}

/** 图表空数据占位(数据源无样本/未启用时盖在画布上,避免「空白=坏了」的误读)。 */
export function ChartEmpty({ text }: { text: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <span className="rounded-md border border-stroke-default bg-card px-2.5 py-1 text-size-badge text-muted-foreground">
        {text}
      </span>
    </div>
  )
}

/** 未知态唯一展示原语:暗色「—」+ Unplug 字形 + 不可达注记。 */
export function SourceGap({ text, className }: { text: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-size-badge text-muted-foreground',
        className,
      )}
    >
      <span className="wb-num leading-none">—</span>
      <Unplug className="h-3 w-3 shrink-0 opacity-70" />
      <span className="leading-none">{text}</span>
    </span>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
