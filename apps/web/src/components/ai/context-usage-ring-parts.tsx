// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { type BudgetEvent } from '@ihui/api-client'
import { formatTokenCount, formatContextWindow } from '@/lib/model-context-capacity'
import {
  LABEL_SENTINELS,
  type AttributionDetail,
  type AttributionKey,
  type AttributionMessage,
} from '@ihui/shared/utils/context-attribution'
import type { SegmentLabelKey } from '@ihui/types'

// ============================================================================
// 圆环尺寸常量
// ============================================================================

/** 标题栏小圆环(trigger):24x24 viewBox,stroke=2.5 */
export const TRIGGER_SIZE = 24
export const TRIGGER_STROKE = 2.5

/** 弹窗内大圆环:80x80 viewBox,stroke=6 */
export const PANEL_SIZE = 80
export const PANEL_STROKE = 6

// ============================================================================
// 使用率分级 → 颜色
// ============================================================================

export type UsageLevel = 'low' | 'medium' | 'high' | 'critical'

export interface UsageStyle {
  /** Tailwind stroke 类(SVG stroke 用 currentColor,容器 text-* 控制颜色) */
  text: string
  bg: string
  label: 'lowUsage' | 'mediumUsage' | 'highUsage' | 'criticalUsage'
}

export const USAGE_STYLES: Record<UsageLevel, UsageStyle> = {
  low: { text: 'text-emerald-500', bg: 'bg-emerald-500/10', label: 'lowUsage' },
  medium: { text: 'text-amber-500', bg: 'bg-amber-500/10', label: 'mediumUsage' },
  high: { text: 'text-orange-500', bg: 'bg-orange-500/10', label: 'highUsage' },
  critical: { text: 'text-red-500', bg: 'bg-red-500/10', label: 'criticalUsage' },
}

export function getUsageLevel(ratio: number): UsageLevel {
  if (ratio >= 0.95) return 'critical'
  if (ratio >= 0.8) return 'high'
  if (ratio >= 0.5) return 'medium'
  return 'low'
}

export const USAGE_RANK: Record<UsageLevel, number> = { low: 0, medium: 1, high: 2, critical: 3 }

/**
 * B 节(2026-09-30):今日额度档位并入 trigger 环色档 —— 预算条被折叠进
 * InputStatusSlot(+N)后,底栏仍由小圆环保留一个醒目的额度警示通道。
 * 档位**只升不降**:环色的语义是"当前最需要警惕的事",额度将尽与窗口将满
 * 同属一档警示,不允许高占用被低档预算色拉回来;warning 至少顶到 amber
 * (USAGE_STYLES.medium,与 ContextBudgetBar 的 warning 档同族),critical 一律 red。
 * 数字/进度/读屏口径不变 —— 它们仍只反映窗口占用。
 */
export function mergeBudgetLevel(usage: UsageLevel, budget: BudgetEvent | null): UsageLevel {
  if (!budget) return usage
  if (budget.level === 'critical') return 'critical'
  return USAGE_RANK[usage] >= USAGE_RANK.medium ? usage : 'medium'
}

// ============================================================================
// 上下文占用归因分解(按构成来源,而非只报总量)
// ============================================================================

/**
 * 七档构成来源 → 占比色 + 词表键。
 *
 * 词表键一律是 `chat.contextUsage` 下的静态字面量(守门要求 useTranslations 的
 * 命名空间/键可静态解析),所以这里显式列出联合类型而不是拼字符串。
 *
 * 档位联合类型单源见 @ihui/types(context-usage.ts);本端把裸键名交给
 * `useTranslations('chat.contextUsage')`,命名空间在调用点,不做字符串拼接。
 */
export const SEGMENT_META: Record<
  AttributionKey,
  { colorClass: string; labelKey: SegmentLabelKey }
> = {
  system: { colorClass: 'bg-sky-500', labelKey: 'segSystem' },
  toolSchema: { colorClass: 'bg-amber-500', labelKey: 'segToolSchema' },
  skill: { colorClass: 'bg-fuchsia-500', labelKey: 'segSkill' },
  roleUser: { colorClass: 'bg-emerald-500', labelKey: 'segRoleUser' },
  roleAssistant: { colorClass: 'bg-teal-500', labelKey: 'segRoleAssistant' },
  roleToolCall: { colorClass: 'bg-orange-500', labelKey: 'segRoleToolCall' },
  roleToolResult: { colorClass: 'bg-violet-500', labelKey: 'segRoleToolResult' },
}

/** 工具结果体落盘形态不一(字符串 / 对象 / 尚未回传),统一成文本再交给归因引擎 */
export function resultTextOf(result: unknown): string | undefined {
  if (result === undefined || result === null) return undefined
  if (typeof result === 'string') return result
  try {
    return JSON.stringify(result) ?? undefined
  } catch {
    return undefined
  }
}

