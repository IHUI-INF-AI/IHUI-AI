// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Check, ShieldCheck, Sparkles, XCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'

import { cn } from '@/lib/utils'

export type OAuthStatus = 'loading' | 'success' | 'error'

interface OAuthStatusViewProps {
  status: OAuthStatus
  /** 已本地化的渠道名(第三方 / Google / Apple) */
  providerName: string
  /** 失败原因(后端原文或本地化兜底) */
  message: string
  /** 把失败上下文交给 AI 助手;返回是否已直接发出(未登录只预填时为 false) */
  onAskAi: (prompt: string) => Promise<boolean> | boolean
}

/** 本次回调发生的时刻,失败态用于给支持侧定位;只在客户端取值,避免 SSR/水合不一致 */
function useCallbackTime(): string {
  const [time, setTime] = React.useState('—')
  React.useEffect(() => {
    const now = new Date()
    setTime(
      `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
        now.getSeconds(),
      ).padStart(2, '0')}`,
    )
  }, [])
  return time
}

/**
 * OAuth 回调状态视图(2026-11-27 终版)
 *
 * 结构:页头(hero)+ 证据卡,先给结论、再给证据与行动。
 *
 *   ① 页头:56px 状态徽标 + 「认证中心」眉标 + 状态 chip + 24px 结论 + 一句说明;
 *   ② 失败态:左卡「失败原因 / 操作 / 渠道·时间 / 加密说明」,右卡「接下来可以」三步;
 *      流程态:一张卡只放三段式轨迹与加密说明。
 *
 * 卡片 1px 全边框 + 微阴影,与 shell-panel 白面形成「面板 → 卡片」两级,
 * 不靠大灰底撑层级;灰色只留在「失败原因」凹槽。
 */
export function OAuthStatusView({ status, providerName, message, onAskAi }: OAuthStatusViewProps) {
  const t = useTranslations('oAuthCallbackPage')
  const time = useCallbackTime()

  const title =
    status === 'error'
      ? t('failedTitle')
      : status === 'success'
        ? t('successTitle')
        : t('loadingTitle')

  const description =
    status === 'error'
      ? t('failedDescription')
      : status === 'success'
        ? t('successDescription')
        : t('loadingDescription', { provider: providerName })

  const tileClass =
    status === 'error'
      ? 'bg-destructive/10 text-destructive'
      : status === 'success'
        ? 'bg-success/10 text-success'
        : 'bg-muted text-foreground'

  const chip =
    status === 'error'
      ? {
          label: t('statusFailed'),
          cls: 'bg-destructive/10 text-destructive',
          dot: 'bg-destructive',
        }
      : status === 'success'
        ? { label: t('statusDone'), cls: 'bg-success/10 text-success', dot: 'bg-success' }
        : {
            label: t('statusProcessing'),
            cls: 'bg-muted text-foreground',
            dot: 'bg-foreground animate-pulse',
          }

  return (
    <div role="status" className="mx-auto flex w-full max-w-[712px] flex-col">
      <header className="mb-6 flex items-start gap-4">
        <span
          className={cn(
            'flex h-14 w-14 shrink-0 items-center justify-center rounded-lg',
            tileClass,
          )}
          aria-hidden="true"
        >
          {status === 'error' && <XCircle className="h-7 w-7" />}
          {status === 'success' && <Check className="h-7 w-7" />}
          {status === 'loading' && (
            <span className="h-7 w-7 animate-spin rounded-full border-2 border-stroke-default border-t-brand-accent-deep" />
          )}
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <div className="flex items-center gap-2">
            <p className="text-label text-muted-foreground">{t('pageEyebrow')}</p>
            <span
              className={cn(
                'hidden shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-caption min-[560px]:inline-flex',
                chip.cls,
              )}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', chip.dot)} aria-hidden="true" />
              {chip.label}
            </span>
          </div>
          <h1 className="mt-1 text-display font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 max-w-[34rem] text-pretty text-body leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
      </header>

      {status === 'error' ? (
        <div className="flex flex-col gap-4">
          <ErrorEvidence providerName={providerName} message={message} time={time} />
          <AiHandoff providerName={providerName} message={message} time={time} onAskAi={onAskAi} />
        </div>
      ) : (
        <FlowEvidence status={status} />
      )}
    </div>
  )
}

function ErrorEvidence({
  providerName,
  message,
  time,
}: {
  providerName: string
  message: string
  time: string
}) {
  const t = useTranslations('oAuthCallbackPage')

  return (
    <div className="grid items-start gap-4 min-[720px]:grid-cols-[minmax(0,1fr)_232px]">
      <section className="flex flex-col rounded-xl border border-stroke-default bg-card p-6 shadow-elevation-sm">
        <h2 className="text-body font-semibold text-foreground">{t('reasonLabel')}</h2>

        <div className="mt-3 rounded-lg bg-muted px-4 py-3">
          <p className="break-words text-body leading-relaxed">{message}</p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Button asChild size="lg">
            <Link href="/login">{t('backToLogin')}</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/">{t('backToHome')}</Link>
          </Button>
        </div>

        <dl className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-1 text-caption text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <dt>{t('metaChannel')}</dt>
            <dd className="text-foreground">{providerName}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt>{t('metaTime')}</dt>
            <dd className="font-mono tabular-nums text-foreground">{time}</dd>
          </div>
        </dl>

        <p className="mt-6 flex items-start gap-1.5 text-caption text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t('securityNote')}</span>
        </p>
      </section>

      <aside className="flex flex-col rounded-xl border border-stroke-default bg-card p-5 shadow-elevation-sm">
        <h2 className="text-body font-semibold text-foreground">{t('nextStepsTitle')}</h2>

        <ol className="mt-5 space-y-5">
          {[t('step1'), t('step2'), t('step3')].map((step, index) => (
            <li key={step} className="flex items-start gap-3">
              <span className="mt-px font-mono text-caption leading-5 tabular-nums text-muted-foreground">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="text-label leading-5 text-foreground">{step}</span>
            </li>
          ))}
        </ol>

        <div className="mt-auto pt-6">
          <p className="text-caption text-muted-foreground">{t('stillFailing')}</p>
          <Link
            href="/contact"
            className="mt-1 inline-flex items-center gap-1 text-label font-medium text-foreground underline-offset-4 hover:underline"
          >
            {t('supportLink')}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </aside>
    </div>
  )
}

