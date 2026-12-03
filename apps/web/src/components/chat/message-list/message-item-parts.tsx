// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useRef } from 'react'

import { useLocale, useTranslations } from 'next-intl'
import { Tooltip } from '@/components/feedback'
import type { ChatMessage } from '@/stores/chat'
import { usePaneChatStore } from '@/stores/chat-pane-context'
import { describeToolCall } from '@ihui/shared/chat'
import {
  resolveWaitingText,
  type WaitingLocale,
  type WaitingPhase,
  type WaitingQuadrant,
} from '@ihui/shared/chat'
import { StreamRow, useLiveElapsed } from '@/components/chat/stream/stream-ui'
import { streamKindForTool } from '@/components/ai/progress-sections/tool-category'
import { computeMessageCostCny, formatCompactTokens, useModelPriceCny } from './use-model-price'
import { formatCny, formatUsd } from '@/lib/display-currency'

/**
 * next-intl locale → 等待池 locale;未知回退 zh-CN(不抛错)。
 * D79 返工:文案走 shared 词表 waiting 命名空间,此处仅作回退口径。
 */
function toWaitingLocale(locale: string): WaitingLocale {
  if (
    locale === 'zh-CN' ||
    locale === 'zh-TW' ||
    locale === 'en' ||
    locale === 'ja' ||
    locale === 'ko'
  ) {
    return locale
  }
  return 'zh-CN'
}

/**
 * 2026-09-01 立,工具调用过程流式可视化:i18n 化等待态文案。
 *
 * 2026-09-21 接入活动行基元:等待态本身就是"最新一行活动",必须与消息流里的工具行同一套
 * 视觉语言(图标 + 功能名 + 对象 + 实时耗时),而不是孤零零一句灰字。
 * 依赖 message.toolCalls 中 status==='running' 的工具,让"正在调用 X"走 5 语言翻译。
 */
export function TypingIndicator({
  reasoning,
  toolCalls,
  waitSeed,
  waitQuadrant,
  waitPhase,
}: {
  reasoning?: string
  toolCalls?: ChatMessage['toolCalls']
  /**
   * D79 等待池轮换键(缺省不传即沿用单一固定串,存量调用方零影响)。
   * 传 quadrant + phase 即按 seed 取模轮换;seed 常取消息 turnId。
   */
  waitSeed?: number | string
  waitQuadrant?: WaitingQuadrant
  waitPhase?: WaitingPhase
}) {
  const t = useTranslations('ai.toolCall')
  const tStream = useTranslations('taskStatus')
  const tWaiting = useTranslations('waiting')
  const locale = useLocale()
  const runningTool = toolCalls?.find((tc) => tc.status === 'running')
  const liveMs = useLiveElapsed(runningTool !== undefined, null)

  // preview 必须在 hooks 之前算:hooks 不得落在 `if (runningTool) return` 之后(条件调用)。
  const preview =
    reasoning && reasoning.length > 0
      ? reasoning.length > 40
        ? `${reasoning.slice(0, 40)}…`
        : reasoning
      : ''

  // D79 avoidSeed 接线 —— 相邻两帧不撞同一条文案。
  // 记账对象是"上一帧**实际渲染**的池 seed":runningTool 分支与 reasoning 预览都不渲染池文案,
  // 那种帧不记账(否则会把没进过池的 seed 当 prev,造成无谓顺移)。
  const poolSeed = waitSeed ?? 0
  const poolRendered =
    waitQuadrant !== undefined &&
    waitPhase !== undefined &&
    runningTool === undefined &&
    preview === ''
  // render 期只读 ref、写入一律在 effect(React 反模式:render 阶段不得写 ref)。
  // 不新增 state ⇒ 不触发额外重渲染;也不用模块级变量(本池 5 端共用,模块态会跨实例串台)。
  // SSR 首帧手里没有 prev ⇒ ref 为 null ⇒ 不传 avoidSeed,输出与接线前逐字节一致。
  // 这是特性不是缺陷:服务端无从得知客户端上一帧,猜值只会制造水合不一致。
  const prevPoolSeedRef = useRef<number | string | null>(null)
  useEffect(() => {
    if (poolRendered) prevPoolSeedRef.current = poolSeed
  }, [poolRendered, poolSeed])

  if (runningTool) {
    const view = describeToolCall({
      toolName: runningTool.toolName,
      args: runningTool.args,
      status: runningTool.status,
    })
    return (
      <StreamRow
        status="running"
        kind={streamKindForTool(runningTool.toolName)}
        title={view.nameKey ? tStream(view.nameKey) : t('callingTool', { name: view.codeName })}
        subject={view.subject}
        subjectKind={view.subjectKind}
        elapsedMs={liveMs}
        className="text-shimmer"
        testId="typing-indicator"
      />
    )
  }

  // D79 返工:分象限轮换池走 shared 词表,t 注入进纯函数;缺键回退英文,永不回显 key。
  // aria-hidden:轮换是纯视觉反馈,读屏唯一播报口是 sr-stream-announcer,此处隐藏防重复播报。
  const waitingText =
    waitQuadrant !== undefined && waitPhase !== undefined
      ? resolveWaitingText({
          quadrant: waitQuadrant,
          phase: waitPhase,
          locale: toWaitingLocale(locale),
          seed: poolSeed,
          t: (key: string) => {
            const shortKey = key.startsWith('waiting.') ? key.slice('waiting.'.length) : key
            try {
              const value = tWaiting(shortKey)
              return value === shortKey ? undefined : value
            } catch {
              return undefined
            }
          },
          // null → undefined:未渲染过池文案的帧(含 SSR 首帧)不参与相邻去重,
          // 共享池据此走"未传 avoidSeed"分支,与旧行为逐字节一致。
          avoidSeed: prevPoolSeedRef.current ?? undefined,
        })
      : null

  return (
    <div className="flex items-center gap-2 py-1" data-testid="typing-indicator" aria-hidden="true">
      {/* 2026-08-29:文字光线扫描动效(.text-shimmer),流式等待态视觉反馈 */}
      <span className="text-shimmer text-label font-medium">
        {preview ? t('thinking', { preview }) : (waitingText ?? t('waitingResponse'))}
      </span>
    </div>
  )
}

