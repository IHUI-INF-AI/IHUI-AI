// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 「让 AI 帮我去领」的进度面板（2026-12-01 立）。
 *
 * 它不执行任何点击：真正动手的是本机 api 拉起的那个独立浏览器进程（配方白名单）。
 * 这里只做三件事——发起、轮询、把人该做的那一步交回给人。
 *
 * 三条展示纪律：
 * 1. 不吹「全自动」。配方里能替人做到的（开页、找按钮、点开通）照实写，
 *    扫码/验证码/实名一律标成「需要你来做」，别让人以为可以走开。
 * 2. 停在 needs_login / needs_human 不是失败，是流程的必经停点：
 *    用琥珀色提示 + 一个「我已经处理好了」的按钮，不摆红叉。
 * 3. 关掉面板不等于取消任务：窗口还在跑，文案要说清楚，别让人以为点了 X 就停了。
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  LogIn,
  ShieldQuestion,
  X,
} from 'lucide-react'

import {
  getFreeTokenAgentClaimRun,
  resumeFreeTokenAgentClaim,
  startFreeTokenAgentClaim,
  type FreeTokenCardLevel,
  type FreeTokenClaimRun,
  type FreeTokenClaimRunStatus,
  type FreeTokenOffer,
} from '@ihui/api-client'
import { cn } from '@/lib/utils'
import { Button, TapTarget } from '@ihui/ui-react'

/** 还在跑（含停着等人）的状态。 */
const ACTIVE_STATUSES: readonly FreeTokenClaimRunStatus[] = [
  'queued',
  'running',
  'needs_login',
  'needs_human',
]

interface Props {
  offer: FreeTokenOffer
  onClose: () => void
  /** 成功时把卡册等级回传给列表，就地刷新那一张卡 */
  onClaimed: (level: FreeTokenCardLevel, streakCount: number) => void
}

