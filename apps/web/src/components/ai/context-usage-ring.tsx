// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  ChevronDown,
  ChevronRight,
  Gauge,
  Loader2,
  Minimize2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common'

import { cn } from '@/lib/utils'
import { NESTED_FLOATING_Z_CLASS } from '@/lib/floating-layer'
import {
  COMPOSER_MENU_ROW_CHEVRON_CLASS,
  COMPOSER_MENU_ROW_CLASS,
  COMPOSER_MENU_ROW_ICON_CLASS,
  COMPOSER_MENU_ROW_VALUE_CLASS,
} from '@/lib/composer-menu-row'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { TapTarget, Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { createPortal } from 'react-dom'
import { usePaneChatStore } from '@/stores/chat-pane-context'
import type { ChatMessage } from '@/stores/chat'
import { compressConversation, type BudgetEvent } from '@ihui/api-client'
// G-404(2026-09-29):/compress 成功是结构化重置信号 ⇒ 向 budget 写点登记一次性例外阶段。
// B 节(2026-09-30):ring 订阅同一枚 budget 帧,承接今日额度档位色(见 mergeBudgetLevel)。
import {
  budgetBarPercent,
  getBudgetEvent,
  getBudgetEventServerSnapshot,
  noteBudgetTrustedZeroPhase,
  subscribeBudgetEvent,
} from '@/hooks/use-chat/budget-state'
import {
  getModelContextCapacity,
  formatTokenCount,
  formatContextWindow,
} from '@/lib/model-context-capacity'
import {
  LABEL_SENTINELS,
  computeContextAttribution,
  formatShare,
  type AttributionDetail,
  type AttributionKey,
  type AttributionMessage,
} from '@ihui/shared/utils/context-attribution'
import type { SegmentLabelKey } from '@ihui/types'
// 批次 3(2026-11-06):服务端七类账本（进入会话/每轮 usage 后查询；不可得时回退客户端归因）
import { ContextLedgerPanel } from './context-ledger-panel'
import type { ContextLedgerRecord } from '@/hooks/use-chat/context-ledger'

/** 层栈 id(见 @/lib/overlay-stack):本弹层的 Esc 只在栈顶时被消费 */
const CONTEXT_USAGE_OVERLAY_ID = 'context-usage-ring'

// ============================================================================
// 圆环尺寸常量
// ============================================================================

/** 标题栏小圆环(trigger):24x24 viewBox,r=10,stroke=2.5 */
const TRIGGER_SIZE = 24
const TRIGGER_STROKE = 2.5
const TRIGGER_R = (TRIGGER_SIZE - TRIGGER_STROKE) / 2 // 10.75
const TRIGGER_CIRC = 2 * Math.PI * TRIGGER_R

/** 弹窗内大圆环:80x80 viewBox,r=34,stroke=6 */
const PANEL_SIZE = 80
const PANEL_STROKE = 6
const PANEL_R = (PANEL_SIZE - PANEL_STROKE) / 2 // 37
const PANEL_CIRC = 2 * Math.PI * PANEL_R

// ============================================================================
// 使用率分级 → 颜色
// ============================================================================

type UsageLevel = 'low' | 'medium' | 'high' | 'critical'

interface UsageStyle {
  /** Tailwind stroke 类(SVG stroke 用 currentColor,容器 text-* 控制颜色) */
  text: string
  bg: string
  label: 'lowUsage' | 'mediumUsage' | 'highUsage' | 'criticalUsage'
}

const USAGE_STYLES: Record<UsageLevel, UsageStyle> = {
  low: { text: 'text-emerald-500', bg: 'bg-emerald-500/10', label: 'lowUsage' },
  medium: { text: 'text-amber-500', bg: 'bg-amber-500/10', label: 'mediumUsage' },
  high: { text: 'text-orange-500', bg: 'bg-orange-500/10', label: 'highUsage' },
  critical: { text: 'text-red-500', bg: 'bg-red-500/10', label: 'criticalUsage' },
}

function getUsageLevel(ratio: number): UsageLevel {
  if (ratio >= 0.95) return 'critical'
  if (ratio >= 0.8) return 'high'
  if (ratio >= 0.5) return 'medium'
  return 'low'
}

const USAGE_RANK: Record<UsageLevel, number> = { low: 0, medium: 1, high: 2, critical: 3 }

/**
 * B 节(2026-09-30):今日额度档位并入 trigger 环色档 —— 预算条被折叠进
 * InputStatusSlot(+N)后,底栏仍由小圆环保留一个醒目的额度警示通道。
 * 档位**只升不降**:环色的语义是"当前最需要警惕的事",额度将尽与窗口将满
 * 同属一档警示,不允许高占用被低档预算色拉回来;warning 至少顶到 amber
 * (USAGE_STYLES.medium,与 ContextBudgetBar 的 warning 档同族),critical 一律 red。
 * 数字/进度/读屏口径不变 —— 它们仍只反映窗口占用。
 */
function mergeBudgetLevel(usage: UsageLevel, budget: BudgetEvent | null): UsageLevel {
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
const SEGMENT_META: Record<AttributionKey, { colorClass: string; labelKey: SegmentLabelKey }> = {
  system: { colorClass: 'bg-sky-500', labelKey: 'segSystem' },
  toolSchema: { colorClass: 'bg-amber-500', labelKey: 'segToolSchema' },
  skill: { colorClass: 'bg-fuchsia-500', labelKey: 'segSkill' },
  roleUser: { colorClass: 'bg-emerald-500', labelKey: 'segRoleUser' },
  roleAssistant: { colorClass: 'bg-teal-500', labelKey: 'segRoleAssistant' },
  roleToolCall: { colorClass: 'bg-orange-500', labelKey: 'segRoleToolCall' },
  roleToolResult: { colorClass: 'bg-violet-500', labelKey: 'segRoleToolResult' },
}

/** 工具结果体落盘形态不一(字符串 / 对象 / 尚未回传),统一成文本再交给归因引擎 */
function resultTextOf(result: unknown): string | undefined {
  if (result === undefined || result === null) return undefined
  if (typeof result === 'string') return result
  try {
    return JSON.stringify(result) ?? undefined
  } catch {
    return undefined
  }
}

/** store 的 ChatMessage → 归因引擎入参(只取归因需要的字段,避免耦合) */
function toAttributionMessages(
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
function useDetailLabelTranslator() {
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

// ============================================================================
// 小圆环 trigger
// ============================================================================

interface TriggerRingProps {
  ratio: number
  usedTokens: number
  maxTokens: number
  /** 环色档位(窗口占用档与预算档合并,见 mergeBudgetLevel);数字与进度仍只反映窗口占用 */
  level: UsageLevel
}

function TriggerRing({ ratio, usedTokens, maxTokens, level }: TriggerRingProps) {
  const t = useTranslations('chat.contextUsage')
  const style = USAGE_STYLES[level]
  // ratio > 1 时 clamp 到 1,但中心数字仍显示真实百分比(警示超限)
  const progressRatio = Math.min(ratio, 1)
  const offset = TRIGGER_CIRC * (1 - progressRatio)
  const percent = Math.round(ratio * 100)

  return (
    <span className="relative inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-accent">
      <svg
        width={TRIGGER_SIZE}
        height={TRIGGER_SIZE}
        viewBox={`0 0 ${TRIGGER_SIZE} ${TRIGGER_SIZE}`}
        className={style.text}
        // 图形本身是装饰:环 + 中心数字的语义由下面的 sr-only 口径承担
        aria-hidden="true"
      >
        {/* 背景圆环 */}
        <circle
          cx={TRIGGER_SIZE / 2}
          cy={TRIGGER_SIZE / 2}
          r={TRIGGER_R}
          fill="none"
          stroke="currentColor"
          strokeWidth={TRIGGER_STROKE}
          className="opacity-20"
        />
        {/* 进度圆环:从顶部 12 点位置开始,逆时针减少 */}
        <circle
          cx={TRIGGER_SIZE / 2}
          cy={TRIGGER_SIZE / 2}
          r={TRIGGER_R}
          fill="none"
          stroke="currentColor"
          strokeWidth={TRIGGER_STROKE}
          strokeLinecap="round"
          strokeDasharray={TRIGGER_CIRC}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${TRIGGER_SIZE / 2} ${TRIGGER_SIZE / 2})`}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
        {/* 中心百分比数字:SVG text + dominantBaseline=central 像素级精确居中,
            避开 HTML flex items-center 受字体 ascent/descent 不对称影响导致的偏移 */}
        <text
          x={TRIGGER_SIZE / 2}
          y={TRIGGER_SIZE / 2}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="8"
          fontWeight="600"
          className="fill-foreground"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {percent}
        </text>
      </svg>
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

interface PanelRingProps {
  ratio: number
  usedTokens: number
  maxTokens: number
}

function PanelRing({ ratio, usedTokens, maxTokens }: PanelRingProps) {
  const t = useTranslations('chat.contextUsage')
  const level = getUsageLevel(ratio)
  const style = USAGE_STYLES[level]
  const progressRatio = Math.min(ratio, 1)
  const offset = PANEL_CIRC * (1 - progressRatio)
  const percent = Math.round(ratio * 100)

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative inline-flex items-center justify-center">
        <svg
          width={PANEL_SIZE}
          height={PANEL_SIZE}
          viewBox={`0 0 ${PANEL_SIZE} ${PANEL_SIZE}`}
          className={style.text}
        >
          <circle
            cx={PANEL_SIZE / 2}
            cy={PANEL_SIZE / 2}
            r={PANEL_R}
            fill="none"
            stroke="currentColor"
            strokeWidth={PANEL_STROKE}
            className="opacity-15"
          />
          <circle
            cx={PANEL_SIZE / 2}
            cy={PANEL_SIZE / 2}
            r={PANEL_R}
            fill="none"
            stroke="currentColor"
            strokeWidth={PANEL_STROKE}
            strokeLinecap="round"
            strokeDasharray={PANEL_CIRC}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${PANEL_SIZE / 2} ${PANEL_SIZE / 2})`}
            className="transition-[stroke-dashoffset] duration-500 ease-out"
          />
          {/* 中心百分比:SVG text 精确居中 */}
          <text
            x={PANEL_SIZE / 2}
            y={PANEL_SIZE / 2}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="16"
            fontWeight="600"
            className="fill-foreground"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {percent}%
          </text>
        </svg>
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

// ============================================================================
// 主组件
// ============================================================================

const STREAM_USAGE_SAMPLE_MS = 250

/** 性能(2026-12-17 对标 Chrome):流式期间每 250ms 采样一次消息,避免每个 token 全量归因。 */
function useStreamingThrottledMessages(messages: ChatMessage[], streaming: boolean): ChatMessage[] {
  const [sample, setSample] = React.useState(messages)
  const latestRef = React.useRef(messages)
  latestRef.current = messages

  React.useEffect(() => {
    if (!streaming) setSample(messages)
  }, [messages, streaming])

  React.useEffect(() => {
    if (!streaming) return
    const timer = window.setInterval(() => setSample(latestRef.current), STREAM_USAGE_SAMPLE_MS)
    return () => window.clearInterval(timer)
  }, [streaming])

  return streaming ? sample : messages
}

interface ContextUsageRingProps {
  /** 当前模型 id */
  model: string
  /** 是否正在流式输出(流式中禁用压缩按钮) */
  isStreaming?: boolean
}

export function ContextUsageRing({
  model,
  isStreaming = false,
  variant = 'ring',
}: ContextUsageRingProps & { /** row = + 菜单内的统一设置行 */ variant?: 'ring' | 'row' }) {
  // 票60 步序四:窗格寻址。根窗格无 Provider ⇒ 单例;非根窗格读各自实例。
  const chatStore = usePaneChatStore()
  const t = useTranslations('chat.contextUsage')
  const streamingFromStore = chatStore((s) => s.isStreaming)
  const rawMessages = chatStore((s) => s.messages)
  const messages = useStreamingThrottledMessages(rawMessages, streamingFromStore || isStreaming)
  const conversationId = chatStore((s) => s.conversationId)
  const usageByMessageId = chatStore((s) => s.usageByMessageId)
  const translateDetail = useDetailLabelTranslator()
  // 批次 3:最近 20 轮账本里被点选的那一轮；有值时大圆环切到该轮的服务端口径。
  // latestLedger=服务端最新一轮：账本可得时主圆环默认优先采信它，缺账本才回退客户端估算。
  const [selectedLedger, setSelectedLedger] = React.useState<ContextLedgerRecord | null>(null)
  const [latestLedger, setLatestLedger] = React.useState<ContextLedgerRecord | null>(null)
  React.useEffect(() => {
    setSelectedLedger(null)
    setLatestLedger(null)
  }, [conversationId])

  const maxTokens = React.useMemo(() => getModelContextCapacity(model), [model])

  /**
   * 归因分解:由本地按构成来源自己算(不取 provider 估算做分解)。
   * provider 回传的 promptTokens 只用来**校准总量**并算出未归类差额 ——
   * 它只有一个总数,给不出"是谁占满的"。
   *
   * 系统提示 / 工具 schema / 技能正文三档在服务端装配,浏览器端拿不到,
   * 引擎会把它们标 observed=false 而不是记 0(见 shared/context-attribution)。
   */
  const { attribution, messageCount } = React.useMemo(() => {
    let lastAssistant: ChatMessage | undefined
    let count = 0
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i]
      if (!m) continue
      if (!m.error && (m.role === 'user' || m.role === 'assistant') && m.content) count += 1
      if (!lastAssistant && m.role === 'assistant' && !m.error && m.content) lastAssistant = m
    }
    const providerUsage = lastAssistant ? usageByMessageId[lastAssistant.id] : undefined
    return {
      messageCount: count,
      attribution: computeContextAttribution({
        messages: toAttributionMessages(messages),
        providerPromptTokens: providerUsage?.promptTokens ?? null,
        // G-403(2026-10-07 起 usage 帧携带缓存两维):store 落盘口径是"数字=真回报(含 0),
        // null=没采到"。这里只做渲染位折叠 —— undefined(旧消息无此字段)与 null(未知)
        // 都归 null,UI 如实显示"不可得";数字(含 0=真没命中)原样交给引擎。
        // 绝不用 0 顶替未知(0 会被读成"一次都没命中",那是另一个结论)。
        cacheReadTokens: providerUsage?.cacheReadTokens ?? null,
        cacheWriteTokens: providerUsage?.cacheWriteTokens ?? null,
      }),
    }
  }, [messages, usageByMessageId])

  const usedTokens = attribution.totalTokens
  const ratio = maxTokens > 0 ? usedTokens / maxTokens : 0
  // 点选历史轮次时，圆环一律用服务端账本的 used/limit 与已算好的 percentage，
  // 端内不再以 contextLimit 作除数（口径与 clamp 都是服务端单源）。
  const ledgerView = selectedLedger ?? latestLedger
  const ringUsedTokens = ledgerView ? ledgerView.usedTokens : usedTokens
  const ringMaxTokens = ledgerView ? ledgerView.contextLimit : maxTokens
  const ringRatio = ledgerView ? ledgerView.percentage / 100 : ratio

  const [expandedKeys, setExpandedKeys] = React.useState<Record<string, boolean>>({})
  const toggleSegment = React.useCallback((key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }))
  }, [])

  const [compressing, setCompressing] = React.useState(false)
  const [compressResult, setCompressResult] = React.useState<{
    originalChars: number
    compressedChars: number
  } | null>(null)
  const [compressError, setCompressError] = React.useState<string | null>(null)

  const handleCompress = React.useCallback(
    async (targetChars: 200000 | 1000000) => {
      if (!conversationId || compressing || isStreaming) return
      setCompressing(true)
      setCompressError(null)
      setCompressResult(null)
      try {
        const res = await compressConversation(conversationId, targetChars)
        if (res.success && res.data) {
          // G-404:/compress 真压缩成功是**结构化**重置信号 —— 紧随其后的那一枚
          // used=0 budget 采样是真话(上下文确实被压掉了),不得被"瞬时 0"判据 held。
          // 阶段名来自本成功分支;失败分支(setCompressError/toast.error)不登记。
          noteBudgetTrustedZeroPhase('compress')
          setCompressResult({
            originalChars: res.data.originalChars,
            compressedChars: res.data.compressedChars,
          })
          toast.success(t('compressSuccess'), {
            description: t('compressResultDesc', {
              original: String(res.data.originalChars),
              compressed: String(res.data.compressedChars),
            }),
          })
        } else {
          setCompressError(res.error || t('compressFailed'))
          toast.error(t('compressFailed'), { description: res.error })
        }
      } catch (e) {
        const msg = (e as Error).message || t('compressFailed')
        setCompressError(msg)
        toast.error(t('compressFailed'), { description: msg })
      } finally {
        setCompressing(false)
      }
    },
    [conversationId, compressing, isStreaming, t],
  )

  const level = getUsageLevel(ratio)
  const style = USAGE_STYLES[level]
  // B 节(2026-09-30):trigger 环色承接今日额度档(只升不降);panel 档位徽章仍用 usage 口径
  const budgetEvent = React.useSyncExternalStore(
    subscribeBudgetEvent,
    getBudgetEvent,
    getBudgetEventServerSnapshot,
  )
  const triggerLevel = mergeBudgetLevel(level, budgetEvent)
  // 2026-07-20 修:next-intl ICU 在调用 t() 时就校验 {percent} 变量,
  // 之前的 .replace 是在 t() 返回后客户端字符串替换,导致 SSR 报
  // FORMATTING_ERROR "context variable 'percent' was not provided"
  // 改为传 variables 给 t() 走 ICU 正确插值
  const triggerLabel = t('triggerLabel', {
    percent: String(Math.round(ratio * 100)),
    used: formatTokenCount(usedTokens),
    max: formatContextWindow(maxTokens),
  })

  const compressDisabled = !conversationId || compressing || isStreaming

  // 自定义弹层状态(2026-08-31:移除 Popover wrapper,改为 createPortal)
  const [isOpen, setIsOpen] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement | null>(null)
  const panelRef = React.useRef<HTMLDivElement>(null)
  const [coords, setCoords] = React.useState<{ top: number; left: number } | null>(null)
  const rafRef = React.useRef<number | null>(null)

  const updateCoords = React.useCallback(() => {
    if (!triggerRef.current || !panelRef.current) return
    const r = triggerRef.current.getBoundingClientRect()
    const panelRect = panelRef.current.getBoundingClientRect()
    const gap = 8
    const pad = 8
    const VW = window.innerWidth
    const VH = window.innerHeight

    let top = r.top - gap - panelRect.height
    let left = r.left

    if (left + panelRect.width > VW - pad) {
      left = VW - pad - panelRect.width
    }
    left = Math.max(pad, left)

    if (top < pad) {
      top = r.bottom + gap
    }
    // 2026-11-04:触发器随输入区收敛进「+ → 更多工具」抽屉后可能落在视口下半区,
    // 上面的"放不下就翻到下方"兜底会把 600+px 的面板顶出视口底。
    // 补一条底边夹紧(VH - pad - 面板高),任何情况下都留在视口内。
    top = Math.min(top, VH - pad - panelRect.height)
    top = Math.max(pad, top)

    setCoords({ top, left })
  }, [])

  React.useLayoutEffect(() => {
    if (!isOpen) return
    const id = window.requestAnimationFrame(() => {
      updateCoords()
    })
    return () => window.cancelAnimationFrame(id)
  }, [isOpen, updateCoords])

  React.useEffect(() => {
    if (!isOpen) return
    const throttledUpdate = () => {
      if (rafRef.current !== null) return
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null
        updateCoords()
      })
    }

    window.addEventListener('scroll', throttledUpdate, { capture: true, passive: true })
    window.addEventListener('resize', throttledUpdate, { passive: true })

    const roTrigger =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateCoords) : null
    if (roTrigger && triggerRef.current) roTrigger.observe(triggerRef.current)

    const roPanel = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateCoords) : null
    if (roPanel && panelRef.current) roPanel.observe(panelRef.current)

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      window.removeEventListener('scroll', throttledUpdate, true)
      window.removeEventListener('resize', throttledUpdate)
      roTrigger?.disconnect()
      roPanel?.disconnect()
    }
  }, [isOpen, updateCoords])

  React.useEffect(() => {
    if (!isOpen) return
    const handler = (event: MouseEvent | TouchEvent) => {
      const triggerEl = triggerRef.current
      const contentEl = panelRef.current
      const target = event.target as Node
      if (triggerEl && triggerEl.contains(target)) return
      if (contentEl && contentEl.contains(target)) return
      setIsOpen(false)
    }
    document.addEventListener('mousedown', handler)
    document.addEventListener('touchstart', handler)
    return () => {
      document.removeEventListener('mousedown', handler)
      document.removeEventListener('touchstart', handler)
    }
  }, [isOpen])

  React.useEffect(() => {
    if (!isOpen) return
    // 层栈:本弹层打开即入栈为栈顶;Esc 只由栈顶消费(多层同时打开时不再一起关)
    pushOverlay(CONTEXT_USAGE_OVERLAY_ID)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!isTopOverlay(CONTEXT_USAGE_OVERLAY_ID)) return
        setIsOpen(false)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      popOverlay(CONTEXT_USAGE_OVERLAY_ID)
      document.removeEventListener('keydown', onKey)
    }
  }, [isOpen])

  return (
    <div>
      {variant === 'row' ? (
        /* + 菜单内的统一设置行(2026-11-04 第三轮):圆环降级为行内图标,右侧给百分比,
           详细归因仍在同一个弹层里 */
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          data-testid="context-usage-trigger"
          data-variant="row"
          aria-label={triggerLabel}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          data-state={isOpen ? 'open' : 'closed'}
          className={COMPOSER_MENU_ROW_CLASS}
        >
          <Gauge
            className={cn(
              COMPOSER_MENU_ROW_ICON_CLASS,
              triggerLevel === 'high' && 'text-amber-500',
              triggerLevel === 'critical' && 'text-destructive',
            )}
            aria-hidden
          />
          <span className="min-w-0 flex-1 truncate">{t('rowLabel')}</span>
          <span
            className={cn(
              COMPOSER_MENU_ROW_VALUE_CLASS,
              triggerLevel === 'high' && 'text-amber-600 dark:text-amber-400',
              triggerLevel === 'critical' && 'text-destructive',
            )}
          >
            {Math.round(ratio * 100)}%
          </span>
          <ChevronDown className={COMPOSER_MENU_ROW_CHEVRON_CLASS} aria-hidden />
        </button>
      ) : (
        <Tooltip content={triggerLabel} side="top">
          <Button size="icon"
            ref={triggerRef}
            onClick={() => setIsOpen((prev) => !prev)}
            // E2E 锚点(2026-09-14 补回):aria-label 是百分比动态插值,floating-panel-viewport
            // 等 e2e 需要稳定 testid 选中触发按钮
            data-testid="context-usage-trigger"
            aria-label={triggerLabel}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            // 2026-09-02 治理:自写 popover trigger 加 data-state,让 globals.css:1090
            // `button[data-state='closed']:focus-visible { box-shadow: none }` 抑制关闭后
            // 焦点环常驻(此文件未显式 triggerRef.focus 归还,但 click-outside 关闭后 trigger
            // 仍可能短暂持有焦点,加 data-state 是零成本防御)。
            data-state={isOpen ? 'open' : 'closed'}
           variant="icon-muted">
            <TriggerRing
              ratio={ratio}
              usedTokens={usedTokens}
              maxTokens={maxTokens}
              level={triggerLevel}
            />
          </Button>
        </Tooltip>
      )}
      {isOpen &&
        createPortal(
          <div
            ref={panelRef}
            // z-popover(2026-09-14 补):portal 挂 body 且 z-auto,营销首页 hero 区
            // 祖先 z-10 会整体压住弹层(与 add-menu-popover 同根因)
            // p-3(2026-09-21 补):对齐全局弹层四边内边距规范(permission-mode/history
            // 同族统一 p-3),此前容器漏写 padding 导致标题/圆环/明细全部贴边
            // fixed(2026-09-25 补):定位口径显式落进类名。此前 position 只在 inline
            // style 里,portal 挂 body 的容器一旦被读 DOM 的一方(守门 check-portal-fixed、
            // 无障碍遍历、后续改样式的人)检查,类名上看不出它是浮层 —— 而"忘了写定位"
            // 正是弹层跟着页面滚走那一类事故的成因。top/left 仍由 inline 给(坐标是动态的)。
            className={cn(
              'fixed ui-popover rounded-md border border-stroke-strong bg-popover p-3 text-popover-foreground shadow-elevation-md outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus',
              NESTED_FLOATING_Z_CLASS,
              'w-72',
            )}
            style={
              coords
                ? { top: coords.top, left: coords.left, maxHeight: 'calc(100vh - 16px)' }
                : { top: -9999, left: -9999 }
            }
            role="dialog"
            aria-label={t('title')}
            aria-modal="true"
            // 2026-11-04:本面板从底栏收进「+ → 更多工具」抽屉后,点击面板内部不得被
            // add-menu-popover 的 outside-click 判定为"点外面"(否则父菜单连同本面板一起卸载)。
            data-composer-nested-panel=""
            tabIndex={-1}
          >
            {/* 标题 */}
            <div className="mb-3 flex items-center justify-between">
              <span className="section-title-sm">{t('title')}</span>
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-size-badge font-medium',
                  style.bg,
                  style.text,
                )}
              >
                {t(style.label)}
              </span>
            </div>

            {/* 大圆环 + 模型信息 */}
            <div className="flex items-center gap-4">
              <PanelRing ratio={ringRatio} usedTokens={ringUsedTokens} maxTokens={ringMaxTokens} />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-label">
                <StatRow label={t('currentModel')} value={model} truncate />
                <StatRow label={t('used')} value={formatTokenCount(ringUsedTokens)} mono />
                <StatRow label={t('max')} value={formatContextWindow(ringMaxTokens)} mono />
                <StatRow label={t('messages')} value={String(messageCount)} mono />
                {/* B 节(2026-09-30):今日额度行 —— 收到过 budget 帧才渲染,不假装有任何进度;
                    percent 走 budgetBarPercent(与 ContextBudgetBar 同源同式),tier 是服务端
                    措辞原样显示(端内不翻译,与 stream-alert 帧正文同纪律) */}
                {budgetEvent && (
                  <StatRow
                    label={t('budgetRow')}
                    value={
                      `${budgetBarPercent(budgetEvent)}%` +
                      (budgetEvent.tier ? ` · ${budgetEvent.tier}` : '')
                    }
                    mono
                  />
                )}
              </div>
            </div>

            {/* 归因分解:按构成来源回答"是谁占满的",每档可展开明细 */}
            <div className="mt-3" data-testid="context-usage-attribution">
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <span className="text-label font-medium">{t('breakdownTitle')}</span>
                {attribution.topKey && (
                  <span className="min-w-0 truncate text-size-badge text-muted-foreground">
                    {t('topContributor', {
                      name: t(SEGMENT_META[attribution.topKey].labelKey),
                      share: formatShare(
                        attribution.segments.find((s) => s.key === attribution.topKey)?.share ?? 0,
                      ),
                    })}
                  </span>
                )}
              </div>

              {/* 构成条:只画本端可观测且确有占用的档;不可观测档另列说明,不得凭空填色 */}
              <div
                className="flex h-2 w-full overflow-hidden rounded-xs bg-muted"
                data-testid="context-usage-attribution-bar"
              >
                {attribution.segments
                  .filter((seg) => seg.observed && seg.tokens > 0)
                  .map((seg) => (
                    <div
                      key={seg.key}
                      className={cn('h-full', SEGMENT_META[seg.key].colorClass)}
                      style={{ width: `${Math.min(seg.share * 100, 100)}%` }}
                      data-testid={`context-usage-attribution-${seg.key}`}
                    />
                  ))}
              </div>

              <div className="mt-1.5 flex flex-col gap-0.5">
                {attribution.segments.map((seg) => {
                  const meta = SEGMENT_META[seg.key]
                  const open = expandedKeys[seg.key] === true
                  const expandable = seg.observed && seg.details.length > 0
                  // foldDetails 已按 tokens 降序 ⇒ [0] 就是本档最大的一项
                  const topDetail = expandable ? seg.details[0] : undefined
                  return (
                    <div key={seg.key} data-testid={`context-usage-attribution-row-${seg.key}`}>
                      <TapTarget
                        type="button"
                        onClick={() => expandable && toggleSegment(seg.key)}
                        disabled={!expandable}
                        aria-expanded={expandable ? open : undefined}
                        className={cn(
                          'flex w-full items-center gap-1.5 rounded-md px-1 py-0.5 text-left text-size-caption transition-colors',
                          expandable ? 'hover:bg-accent' : 'cursor-default',
                          !seg.observed && 'text-muted-foreground',
                        )}
                      >
                        {expandable ? (
                          open ? (
                            <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" />
                          )
                        ) : (
                          // 不可展开时留同宽占位,避免箭头出现/消失把标签左右推
                          <span className="h-3 w-3 shrink-0" aria-hidden="true" />
                        )}
                        <span
                          className={cn(
                            'h-2 w-2 shrink-0 rounded-md',
                            seg.observed ? meta.colorClass : 'bg-muted-foreground/40',
                          )}
                        />
                        <span className="min-w-0 truncate">{t(meta.labelKey)}</span>
                        {/* 收起态就把"本档最大的一项"摊在档名之后:这一档到底是谁
                            占掉的,不该要先点开才知道(失败结果的原因尤其如此)。
                            展开后这行让位给完整明细,不重复占位。 */}
                        {!open && topDetail ? (
                          <span className="min-w-0 flex-1 truncate text-size-badge text-muted-foreground/80">
                            {translateDetail(topDetail)}
                          </span>
                        ) : null}
                        <span className="ml-auto shrink-0 tabular-nums text-foreground">
                          {seg.observed ? formatTokenCount(seg.tokens) : '—'}
                        </span>
                        <span className="w-11 shrink-0 text-right tabular-nums text-muted-foreground">
                          {seg.observed ? formatShare(seg.share) : '—'}
                        </span>
                      </TapTarget>

                      {!seg.observed && (
                        <p className="py-0.5 pl-6 text-size-badge leading-relaxed text-muted-foreground">
                          {seg.unobservedCode === 'server-only'
                            ? t('unobservedServerOnly')
                            : t('unobservedNotSupplied')}
                        </p>
                      )}

                      {expandable && open && (
                        <div
                          className="mt-0.5 mb-1 rounded-md bg-muted/40 px-2 py-1.5"
                          data-testid={`context-usage-attribution-details-${seg.key}`}
                        >
                          <div className="flex flex-col gap-0.5">
                            {seg.details.map((detail, idx) => (
                              <div
                                key={`${detail.label}-${idx}`}
                                className="flex items-baseline gap-2 text-size-badge"
                              >
                                <span className="min-w-0 flex-1 truncate text-muted-foreground">
                                  {translateDetail(detail)}
                                </span>
                                <span className="shrink-0 tabular-nums text-foreground">
                                  {formatTokenCount(detail.tokens)}
                                </span>
                              </div>
                            ))}
                          </div>
                          {seg.truncated > 0 && (
                            <p className="mt-1 text-size-badge text-muted-foreground">
                              {t('detailsTruncated', { count: String(seg.truncated) })}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* 未归类开销:provider 真值高于归因和时如实交代差额来源,不假装对得上 */}
              {attribution.residualTokens > 0 && (
                <p
                  className="mt-1.5 text-size-badge leading-relaxed text-muted-foreground"
                  data-testid="context-usage-residual"
                >
                  {t('residualNote', {
                    tokens: formatTokenCount(attribution.residualTokens),
                  })}
                </p>
              )}

              {/* 缓存命中:占用不变、重算量变 —— 两个数分开报,不得混为一谈 */}
              <div
                className="mt-2 rounded-md bg-muted/40 px-2 py-1.5 text-size-badge leading-relaxed"
                data-testid="context-usage-cache"
              >
                {attribution.cache.observed ? (
                  <>
                    <div className="flex items-center gap-1.5">
                      <span className="min-w-0 flex-1 text-muted-foreground">
                        {t('cacheHit', {
                          ratio: formatShare(attribution.cache.hitRatio),
                          read: formatTokenCount(attribution.cache.cacheReadTokens),
                        })}
                      </span>
                      <span className="shrink-0 tabular-nums text-foreground">
                        {formatTokenCount(attribution.cache.recomputeTokens)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-muted-foreground">
                      {t('cacheOccupancyNote', {
                        occupied: formatTokenCount(attribution.cache.occupiedTokens),
                      })}
                    </p>
                  </>
                ) : (
                  <p
                    className="text-muted-foreground"
                    data-testid="context-usage-cache-unavailable"
                  >
                    {t('cacheUnavailable')}
                  </p>
                )}
              </div>
            </div>

            {/* 批次 3:服务端七类账本主视图；不可得时上面的客户端归因即兜底 */}
            <ContextLedgerPanel
              conversationId={conversationId}
              refreshKey={usageByMessageId}
              onSelect={setSelectedLedger}
              onLatestChange={setLatestLedger}
            />

            {/* 压缩区 */}
            <div className="mt-3 rounded-md border border-stroke-subtle bg-muted/30 p-2.5">
              <div className="mb-2 flex items-center gap-1.5 text-label font-medium">
                <Minimize2 className="h-3.5 w-3.5 text-muted-foreground" />
                <span>{t('compressTitle')}</span>
              </div>
              {!conversationId ? (
                <p className="text-size-caption text-muted-foreground">{t('noConversation')}</p>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  <Button
                    variant="bare"
                    type="button"
                    onClick={() => handleCompress(200000)}
                    disabled={compressDisabled}
                    className={cn(
                      'h-auto',
                      'inline-flex items-center justify-center gap-1 rounded-md border border-border bg-card px-2 py-1.5 text-size-caption font-medium transition-colors',
                      'hover:bg-accent hover:text-accent-foreground',
                      'disabled:cursor-not-allowed disabled:opacity-50',
                      // 2026-07-19 中文 + 图标垂直对齐
                      '[&>span]:translate-y-[var(--text-vcenter-offset)]',
                    )}
                  >
                    {compressing ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Minimize2 className="h-3 w-3" />
                    )}
                    <span>{t('compressTo200k')}</span>
                  </Button>
                  <Button
                    variant="bare"
                    type="button"
                    onClick={() => handleCompress(1000000)}
                    disabled={compressDisabled}
                    className={cn(
                      'h-auto',
                      'inline-flex items-center justify-center gap-1 rounded-md border border-border bg-card px-2 py-1.5 text-size-caption font-medium transition-colors',
                      'hover:bg-accent hover:text-accent-foreground',
                      'disabled:cursor-not-allowed disabled:opacity-50',
                      '[&>span]:translate-y-[var(--text-vcenter-offset)]',
                    )}
                  >
                    {compressing ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Minimize2 className="h-3 w-3" />
                    )}
                    <span>{t('compressTo1m')}</span>
                  </Button>
                </div>
              )}

              {/* 压缩结果 */}
              {compressResult && (
                <div className="mt-2 flex items-start gap-1.5 rounded-md bg-emerald-500/10 p-1.5 text-size-caption text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-medium">{t('compressSuccess')}</div>
                    <div className="tabular-nums text-muted-foreground">
                      {compressResult.originalChars.toLocaleString()} →{' '}
                      {compressResult.compressedChars.toLocaleString()} · {t('ratio')}{' '}
                      {/* 不吞负值:压缩后反而更大时如实显示负压缩率,暴露异常数据 */}
                      {(
                        1 -
                        compressResult.compressedChars / Math.max(compressResult.originalChars, 1)
                      ).toLocaleString(undefined, {
                        style: 'percent',
                        maximumFractionDigits: 1,
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* 压缩错误 */}
              {compressError && (
                <div className="mt-2 flex items-start gap-1.5 rounded-md bg-red-500/10 p-1.5 text-size-caption text-red-700 dark:text-red-400">
                  <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
                  <div className="min-w-0 break-words">{compressError}</div>
                </div>
              )}
            </div>

            {/* 说明 */}
            <p className="mt-2 text-size-badge leading-relaxed text-muted-foreground">
              {t('disclaimer')}
            </p>
          </div>,
          document.body,
        )}
    </div>
  )
}

// ============================================================================
// 辅助组件
// ============================================================================

function StatRow({
  label,
  value,
  mono,
  truncate,
}: {
  label: string
  value: string
  mono?: boolean
  truncate?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={cn('text-foreground', mono && 'tabular-nums', truncate && 'min-w-0 truncate')}
      >
        {value}
      </span>
    </div>
  )
}

export default ContextUsageRing
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