/** 把消息 createdAt 格式化为"今天 HH:MM / MM-DD HH:MM" 风格 footer 时间戳(2026-07-28 立)
 *  - hover 消息气泡时在 footer 显示完整时间,便于用户回溯精确时刻
 *  - 与 timeline-event.tsx 内的 formatRelativeTime 互为补充:相对时间用于时间线,绝对时间用于消息气泡
 *  - 2026-11-15:新增 format 参数(24h/12h/relative),由设置页「时间格式」控制;
 *    默认 24h,与接线前逐字节同形。relative 用 Intl.RelativeTimeFormat(浏览器语言),
 *    超过 7 天回落绝对时间,避免"300 天前"这类无信息量文案。 */
export function formatMessageTimestamp(
  createdAt: number,
  format: '24h' | '12h' | 'relative' = '24h',
): string {
  const d = new Date(createdAt)
  if (Number.isNaN(d.getTime())) return ''

  if (format === 'relative') {
    const diffMs = Date.now() - d.getTime()
    const abs = Math.abs(diffMs)
    const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
    if (abs < 60_000) return rtf.format(0, 'second')
    if (abs < 3_600_000) return rtf.format(-Math.round(diffMs / 60_000), 'minute')
    if (abs < 86_400_000) return rtf.format(-Math.round(diffMs / 3_600_000), 'hour')
    if (abs < 7 * 86_400_000) return rtf.format(-Math.round(diffMs / 86_400_000), 'day')
  }

  const now = new Date()
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  const timeText =
    format === '12h'
      ? d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: true })
      : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  if (sameDay) return timeText
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${mo}-${dd} ${timeText}`
}

/** 元数据 usage 展开面板(2026-08-02 立,原项目 toggleMetadata 展开内容)
 *  展示 promptTokens / completionTokens / totalTokens 细分,类型安全读取 unknown 字段
 *  W12(2026-09-13):i18n 化标签 + 模型价目折算人民币成本明细 */
export function UsageBreakdown({ usage, model }: { usage: unknown; model?: string }) {
  const t = useTranslations('chat')
  const price = useModelPriceCny(model)
  if (typeof usage !== 'object' || usage === null) return null
  const u = usage as Record<string, unknown>
  const prompt = typeof u.promptTokens === 'number' ? u.promptTokens : null
  const completion = typeof u.completionTokens === 'number' ? u.completionTokens : null
  const total = typeof u.totalTokens === 'number' ? u.totalTokens : null
  // #21 流内实时估算标记:权威 usage 到达后此标记消失,徽章仅出现在流式估算阶段
  const estimated = u.estimated === true
  const { inputCost, outputCost, totalCost } = computeMessageCostCny(price, {
    promptTokens: prompt,
    completionTokens: completion,
  })
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {prompt !== null && (
        <span className="text-muted-foreground">
          {t('sessionUsage.promptTokens')}:{' '}
          <span className="font-medium text-foreground">{prompt}</span>
        </span>
      )}
      {completion !== null && (
        <span className="text-muted-foreground">
          {t('sessionUsage.completionTokens')}:{' '}
          <span className="font-medium text-foreground">{completion}</span>
          {estimated && (
            <span className="ml-1 text-size-badge text-muted-foreground">
              {t('usageEstimated')}
            </span>
          )}
        </span>
      )}
      {total !== null && (
        <span className="text-muted-foreground">
          {t('messageUsage.total')}: <span className="font-medium text-foreground">{total}</span>
        </span>
      )}
      {inputCost !== null && (
        <span className="text-muted-foreground" suppressHydrationWarning>
          {t('sessionUsage.inputCost')}: {formatCny(inputCost, { digits: 6 })}
        </span>
      )}
      {outputCost !== null && (
        <span className="text-muted-foreground" suppressHydrationWarning>
          {t('sessionUsage.outputCost')}: {formatCny(outputCost, { digits: 6 })}
        </span>
      )}
      {totalCost !== null && (
        <span className="text-muted-foreground" suppressHydrationWarning>
          {t('messageUsage.total')} {formatCny(totalCost, { digits: 6 })}
        </span>
      )}
      {price === null && model !== null && model !== '' && (
        <span className="text-muted-foreground/60">{t('sessionUsage.noPriceHint')}</span>
      )}
    </div>
  )
}

/** 消息级 token/成本内联徽章(W12,2026-09-13 立)
 *  在消息气泡 hover 行(时间戳 · 时长 · 工具数之后)显示紧凑用量:
 *  `· 1.2k tok · ¥0.0034`,无价目数据时仅显示 token 数。 */
export function MessageUsageBadge({
  usage,
  model,
  messageId,
}: {
  usage: unknown
  model?: string
  messageId: string
}) {
  const t = useTranslations('chat')
  const tm = useTranslations('ai.message.metrics')
  const price = useModelPriceCny(model)
  if (typeof usage !== 'object' || usage === null) return null
  const u = usage as Record<string, unknown>
  const total = typeof u.totalTokens === 'number' ? u.totalTokens : 0
  if (total <= 0) return null
  const priced = computeMessageCostCny(price, {
    promptTokens: typeof u.promptTokens === 'number' ? u.promptTokens : null,
    completionTokens: typeof u.completionTokens === 'number' ? u.completionTokens : null,
  }).totalCost
  // auto/号池模型在流内还没有真实计费模型名,价目表可能查不到;用混合均价给出
  // 同数量级的估算,和 SessionUsageBadge 的兜底口径一致,避免费用位整段缺席。
  const totalCost = priced ?? (total / 1000) * 0.02
  return (
    <Tooltip content={t('sessionUsage.pricingHint')}>
      <span
        className="text-muted-foreground/70"
        aria-label={t('messageUsage.ariaLabel')}
        data-testid={`message-usage-${messageId}`}
      >
        · {formatCompactTokens(total)} {tm('tokens')}
        {totalCost !== null && (
          <span suppressHydrationWarning> · {formatCny(totalCost, { digits: 4 })}</span>
        )}
      </span>
    </Tooltip>
  )
}

/**
 * #21 流内实时费用徽章(2026-12-03 立):回复还在生成时,按「输入估算 + 已生成输出」
 * 计算 token 与费用,每 800ms 更新一次;流结束、权威 usage 到达后由 MessageUsageBadge 接管。
 * 与 MessageUsageBadge 的分工:
 *  - 本组件只在 streaming 阶段挂载,数字带 ≈,明确是估算,不冒充账单;
 *  - 终态徽章只在非流式 hover 行出现,读服务端权威 usage。
 */
function formatEstimatedCny(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '¥0'
  if (value < 0.0001) return '<¥0.0001'
  return formatCny(value, { digits: 4 })
}

export function LiveUsageChip({ usage, model }: { usage: unknown; model?: string }) {
  const tm = useTranslations('ai.message.metrics')
  const t = useTranslations('chat')
  const price = useModelPriceCny(model)
  if (typeof usage !== 'object' || usage === null) return null
  const u = usage as Record<string, unknown>
  if (u.estimated !== true) return null
  const total = typeof u.totalTokens === 'number' ? u.totalTokens : 0
  if (total <= 0) return null
  const prompt = typeof u.promptTokens === 'number' ? u.promptTokens : null
  const completion = typeof u.completionTokens === 'number' ? u.completionTokens : null
  const priced = computeMessageCostCny(price, {
    promptTokens: prompt,
    completionTokens: completion,
  }).totalCost
  // auto/号池模型在流内还没有真实计费模型名,价目表可能查不到;用混合均价给出
  // 同数量级的估算,和 SessionUsageBadge 的兜底口径一致,避免费用位整段缺席。
  const totalCost = priced ?? (total / 1000) * 0.02
  const detail = (
    <div className="space-y-0.5 leading-4">
      <div className="mb-0.5 font-medium">{t('usageEstimated')}</div>
      {prompt !== null && (
        <div>
          {t('sessionUsage.promptTokens')}: <span className="tabular-nums">{prompt}</span>
        </div>
      )}
      {completion !== null && (
        <div>
          {t('sessionUsage.completionTokens')}: <span className="tabular-nums">{completion}</span>
        </div>
      )}
      <div>
        {t('messageUsage.total')}: <span className="tabular-nums">{total}</span>
      </div>
      <div className="text-muted-foreground/70">{t('sessionUsage.pricingHint')}</div>
    </div>
  )
  return (
    <Tooltip content={detail}>
      <span
        className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-2 py-0.5 text-label text-muted-foreground/90"
        data-testid="message-live-usage"
        aria-label={t('messageUsage.ariaLabel')}
      >
        <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-primary/80" aria-hidden />
        <span className="shrink-0 text-muted-foreground/70">{t('usageEstimated')}</span>
        <span className="h-2.5 w-px shrink-0 bg-border" aria-hidden />
        <span className="tabular-nums">
          ≈ {formatCompactTokens(total)} {tm('tokens')}
        </span>
        <span className="tabular-nums opacity-70" suppressHydrationWarning>
          · {formatEstimatedCny(totalCost)}
        </span>
      </span>
    </Tooltip>
  )
}
// 2026-08-02:消息交互按钮基础样式(完全复用原项目 AIChat.vue 统一按钮系统)
// --fcd-btn-size:28px → h-7 w-7 | --fcd-btn-radius:6px → rounded-md | --fcd-btn-icon-size:16px → h-4 w-4
// _message-list.scss .message-actions: display:flex; gap:8px; opacity:1(始终显示)
export const ACTION_BTN_CLASS =
  'inline-flex items-center justify-center h-7 w-7 rounded-md text-muted-foreground hover:text-primary hover:bg-muted/60 transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'

/** 毫秒 → 紧凑秒串(用于首 token / 总耗时):<1s 显示两位小数,>=1s 一位小数。 */
function formatSeconds(ms: number): string {
  if (ms < 1000) return `${(ms / 1000).toFixed(2)}s`
  return `${(ms / 1000).toFixed(1)}s`
}

/** 分隔点(列表项之间的视觉分隔,非文案,可直接硬编码)。 */
const SEP = '·'

/**
 * #21 流内实时费用徽章(2026-12-03 立):回复还在生成时,按「输入估算 + 已生成输出」
 * 计算 token 与费用,每 500ms 更新一次;流结束、权威 usage 到达后由 MessageUsageMetrics 接管。
 * 只在 streaming 阶段挂载,数字带 ≈,明确是估算,不冒充账单。
 */
function formatEstimatedCny(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '¥0'
  if (value < 0.0001) return '<¥0.0001'
  return formatCny(value, { digits: 4 })
}

export function LiveUsageChip({ usage, model }: { usage: unknown; model?: string }) {
  const t = useTranslations('chat')
  const price = useModelPriceCny(model)
  if (typeof usage !== 'object' || usage === null) return null
  const u = usage as Record<string, unknown>
  if (u.estimated !== true) return null
  const total = typeof u.totalTokens === 'number' ? u.totalTokens : 0
  if (total <= 0) return null
  const prompt = typeof u.promptTokens === 'number' ? u.promptTokens : null
  const completion = typeof u.completionTokens === 'number' ? u.completionTokens : null
  const calibrated = u.promptCalibrated === true
  const priced = computeMessageCostCny(price, {
    promptTokens: prompt,
    completionTokens: completion,
  }).totalCost
  // auto/号池模型在流内还没有真实计费模型名,价目表可能查不到;用混合均价给出
  // 同数量级的估算,和 SessionUsageBadge 的兜底口径一致,避免费用位整段缺席。
  const totalCost = priced ?? (total / 1000) * 0.02
  const detail = (
    <div className="space-y-0.5 leading-4">
      <div className="mb-0.5 font-medium">
        {calibrated ? t('usageCalibrated') : t('usageEstimated')}
      </div>
      {prompt !== null && (
        <div>
          {t('sessionUsage.promptTokens')}: <span className="tabular-nums">{prompt}</span>
        </div>
      )}
      {completion !== null && (
        <div>
          {t('sessionUsage.completionTokens')}: <span className="tabular-nums">{completion}</span>
        </div>
      )}
      <div>
        {t('messageUsage.total')}: <span className="tabular-nums">{total}</span>
      </div>
      <div className="text-muted-foreground/70">{t('sessionUsage.pricingHint')}</div>
    </div>
  )
  return (
    <Tooltip content={detail}>
      <span
        className="inline-flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-full border border-primary/20 bg-primary/5 px-2 py-0.5 text-label text-muted-foreground/90"
        data-testid="message-live-usage"
        aria-label={t('messageUsage.ariaLabel')}
      >
        <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-primary/80" aria-hidden />
        <span className="shrink-0 text-muted-foreground/70">
          {calibrated ? t('usageCalibrated') : t('usageEstimated')}
        </span>
        {prompt !== null && (
          <>
            <span className="h-2.5 w-px shrink-0 bg-border" aria-hidden />
            <span className="tabular-nums">
              {t('sessionUsage.promptTokens')} {formatCompactTokens(prompt)}
            </span>
          </>
        )}
        {completion !== null && (
          <>
            <span className="h-2.5 w-px shrink-0 bg-border" aria-hidden />
            <span className="tabular-nums">
              {t('sessionUsage.completionTokens')} {formatCompactTokens(completion)}
            </span>
          </>
        )}
        <span className="h-2.5 w-px shrink-0 bg-border" aria-hidden />
        <span className="tabular-nums opacity-70" suppressHydrationWarning>
          ≈ {formatEstimatedCny(totalCost)}
        </span>
      </span>
    </Tooltip>
  )
}


/**
 * D1 消息级计量徽章行(2026-09-19 立):AI 回复消息底部展示紧凑用量。
 * 形如 `1.2k tok · 3.4s · 首 0.8s · ¥0.01`,各项条件性渲染:
 *   - tokens:formatCompactTokens 千分位缩写(1.2k),totalTokens<=0 不渲染整行
 *   - duration:总耗时(仅 durationMs>0)
 *   - firstToken:首 token 延迟(仅 firstTokenMs>0)
 *   - cost:costUsd→CNY(仅 costUsd 非 null);为 null 不显示
 * 2026-11-26 口径(auto 换腿无感):这里不再展示模型名 —— 计量帧里的 usage.model 是后台计费真值,
 * 只在服务端/账单侧可见,前端一行都不露(否则换腿时徽章换名字就等于向用户宣告换过模型)。
 * 样式 text-xs muted;hover 用 Tooltip 展示完整明细(不用原生 title)。
 * 仅对 usageByMessageId 有数据的消息渲染(无数据返回 null)。
 */
export function MessageUsageMetrics({ messageId, model }: { messageId: string; model?: string }) {
  const t = useTranslations('ai.message.metrics')
  const tc = useTranslations('chat')
  const price = useModelPriceCny(model)
  // 票60 步序四:窗格寻址。根窗格无 Provider ⇒ 单例;非根窗格读各自实例。
  const chatStore = usePaneChatStore()
  // zustand selector 返回既有对象引用(undefined 或 usage 对象),不构造新数组/对象,符合项目规则。
  const usage = chatStore((s) => s.usageByMessageId[messageId])
  if (!usage || usage.totalTokens <= 0) return null

  // 展示层按实时汇率折算;costUsd 是后端权威口径(USD),不参与扣费
  const costText = usage.costUsd !== null ? formatUsd(usage.costUsd, { digits: 2 }) : null
  // 与流内实时徽章同口径:auto/号池查不到价目时用混合均价给估算,避免费用位在收尾后整段消失。
  const priced = computeMessageCostCny(price, {
    promptTokens: usage.promptTokens,
    completionTokens: usage.completionTokens,
  }).totalCost
  const estimatedCostCny = priced ?? (usage.totalTokens / 1000) * 0.02
  const costEstimated = costText === null

  // 明细(悬浮展示):复用 chat.messageUsage/sessionUsage 既有键 + ai.message.metrics.reasoningTokens
  const detail = (
    <div className="space-y-0.5 leading-4">
      <div className="mb-0.5 font-medium">{t('detailTitle')}</div>
      <div>
        {tc('messageUsage.total')}: <span className="tabular-nums">{usage.totalTokens}</span>
      </div>
      <div>
        {tc('sessionUsage.promptTokens')}:{' '}
        <span className="tabular-nums">{usage.promptTokens}</span>
      </div>
      <div>
        {tc('sessionUsage.completionTokens')}:{' '}
        <span className="tabular-nums">{usage.completionTokens}</span>
      </div>
      {usage.reasoningTokens !== null && (
        <div>
          {t('reasoningTokens')}: <span className="tabular-nums">{usage.reasoningTokens}</span>
        </div>
      )}
      {usage.firstTokenMs > 0 && (
        <div>
          {t('firstTokenDetail')}:{' '}
          <span className="tabular-nums">{formatSeconds(usage.firstTokenMs)}</span>
        </div>
      )}
      {usage.durationMs > 0 && (
        <div>
          {t('durationDetail')}:{' '}
          <span className="tabular-nums">{formatSeconds(usage.durationMs)}</span>
        </div>
      )}
      {costText !== null && (
        <div>
          {t('costDetail')}: <span className="tabular-nums">{costText}</span>
        </div>
      )}
      {costEstimated && (
        <div>
          {t('costDetail')}:{' '}
          <span className="tabular-nums">≈ {formatEstimatedCny(estimatedCostCny)}</span>
          <div className="text-muted-foreground/70">{tc('sessionUsage.pricingHint')}</div>
        </div>
      )}
    </div>
  )

  return (
    <Tooltip content={detail}>
      <span
        className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-label text-muted-foreground"
        data-testid={`message-usage-metrics-${messageId}`}
        aria-label={tc('messageUsage.ariaLabel')}
      >
        {usage.promptTokens > 0 && (
          <span data-testid="usage-prompt" className="tabular-nums">
            {tc('sessionUsage.promptTokens')} {formatCompactTokens(usage.promptTokens)}
          </span>
        )}
        {usage.completionTokens > 0 && (
          <span data-testid="usage-completion" className="tabular-nums">
            {SEP} {tc('sessionUsage.completionTokens')} {formatCompactTokens(usage.completionTokens)}
          </span>
        )}
        <span data-testid="usage-total" className="tabular-nums">
          {SEP} {tc('messageUsage.total')} {formatCompactTokens(usage.totalTokens)} {t('tokens')}
        </span>
        {usage.durationMs > 0 && (
          <span data-testid="usage-duration" className="tabular-nums">
            {SEP} {formatSeconds(usage.durationMs)}
          </span>
        )}
        {usage.firstTokenMs > 0 && (
          <span data-testid="usage-first-token" className="tabular-nums">
            {SEP} {t('firstToken', { s: formatSeconds(usage.firstTokenMs) })}
          </span>
        )}
        {costText !== null && (
          <span data-testid="usage-cost" className="tabular-nums" suppressHydrationWarning>
            {SEP} {t('cost', { cost: costText })}
          </span>
        )}
        {costEstimated && (
          <span
            data-testid="usage-cost-estimated"
            className="tabular-nums"
            suppressHydrationWarning
          >
            {SEP} ≈ {formatEstimatedCny(estimatedCostCny)}
          </span>
        )}
      </span>
    </Tooltip>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
