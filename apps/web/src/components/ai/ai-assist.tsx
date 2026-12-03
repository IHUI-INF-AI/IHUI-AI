// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowRight, Check, Loader2, RefreshCw, Sparkles } from 'lucide-react'

import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { fetchApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

/**
 * 全站空态/错误态 AI 接力统一组件(O38)与页内 AI 诊断卡(O37)。
 *
 * 上下文契约(单一形状,所有接入面共用):
 *   { channel, errorCode?, errorText?, occurredAt? }
 *
 * 两条腿:
 *   ① 「交给 AI」——把上下文写进对话草稿并展开助手面板;已登录直接发出,
 *      未登录只预填(发送时由面板自己的登录门接管)。同 OAuth 失败页既有先例。
 *   ② 「AI 诊断」——已登录自动 POST /api/ai-assist/diagnose 拿「原因 + 下一步」;
 *      未登录把上下文存 sessionStorage,登录成功由 AiAssistResumer 自动接续
 *      (O37 验收:已登录自动发起、未登录登录后续接)。
 */

export type AiAssistChannel = 'login' | 'upload' | 'payment' | 'search' | 'list' | 'generic'

export interface AiAssistContext {
  channel: AiAssistChannel
  /** 业务错误码(oauth_denied / payment.failed / upload.failed …) */
  errorCode?: string
  /** 用户可见的错误原文 */
  errorText?: string
  /** ISO 时刻;缺省由组件在挂载时补当前时刻 */
  occurredAt?: string
}

interface AiAssistDiagnosis {
  causeCode: string
  stepIds: string[]
  aiSummary: string | null
  source: 'ai' | 'rules'
  retryable: boolean
}

/**
 * 诊断卡可附带的「可确认动作」:AI 给出下一步之外,若页面有能直接执行的一步,
 * 由接入方以数据形式提供;写操作默认弹确认,只读/幂等动作可显式 confirm:false。
 */
export interface AiAssistAction {
  id: string
  label: string
  confirm?: boolean
  run: () => void | Promise<void>
}

/** 未登录诊断上下文的 sessionStorage 键(测试从本常量取,禁复制字面量 §22c)。 */
export const PENDING_ASSIST_KEY = 'ihui.ai-assist.pending'

/** causeCode(后端受控词表)→ 五语词条。未知码回落 genericUnknown,绝不回显裸码。 */
function causeText(code: string, t: ReturnType<typeof useTranslations>): string {
  switch (code) {
    case 'login.oauth_denied':
      return t('cause.loginOauthDenied')
    case 'login.callback_failed':
      return t('cause.loginCallbackFailed')
    case 'payment.failed':
      return t('cause.paymentFailed')
    case 'payment.cancelled':
      return t('cause.paymentCancelled')
    case 'search.service_error':
      return t('cause.searchServiceError')
    case 'search.empty':
      return t('cause.searchEmpty')
    case 'upload.failed':
      return t('cause.uploadFailed')
    case 'list.service_error':
      return t('cause.listServiceError')
    default:
      return t('cause.genericUnknown')
  }
}

/** stepId(后端受控词表)→ 五语词条。未知码跳过,不渲染。 */
function stepText(id: string, t: ReturnType<typeof useTranslations>): string | null {
  switch (id) {
    case 'relogin':
      return t('step.relogin')
    case 'check_cookie':
      return t('step.checkCookie')
    case 'check_network':
      return t('step.checkNetwork')
    case 'contact_support':
      return t('step.contactSupport')
    case 'retry':
      return t('step.retry')
    case 'check_payment':
      return t('step.checkPayment')
    case 'view_orders':
      return t('step.viewOrders')
    case 'repurchase':
      return t('step.repurchase')
    case 'shorten_query':
      return t('step.shortenQuery')
    case 'browse':
      return t('step.browse')
    case 'check_file_size':
      return t('step.checkFileSize')
    default:
      return null
  }
}

/** 把上下文写成发给助手的提示词(渠道/错误码/时间/原文全带,交接后不丢现场)。 */
export function buildAiAssistPrompt(
  ctx: AiAssistContext,
  t: ReturnType<typeof useTranslations>,
  occurredAt: string,
): string {
  return t('handoffPrompt', {
    channel: ctx.channel,
    errorCode: ctx.errorCode ?? '—',
    time: occurredAt,
    errorText: ctx.errorText?.trim() || '—',
  })
}

/** 交接动作单源:写对话草稿 + 展开助手面板;返回是否已直接发出(未登录只预填 = false)。 */
export async function handoffToAi(prompt: string): Promise<boolean> {
  const [{ useChatStore }, { useAiPanelStore }] = await Promise.all([
    import('@/stores/chat'),
    import('@/stores/ai-panel'),
  ])
  const sent = Boolean(useAuthStore.getState().isAuthenticated)
  useChatStore.setState({ draftInput: prompt, draftAutoSend: sent })
  useAiPanelStore.getState().openPanel()
  return sent
}

/** 未登录时把诊断上下文存档,登录成功后由 AiAssistResumer 取出并接续。 */
export function savePendingAssist(ctx: AiAssistContext): void {
  try {
    if (typeof window === 'undefined') return
    window.sessionStorage.setItem(
      PENDING_ASSIST_KEY,
      JSON.stringify({ ...ctx, occurredAt: ctx.occurredAt ?? new Date().toISOString() }),
    )
  } catch {
    /* 存储不可用(隐私模式)不阻断页面 */
  }
}

export function readPendingAssist(): AiAssistContext | null {
  try {
    if (typeof window === 'undefined') return null
    const raw = window.sessionStorage.getItem(PENDING_ASSIST_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const record = parsed as Record<string, unknown>
    const channels: readonly string[] = ['login', 'upload', 'payment', 'search', 'list', 'generic']
    if (typeof record.channel !== 'string' || !channels.includes(record.channel)) return null
    return {
      channel: record.channel as AiAssistChannel,
      errorCode: typeof record.errorCode === 'string' ? record.errorCode : undefined,
      errorText: typeof record.errorText === 'string' ? record.errorText : undefined,
      occurredAt: typeof record.occurredAt === 'string' ? record.occurredAt : undefined,
    }
  } catch {
    return null
  }
}

export function clearPendingAssist(): void {
  try {
    if (typeof window === 'undefined') return
    window.sessionStorage.removeItem(PENDING_ASSIST_KEY)
  } catch {
    /* ignore */
  }
}

/** 组件内统一取「本次上下文的发生时刻」:优先调用方给的,缺省挂载时取一次。 */
function useOccurredAt(ctx: AiAssistContext): string {
  const [at, setAt] = React.useState(ctx.occurredAt ?? '')
  React.useEffect(() => {
    if (!ctx.occurredAt) setAt(new Date().toISOString())
  }, [ctx.occurredAt])
  return at
}

type AssistState = 'idle' | 'pending' | 'sent' | 'drafted'

/** 「交给 AI」按钮(空态/错误态通用)。 */
export function AiAssistButton({ ctx, className }: { ctx: AiAssistContext; className?: string }) {
  const t = useTranslations('aiAssist')
  const occurredAt = useOccurredAt(ctx)
  const [state, setState] = React.useState<AssistState>('idle')

  const handleClick = React.useCallback(async () => {
    if (state === 'pending' || state === 'sent' || state === 'drafted') return
    setState('pending')
    try {
      const prompt = buildAiAssistPrompt(ctx, t, occurredAt)
      setState((await handoffToAi(prompt)) ? 'sent' : 'drafted')
    } catch {
      setState('idle')
    }
  }, [ctx, occurredAt, state, t])

  if (state === 'sent' || state === 'drafted') {
    return (
      <span
        data-testid="ai-assist-button"
        data-state={state}
        className={cn(
          'inline-flex items-center gap-1.5 text-caption text-muted-foreground',
          className,
        )}
      >
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        {state === 'sent' ? t('assistSent') : t('assistDrafted')}
      </span>
    )
  }

  return (
    <Button
      type="button"
      data-testid="ai-assist-button"
      data-state={state}
      variant="outline"
      size="sm"
      className={className}
      disabled={state === 'pending'}
      onClick={handleClick}
    >
      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{t('assistAction')}</span>
      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
    </Button>
  )
}

type DiagnosisState =
  | { kind: 'anonymous' }
  | { kind: 'loading' }
  | { kind: 'ready'; diagnosis: AiAssistDiagnosis }
  | { kind: 'failed' }

/** 页内 AI 诊断卡(O37):已登录自动发起;未登录存档并给登录续接入口。 */
export function AiDiagnosisCard({
  ctx,
  className,
  actions,
}: {
  ctx: AiAssistContext
  className?: string
  actions?: AiAssistAction[]
}) {
  const t = useTranslations('aiAssist')
  const authenticated = useAuthStore((s) => s.isAuthenticated)
  const occurredAt = useOccurredAt(ctx)
  const [state, setState] = React.useState<DiagnosisState>({ kind: 'anonymous' })
  const [pending, setPending] = React.useState<AiAssistAction | null>(null)
  const attemptedRef = React.useRef(false)
  // 上下文签名:同一页面上 ctx 变了(换了错误)才允许重新自动发起
  const signature = `${ctx.channel}|${ctx.errorCode ?? ''}|${ctx.errorText ?? ''}`

  const run = React.useCallback(async () => {
    setState({ kind: 'loading' })
    const locales = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const
    const htmlLang = typeof document !== 'undefined' ? document.documentElement.lang : ''
    const locale = (locales as readonly string[]).includes(htmlLang) ? htmlLang : undefined
    try {
      const res = await fetchApi<{ diagnosis: AiAssistDiagnosis }>('/api/ai-assist/diagnose', {
        method: 'POST',
        body: JSON.stringify({
          channel: ctx.channel,
          errorCode: ctx.errorCode?.slice(0, 64),
          message: ctx.errorText?.slice(0, 500),
          locale,
          occurredAt,
        }),
      })
      const diagnosis = res.success ? res.data?.diagnosis : undefined
      if (!diagnosis || typeof diagnosis.causeCode !== 'string') {
        setState({ kind: 'failed' })
        return
      }
      setState({ kind: 'ready', diagnosis })
    } catch {
      setState({ kind: 'failed' })
    }
  }, [ctx.channel, ctx.errorCode, ctx.errorText, occurredAt])

  React.useEffect(() => {
    attemptedRef.current = false
  }, [signature])

  React.useEffect(() => {
    if (!authenticated) {
      savePendingAssist(ctx)
      setState({ kind: 'anonymous' })
      return
    }
    if (attemptedRef.current || !occurredAt) return
    attemptedRef.current = true
    void run()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 重跑判据是 signature,不是对象身份
  }, [authenticated, signature, occurredAt, run])

  if (state.kind === 'anonymous') {
    return (
      <section
        data-testid="ai-diagnosis-card"
        data-state="anonymous"
        className={cn(
          'rounded-xl border border-stroke-default bg-card p-4 shadow-elevation-sm',
          className,
        )}
      >
        <div className="flex items-start gap-3">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-foreground text-background"
            aria-hidden="true"
          >
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-body font-semibold text-foreground">{t('diagnosisTitle')}</p>
            <p className="mt-1 text-pretty text-caption leading-relaxed text-muted-foreground">
              {t('diagnosisAnonymousHint')}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href="/login">{t('diagnosisLoginAction')}</Link>
              </Button>
              <AiAssistButton ctx={ctx} />
            </div>
          </div>
        </div>
      </section>
    )
  }

  if (state.kind === 'loading') {
    return (
      <section
        data-testid="ai-diagnosis-card"
        data-state="loading"
        className={cn(
          'flex items-center gap-2.5 rounded-xl border border-stroke-default bg-card p-4 text-caption text-muted-foreground shadow-elevation-sm',
          className,
        )}
        aria-live="polite"
      >
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
        {t('diagnosisLoading')}
      </section>
    )
  }

  if (state.kind === 'failed') {
    return (
      <section
        data-testid="ai-diagnosis-card"
        data-state="failed"
        className={cn(
          'rounded-xl border border-stroke-default bg-card p-4 shadow-elevation-sm',
          className,
        )}
      >
        <p className="text-caption text-muted-foreground">{t('diagnosisFailed')}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => void run()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('diagnosisRetry')}</span>
          </Button>
          <AiAssistButton ctx={ctx} />
        </div>
      </section>
    )
  }

  const { diagnosis } = state
  const steps = diagnosis.stepIds
    .map((id) => stepText(id, t))
    .filter((s): s is string => Boolean(s))

  return (
    <section
      data-testid="ai-diagnosis-card"
      data-state="ready"
      className={cn(
        'rounded-xl border border-stroke-default bg-card p-4 shadow-elevation-sm',
        className,
      )}
      aria-live="polite"
    >
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />
        <p className="text-body font-semibold text-foreground">{t('diagnosisTitle')}</p>
        <span
          data-testid="ai-diagnosis-source"
          className="ml-auto shrink-0 text-caption text-muted-foreground"
        >
          {diagnosis.source === 'ai' ? t('diagnosisSourceAi') : t('diagnosisRulesNote')}
        </span>
      </div>

      <div className="mt-3 space-y-2 text-body">
        <div>
          <p className="text-caption text-muted-foreground">{t('diagnosisCauseLabel')}</p>
          <p data-testid="ai-diagnosis-cause" className="mt-0.5 text-foreground">
            {causeText(diagnosis.causeCode, t)}
          </p>
        </div>
        {diagnosis.aiSummary && (
          <p className="rounded-lg bg-muted px-3 py-2 text-pretty text-label leading-relaxed text-foreground">
            {diagnosis.aiSummary}
          </p>
        )}
        {steps.length > 0 && (
          <div data-testid="ai-diagnosis-steps">
            <p className="text-caption text-muted-foreground">{t('diagnosisStepsLabel')}</p>
            <ol className="mt-1 space-y-1">
              {steps.map((step, index) => (
                <li key={step} className="flex items-start gap-2 text-label text-foreground">
                  <span className="mt-px font-mono text-caption tabular-nums text-muted-foreground">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <AiAssistButton ctx={ctx} />
        {diagnosis.retryable && (
          <Button type="button" size="sm" variant="outline" onClick={() => void run()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('diagnosisRetry')}</span>
          </Button>
        )}
        {actions?.map((action) => (
          <Button
            key={action.id}
            type="button"
            size="sm"
            variant="outline"
            data-testid={`ai-action-${action.id}`}
            onClick={() => {
              if (action.confirm === false) void action.run()
              else setPending(action)
            }}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{action.label}</span>
          </Button>
        ))}
      </div>

      <Dialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('actionConfirmTitle')}</DialogTitle>
          </DialogHeader>
          <p className="text-pretty text-body leading-relaxed text-muted-foreground">
            {t('actionConfirmDesc')}
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setPending(null)}>
              {t('actionCancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                const action = pending
                setPending(null)
                if (action) void action.run()
              }}
            >
              {t('actionConfirmOk')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  )
}

/**
 * 登录成功续接器(整站挂一次,见 GlobalHooksProvider):
 * 登录态翻转后取出未登录时存档的诊断上下文,自动写进对话草稿并发出。
 */
export function AiAssistResumer() {
  const t = useTranslations('aiAssist')
  const authenticated = useAuthStore((s) => s.isAuthenticated)
  const consumedRef = React.useRef(false)

  React.useEffect(() => {
    if (!authenticated || consumedRef.current) return
    const ctx = readPendingAssist()
    if (ctx) {
      consumedRef.current = true
      clearPendingAssist()
      const prompt = buildAiAssistPrompt(ctx, t, ctx.occurredAt ?? new Date().toISOString())
      void handoffToAi(prompt).catch(() => {
        /* 交接失败不阻断登录后主流程;上下文已清,用户仍可在页面点「交给 AI」 */
      })
      return
    }
    // O40(2026-12-03):未登录时点「交给 AI」只把提示词写进 draftInput(不发送),
    // 登录跳转会重建内存但草稿随 chat store 持久化留存 —— 这里负责把它重新端到用户面前:
    // 只打开面板让人看见草稿,不自动发送(用户没有确认过),也不改写草稿一个字。
    consumedRef.current = true
    void Promise.all([import('@/stores/chat'), import('@/stores/ai-panel')])
      .then(([{ useChatStore }, { useAiPanelStore }]) => {
        const { draftInput, draftAutoSend } = useChatStore.getState()
        if (typeof draftInput === 'string' && draftInput.trim().length > 0 && !draftAutoSend) {
          useAiPanelStore.getState().openPanel()
        }
      })
      .catch(() => {
        /* 面板打不开不阻断登录后主流程 */
      })
  }, [authenticated, t])

  return null
}

/**
 * AiAlert —— 页面级错误警示的 AI 版:在既有 Alert 下方补一张诊断卡。
 * 用法与 Alert 完全一致,只多一个必填 ctx;有 onRetry 时一并给出只读刷新动作。
 * 目的:让「已经写了 Alert 的页面」只改一处组件名,就获得 AI 接手入口(§0b)。
 */
export function AiAlert({
  ctx,
  onRetry,
  actions,
  ...props
}: React.ComponentProps<typeof Alert> & {
  ctx: AiAssistContext
  onRetry?: () => void
  actions?: AiAssistAction[]
}) {
  const t = useTranslations('aiAssist')
  const allActions: AiAssistAction[] | undefined =
    actions ??
    (onRetry
      ? [{ id: 'reload', label: t('diagnosisRetry'), confirm: false, run: onRetry }]
      : undefined)
  return (
    <div className="space-y-2">
      <Alert {...props} />
      <AiDiagnosisCard ctx={ctx} actions={allActions} />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