/** store 的 ChatMessage → 归因引擎入参(只取归因需要的字段,避免耦合) */
export function toAttributionMessages(
  messages: Array<{
    role: string
    content: string
    error?: boolean
    toolCalls?: Array<{
      toolName?: string
      args?: Record<string, unknown>
      /** 成功结果体:类型是 unknown,归因引擎只吃文本,故在下方字符串化 */
      result?: unknown
      /** 失败原因(与成功结果体互斥落盘) */
      error?: string
    }>
  }>,
): AttributionMessage[] {
  return messages.map((m) => ({
    role: m.role,
    content: m.content ?? '',
    error: m.error,
    toolCalls: m.toolCalls?.map((tc) => ({
      toolName: tc.toolName,
      args: tc.args,
      // 成功结果体**必须**计入占用:一次 read_file 动辄几十 KB,是窗口里最大的一块。
      // 此前只把 error 传下去 ⇒ 成功的结果被算成 0,恰好把最该看见的东西藏掉。
      result: resultTextOf(tc.result),
      // 工具结果体挂在 error 上时(失败态)同样要计入占用,否则失败被隐形
      error: tc.error,
    })),
  }))
}

/**
 * 明细行的可读文本。
 *
 * 优先级:哨兵键 → 词表;正文类明细 → **尾部**摘录(头部往往是他粘贴的正文
 * 或滚了半屏的日志,结尾才是这一条真正的信息量:提问、失败原因);
 * 名字类明细(工具名 / 技能名)无尾部 ⇒ 回退 label。
 */
export function useDetailLabelTranslator() {
  const t = useTranslations('chat.contextUsage')
  return React.useCallback(
    (detail: AttributionDetail): string => {
      if (detail.label === LABEL_SENTINELS.systemPrompt) return t('segSystemPrompt')
      if (detail.label === LABEL_SENTINELS.unnamed) return t('unnamedItem')
      const preview = detail.tailPreview ?? detail.label
      if (detail.kind === 'result') return `${preview || t('unnamedItem')} · ${t('resultSuffix')}`
      return preview || t('unnamedItem')
    },
    [t],
  )
}

/** 小圆环与大圆环共用的 SVG 环形进度盘：尺寸、线宽、颜色与中心字号由调用方给定。 */
function UsageRingGauge({
  ratio,
  size,
  strokeWidth,
  colorClass,
  fontSize,
  suffix = '',
  trackOpacityClass,
  ariaHidden,
}: {
  ratio: number
  size: number
  strokeWidth: number
  colorClass: string
  fontSize: number
  suffix?: string
  trackOpacityClass: string
  ariaHidden?: boolean
}) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const progressRatio = Math.min(ratio, 1)
  const offset = circumference * (1 - progressRatio)
  const percent = Math.round(ratio * 100)

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={colorClass}
      aria-hidden={ariaHidden}
    >
      {/* 背景圆环 */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        className={trackOpacityClass}
      />
      {/* 进度圆环：从顶部 12 点位置开始，顺时针填充 */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className="transition-[stroke-dashoffset] duration-500 ease-out"
      />
      {/* 中心百分比：SVG text + dominantBaseline=central 像素级精确居中 */}
      <text
        x={size / 2}
        y={size / 2}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={fontSize}
        fontWeight="600"
        className="fill-foreground"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {percent}
        {suffix}
      </text>
    </svg>
  )
}

// ============================================================================
// 小圆环 trigger
// ============================================================================

export interface TriggerRingProps {
  ratio: number
  usedTokens: number
  maxTokens: number
  /** 环色档位(窗口占用档与预算档合并,见 mergeBudgetLevel);数字与进度仍只反映窗口占用 */
  level: UsageLevel
}

export function TriggerRing({ ratio, usedTokens, maxTokens, level }: TriggerRingProps) {
  const t = useTranslations('chat.contextUsage')
  const style = USAGE_STYLES[level]
  const percent = Math.round(ratio * 100)

  return (
    <span className="relative inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-accent">
      <UsageRingGauge
        ratio={ratio}
        size={TRIGGER_SIZE}
        strokeWidth={TRIGGER_STROKE}
        colorClass={style.text}
        fontSize={8}
        trackOpacityClass="opacity-20"
        ariaHidden
      />
      {/* 口径:环中心只有一个数字,数值含义(占窗口多少、分子分母分别是什么)
          由这段仅供读屏/文本读取的说明承载。此前这里写的是裸 "used / max",
          既没有百分比口径,也没有单位 —— 等于把口径藏在一个最不被读到的位置。 */}
      <span className="sr-only">
        {t('ringBasis', {
          percent: String(percent),
          used: formatTokenCount(usedTokens),
          max: formatContextWindow(maxTokens),
        })}
      </span>
    </span>
  )
}

// ============================================================================
// 大圆环(弹窗内)
// ============================================================================

export interface PanelRingProps {
  ratio: number
  usedTokens: number
  maxTokens: number
}

export function PanelRing({ ratio, usedTokens, maxTokens }: PanelRingProps) {
  const t = useTranslations('chat.contextUsage')
  const level = getUsageLevel(ratio)
  const style = USAGE_STYLES[level]

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative inline-flex items-center justify-center">
        <UsageRingGauge
          ratio={ratio}
          size={PANEL_SIZE}
          strokeWidth={PANEL_STROKE}
          colorClass={style.text}
          fontSize={16}
          suffix="%"
          trackOpacityClass="opacity-15"
        />
      </div>
      <span
        className={cn('rounded-md px-2 py-0.5 text-size-badge font-medium', style.bg, style.text)}
      >
        {t(style.label)}
      </span>
      <div className="text-center text-label text-muted-foreground">
        <span className="tabular-nums text-foreground">{formatTokenCount(usedTokens)}</span>
        <span className="mx-1">/</span>
        <span className="tabular-nums">{formatContextWindow(maxTokens)}</span>
      </div>
    </div>
  )
}