/**
 * AI 接力条:失败不是死胡同 —— 把错误原文、渠道、时间整段交给助手,
 * 让它解释原因并给出下一步。为 AI Super App 的每个失败态提供"交给 AI"入口
 * (定位见 AGENTS.md §2)。真实交接动作由 handler 注入,本组件只负责文案与形态。
 */
function AiHandoff({
  providerName,
  message,
  time,
  onAskAi,
}: {
  providerName: string
  message: string
  time: string
  onAskAi: (prompt: string) => Promise<boolean> | boolean
}) {
  const t = useTranslations('oAuthCallbackPage')
  const [handoff, setHandoff] = React.useState<'sent' | 'drafted' | null>(null)
  const [pending, setPending] = React.useState(false)

  const prompt = t('aiPrompt', { provider: providerName, message, time })

  const handleClick = React.useCallback(async () => {
    if (pending) return
    setPending(true)
    try {
      setHandoff((await onAskAi(prompt)) ? 'sent' : 'drafted')
    } finally {
      setPending(false)
    }
  }, [onAskAi, pending, prompt])

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-stroke-default bg-card p-5 shadow-elevation-sm min-[720px]:flex-row min-[720px]:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-foreground text-background"
          aria-hidden="true"
        >
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-body font-semibold text-foreground">{t('aiAssistTitle')}</p>
          <p className="mt-1 text-pretty text-caption leading-relaxed text-muted-foreground">
            {handoff === 'sent'
              ? t('aiAssistSent')
              : handoff === 'drafted'
                ? t('aiAssistDrafted')
                : t('aiAssistDescription')}
          </p>
        </div>
      </div>
      {handoff ? (
        <span className="inline-flex shrink-0 items-center gap-1.5 text-caption text-muted-foreground">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          {t('aiAssistDone')}
        </span>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="shrink-0"
          disabled={pending}
          onClick={handleClick}
        >
          <span>{t('aiAssistAction')}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      )}
    </section>
  )
}

function FlowEvidence({ status }: { status: 'loading' | 'success' }) {
  const t = useTranslations('oAuthCallbackPage')
  const currentStep = status === 'success' ? 2 : 1
  const steps = [t('stepAuthorize'), t('stepVerify'), t('stepEnter')]

  return (
    <section className="rounded-xl border border-stroke-default bg-card p-6 shadow-elevation-sm">
      <h2 className="text-body font-semibold text-foreground">{t('progressLabel')}</h2>

      <div className="mt-4 grid w-full grid-cols-3 gap-3">
        {steps.map((step, index) => {
          const reached = index <= currentStep
          const active = index === currentStep
          return (
            <div key={step} className="flex min-w-0 flex-col gap-2">
              <span
                className={cn(
                  'h-1 w-full rounded-xs transition-colors',
                  reached ? 'bg-foreground' : 'bg-muted',
                )}
              />
              <span className="flex items-baseline gap-1.5 text-caption">
                <span className="font-mono tabular-nums text-muted-foreground">{index + 1}</span>
                <span
                  className={cn(
                    'truncate',
                    active
                      ? 'font-medium text-foreground'
                      : reached
                        ? 'text-foreground'
                        : 'text-muted-foreground',
                  )}
                >
                  {step}
                </span>
              </span>
            </div>
          )
        })}
      </div>

      <p className="mt-5 flex items-start gap-1.5 text-caption text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t('securityNote')}</span>
      </p>
    </section>
  )
}

/**
 * Suspense 首帧骨架:与真实页头同形的徽标 + 两行占位,分包到位后原地替换,无跳变。
 * 不写任何文案(服务端渲染时拿不到客户端 locale,写死中文会进 scan-hardcoded-zh 账)。
 */
export function OAuthStatusSkeleton() {
  return (
    <div aria-busy="true" className="mx-auto flex w-full max-w-[712px] flex-col">
      <div className="flex items-start gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-muted">
          <span
            className="h-7 w-7 animate-spin rounded-full border-2 border-stroke-default border-t-brand-accent-deep"
            aria-hidden="true"
          />
        </span>
        <div className="flex-1 pt-1">
          <span className="block h-3 w-20 rounded-xs bg-muted" />
          <span className="mt-2 block h-6 w-44 rounded-xs bg-muted" />
          <span className="mt-3 block h-3 w-72 rounded-xs bg-muted" />
        </div>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-4 min-[720px]:grid-cols-[minmax(0,1fr)_232px]">
        <span className="h-40 rounded-xl border border-stroke-default bg-card" />
        <span className="h-40 rounded-xl border border-stroke-default bg-card" />
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