export function FreeTokenClaimDialog({ offer, onClose, onClaimed }: Props) {
  const t = useTranslations('freeAi')

  const [runId, setRunId] = useState<string | null>(null)
  const [run, setRun] = useState<FreeTokenClaimRun | null>(null)
  const [capability, setCapability] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [starting, setStarting] = useState(true)
  const [resuming, setResuming] = useState(false)

  // 一个面板只发起一次。用 ref 挡 StrictMode 的重复挂载：重复发起会开出两个任务。
  const startedRef = useRef(false)
  const claimedRef = useRef(false)

  const onClaimedRef = useRef(onClaimed)
  onClaimedRef.current = onClaimed

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    let alive = true
    void (async () => {
      const res = await startFreeTokenAgentClaim(offer.id)
      if (!alive) return
      setStarting(false)
      if (!res.success) {
        setServerError(res.error ?? '')
        return
      }
      setCapability(res.data.capability)
      setRunId(res.data.runId)
    })()
    return () => {
      alive = false
    }
  }, [offer.id])

  // 轮询：2 秒一次，任务结束即停。不做无限轮询——一个已经结束的任务再问也没新信息。
  useEffect(() => {
    if (!runId) return
    let alive = true
    let timer: ReturnType<typeof setTimeout> | null = null

    const tick = async () => {
      const res = await getFreeTokenAgentClaimRun(runId)
      if (!alive) return
      if (!res.success) {
        setServerError(res.error ?? '')
        return
      }
      const payload = res.data
      setRun(payload)
      if (payload.status === 'succeeded' && payload.claim && !claimedRef.current) {
        claimedRef.current = true
        onClaimedRef.current(payload.claim.cardLevel, payload.claim.streakCount)
      }
      if (ACTIVE_STATUSES.includes(payload.status)) {
        timer = setTimeout(() => void tick(), 2000)
      }
    }

    void tick()
    return () => {
      alive = false
      if (timer) clearTimeout(timer)
    }
  }, [runId])

  const resume = useCallback(async () => {
    if (!runId) return
    setResuming(true)
    const res = await resumeFreeTokenAgentClaim(runId)
    setResuming(false)
    if (!res.success) {
      setServerError(res.error ?? '')
      return
    }
    // 立刻显示「已通知」，下一次轮询会把状态刷新过来
    setRun((prev) => (prev ? { ...prev, resumeRequestedAt: new Date().toISOString() } : prev))
  }, [runId])

  const status = run?.status ?? (starting ? 'queued' : 'failed')
  const active = ACTIVE_STATUSES.includes(status as FreeTokenClaimRunStatus)
  const manualUrl = offer.claimUrl

  return (
    <div
      className="fixed inset-0 z-modal flex items-end justify-center bg-black/50 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={t('claimAgentTitle')}
      data-testid="free-token-claim-dialog"
    >
      <div className="w-full max-w-lg rounded-xl border border-stroke-brand-ai-soft bg-card p-4 shadow-elevation-xl">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-size-badge text-muted-foreground">{offer.provider}</div>
            <h3 className="truncate section-title-sm" title={offer.title}>
              {t('claimAgentTitle')}
            </h3>
          </div>
          <TapTarget
            type="button"
            onClick={onClose}
            aria-label={t('claimAgentClose')}
            className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </TapTarget>
        </header>

        {(capability || offer.agentClaim?.capability) && (
          <p className="mt-2 rounded-md border border-stroke-brand-ai-soft bg-violet-500/5 px-2.5 py-2 text-size-badge leading-relaxed text-violet-200">
            {capability || offer.agentClaim?.capability}
          </p>
        )}

        {/* 进度 */}
        {run && run.stepTotal > 0 && active && (
          <div className="mt-3">
            <div className="flex items-center justify-between text-size-badge text-muted-foreground">
              <span>{t('claimAgentStep', { done: run.stepIndex, total: run.stepTotal })}</span>
              {run.stepLabel && <span className="truncate pl-2">{run.stepLabel}</span>}
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-xs bg-muted">
              <div
                className="h-full rounded-xs bg-violet-400 transition-all"
                style={{
                  width: `${Math.min(100, Math.round((run.stepIndex / Math.max(1, run.stepTotal)) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* 状态 */}
        <div className="mt-3" data-testid="free-token-claim-status">
          {serverError && (
            <div className="flex items-start gap-2 rounded-md border border-stroke-danger-soft bg-rose-500/10 px-2.5 py-2 text-size-badge leading-relaxed text-rose-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          {!serverError && (starting || status === 'queued') && (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t('claimAgentOpening')}
            </div>
          )}

          {!serverError && status === 'running' && (
            <div className="flex items-center gap-2 text-label text-violet-200">
              <Loader2 className="h-4 w-4 animate-spin" />
              {run?.stepLabel || t('claimAgentRunning')}
            </div>
          )}

          {!serverError && status === 'needs_login' && (
            <div className="rounded-md border border-stroke-warning-soft bg-amber-500/10 p-2.5">
              <div className="flex items-center gap-1.5 text-label font-medium text-amber-200">
                <LogIn className="h-3.5 w-3.5" />
                {t('claimAgentNeedsLogin')}
              </div>
              <p className="mt-1 text-size-badge leading-relaxed text-amber-100/90">
                {run?.needsHumanReason || run?.loginHint || t('claimAgentNeedsLoginHint')}
              </p>
            </div>
          )}

          {!serverError && status === 'needs_human' && (
            <div className="rounded-md border border-stroke-warning-soft bg-amber-500/10 p-2.5">
              <div className="flex items-center gap-1.5 text-label font-medium text-amber-200">
                <ShieldQuestion className="h-3.5 w-3.5" />
                {t('claimAgentNeedsHuman')}
              </div>
              <p className="mt-1 text-size-badge leading-relaxed text-amber-100/90">
                {run?.needsHumanReason || t('claimAgentNeedsHumanHint')}
              </p>
            </div>
          )}

          {!serverError && status === 'succeeded' && (
            <div className="rounded-md border border-stroke-success-soft bg-emerald-500/10 p-2.5">
              <div className="flex items-center gap-1.5 text-label font-medium text-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t('claimAgentSuccess')}
              </div>
              {(run?.successHint || run?.claim) && (
                <p className="mt-1 text-size-badge leading-relaxed text-emerald-100/90">
                  {run?.successHint}
                </p>
              )}
            </div>
          )}

          {!serverError && status === 'failed' && (
            <div className="rounded-md border border-stroke-danger-soft bg-rose-500/10 p-2.5">
              <div className="flex items-center gap-1.5 text-label font-medium text-rose-200">
                <AlertTriangle className="h-3.5 w-3.5" />
                {t('claimAgentFailed')}
              </div>
              <p className="mt-1 break-words text-size-badge leading-relaxed text-rose-100/90">
                {run?.error || t('claimAgentFailedHint')}
              </p>
            </div>
          )}
        </div>

        {/* 人该做的那一步 → 一个明确的「继续」 */}
        {(status === 'needs_login' || status === 'needs_human') && !run?.resumeRequestedAt && (
          <Button
            type="button"
            onClick={() => void resume()}
            disabled={resuming}
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-cta px-3 py-2 text-label font-medium text-cta-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            data-testid="free-token-claim-resume"
          >
            {resuming ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {t('claimAgentResume')}
          </Button>
        )}
        {(status === 'needs_login' || status === 'needs_human') && run?.resumeRequestedAt && (
          <p className="mt-2 text-size-badge text-emerald-300">{t('claimAgentResuming')}</p>
        )}

        {/* 最近几步：失败时照着它知道卡在哪 */}
        {run && run.logs.length > 0 && (
          <ul className="mt-3 max-h-32 space-y-0.5 overflow-auto rounded-md border border-stroke-default bg-background p-2 text-size-badge text-muted-foreground">
            {run.logs.map((l, i) => (
              <li
                key={`${l.step ?? i}-${i}`}
                className={cn('truncate', l.ok === false && 'text-rose-300')}
              >
                {l.ok === false ? '×' : '·'} {l.label}
                {l.detail ? ` — ${l.detail}` : ''}
              </li>
            ))}
          </ul>
        )}

        <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5">
          <span className="inline-flex items-center gap-1 text-size-badge text-muted-foreground">
            <Info className="h-3 w-3" />
            {active ? t('claimAgentBgNote') : t('claimAgentCloseNote')}
          </span>
          <div className="flex items-center gap-2">
            {manualUrl && (
              <a
                href={manualUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-size-badge text-primary hover:underline"
              >
                {t('claimAgentGoManual')}
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            )}
            <Button
              variant="outline"
              type="button"
              onClick={onClose}
              className="rounded-md border border-stroke-default px-2.5 py-1 text-size-badge text-muted-foreground transition-colors hover:text-foreground"
            >
              {t('claimAgentClose')}
            </Button>
          </div>
        </footer>
      </div>
    </div>
  )
}

export default FreeTokenClaimDialog
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
