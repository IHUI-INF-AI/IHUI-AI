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
import { useStreamingThrottledStoreMessages } from '@/hooks/use-streaming-throttled-messages'
import type { ChatMessage } from '@/stores/chat'
import { compressConversation } from '@ihui/api-client'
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
import { computeContextAttribution, formatShare } from '@ihui/shared/utils/context-attribution'
import { ContextLedgerPanel } from './context-ledger-panel'
import type { ContextLedgerRecord } from '@/hooks/use-chat/context-ledger'
import {
  USAGE_STYLES,
  getUsageLevel,
  mergeBudgetLevel,
  SEGMENT_META,
  toAttributionMessages,
  useDetailLabelTranslator,
  TriggerRing,
  PanelRing,
} from './context-usage-ring-parts'

;('use client')

// G-404(2026-09-29):/compress 成功是结构化重置信号 ⇒ 向 budget 写点登记一次性例外阶段。
// B 节(2026-09-30):ring 订阅同一枚 budget 帧,承接今日额度档位色(见 mergeBudgetLevel)。
// 批次 3(2026-11-06):服务端七类账本（进入会话/每轮 usage 后查询；不可得时回退客户端归因）

/** 层栈 id(见 @/lib/overlay-stack):本弹层的 Esc 只在栈顶时被消费 */
const CONTEXT_USAGE_OVERLAY_ID = 'context-usage-ring'

// ============================================================================
// 主组件
// ============================================================================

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
  const messages = useStreamingThrottledStoreMessages(
    chatStore,
    (s) => s.messages,
    (s) => s.isStreaming || isStreaming,
  )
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
          <Button
            size="icon"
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
            variant="icon-muted"
          >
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
              'fixed ui-popover rounded-md border border-line-container-strong bg-popover p-3 text-popover-foreground shadow-elevation-md outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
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
            <div className="mt-3 rounded-md bg-muted/30 p-2.5">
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
                      'inline-flex items-center justify-center gap-1 rounded-md border border-line-container bg-card px-2 py-1.5 text-size-caption font-medium transition-colors',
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
                      'inline-flex items-center justify-center gap-1 rounded-md border border-line-container bg-card px-2 py-1.5 text-size-caption font-medium transition-colors',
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
