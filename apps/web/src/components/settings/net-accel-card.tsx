// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 「网络加速 · 8K」卡片（桌面端独占）。
 *
 * 一句话：点一下开关，这台电脑上的 YouTube 等境外流量就走「最快免费节点自动切换」，
 * 用户不需要装 Python / 代理软件 —— 证书、免费 WARP 身份、内核、加速器都由桌面端自己准备好。
 * 浏览器里不渲染（没有"本机进程"这回事），由 `isTauriRuntime()` 判定。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Check, Clapperboard, Copy, Gauge, Play, Power, RefreshCw, Smartphone } from 'lucide-react'

import { Loading, Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'

import { isTauriRuntime } from '@/lib/api-base-url'
import { copyTextToClipboard } from '@/lib/clipboard'
import {
  disableNetAccel,
  enableNetAccel,
  getNetAccelStatus,
  getNetAccelSubscription,
  isNetAccelBusyPhase,
  isNetAccelWatchBusy,
  watchNetAccel8k,
  type NetAccelStatus,
} from '@/lib/net-accel'
import { cn } from '@/lib/utils'
import { AiAlert } from '@/components/ai/ai-assist'

const POLL_MS = 1200
const LIVE_POLL_MS = 2000
const RETRY_POLL_MS = 15000

function shortNodeName(name: string): string {
  return name.split('-')[0] ?? name
}

export function NetAccelCard() {
  const t = useTranslations('settings')
  const desktop = React.useMemo(() => isTauriRuntime(), [])
  const [status, setStatus] = React.useState<NetAccelStatus | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [watchBusy, setWatchBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [copied, setCopied] = React.useState(false)
  const [copyError, setCopyError] = React.useState<string | null>(null)
  const [subUrl, setSubUrl] = React.useState('')
  const [subLoading, setSubLoading] = React.useState(true)
  const [subError, setSubError] = React.useState<string | null>(null)
  const copyResetRef = React.useRef<number | null>(null)

  const load = React.useCallback(async () => {
    try {
      setStatus(await getNetAccelStatus())
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [])

  const loadSubscription = React.useCallback(async () => {
    setSubLoading(true)
    setSubError(null)
    try {
      const sub = await getNetAccelSubscription()
      setSubUrl(sub.url)
    } catch (e) {
      setSubError(errorMessage(e))
    } finally {
      setSubLoading(false)
    }
  }, [])

  React.useEffect(() => {
    if (!desktop) return
    void load()
    void loadSubscription()
  }, [desktop, load, loadSubscription])

  React.useEffect(
    () => () => {
      if (copyResetRef.current !== null) window.clearTimeout(copyResetRef.current)
    },
    [],
  )

  // 过渡态（正在准备/启动/停止）与后台自动优选 8K 节点进行中每 1.2 秒复读一次，直到出结果
  const watch = status?.watch
  const auto8k = status?.auto8k === true
  const watchLive = auto8k
    ? watch?.active === true && status?.running !== false
    : watch?.active === true || watch?.phase === 'playing' || isNetAccelWatchBusy(watch?.phase)
  const pending = busy || isNetAccelBusyPhase(status?.phase) || watchLive
  // 自动 8K 失败后看门狗每 10 分钟在后台重试，界面降频慢轮询以便自动恢复后立刻切回成功态。
  const watchRetrying = auto8k && status?.running === true && watch?.phase === 'error'
  React.useEffect(() => {
    if (!desktop) return
    const livePolling = status?.running === true && !pending
    const delay = pending ? POLL_MS : livePolling ? LIVE_POLL_MS : watchRetrying ? RETRY_POLL_MS : 0
    if (!delay) return
    const timer = window.setInterval(() => void load(), delay)
    return () => window.clearInterval(timer)
  }, [desktop, pending, watchRetrying, load, status?.running])

  const toggle = async (on: boolean) => {
    setBusy(true)
    setError(null)
    try {
      setStatus(on ? await enableNetAccel() : await disableNetAccel())
    } catch (e) {
      setError(errorMessage(e))
      await load()
    } finally {
      setBusy(false)
    }
  }

  const watch8k = async () => {
    setWatchBusy(true)
    setError(null)
    try {
      setStatus(await watchNetAccel8k())
    } catch (e) {
      setError(errorMessage(e))
      await load()
    } finally {
      setWatchBusy(false)
    }
  }

  const copyMobileSub = async () => {
    if (!subUrl) {
      setCopyError(t('netAccel.mobileSubLoadFailed'))
      return
    }
    setCopyError(null)
    const ok = await copyTextToClipboard(subUrl)
    if (!ok) {
      setCopied(false)
      setCopyError(t('netAccel.mobileSubCopyFailed'))
      return
    }
    setCopied(true)
    if (copyResetRef.current !== null) window.clearTimeout(copyResetRef.current)
    copyResetRef.current = window.setTimeout(() => setCopied(false), 2200)
  }

  if (!desktop) return null

  const supported = status?.supported === true
  const running = status?.running === true
  const on = running || status?.enabled === true
  const pendingPhase = isNetAccelBusyPhase(status?.phase)
  const disabled = busy || pendingPhase || status === null || !supported
  const watchInProgress = watchBusy || isNetAccelWatchBusy(watch?.phase)
  const watchDisabled = disabled || watchInProgress
  // 服务端 phase=error 时把「开启失败：」前缀去掉，红条标题只要原因
  const phaseError = status?.phase === 'error' ? status.message.replace(/^开启失败：/, '') : null
  const shownError = error ?? phaseError
  const watchError = watch?.phase === 'error' ? watch.message : null
  const nodesCount = status?.nodesCount && status.nodesCount > 0 ? status.nodesCount : 0
  const nodesUpdatedAtMs =
    status?.nodesUpdatedAtMs && status.nodesUpdatedAtMs > 0 ? status.nodesUpdatedAtMs : 0
  const liveSpeedMbps = status?.liveSpeedMbps && status.liveSpeedMbps > 0 ? status.liveSpeedMbps : 0
  const liveSpeedMin =
    status?.liveSpeedMinMbps && status.liveSpeedMinMbps > 0 ? status.liveSpeedMinMbps : 0
  const liveSpeedMax =
    status?.liveSpeedMaxMbps && status.liveSpeedMaxMbps > 0 ? status.liveSpeedMaxMbps : 0
  const liveSpeedSamples =
    status?.liveSpeedSamples && status.liveSpeedSamples > 0 ? status.liveSpeedSamples : 0
  const hasSpeedRange = liveSpeedMin > 0 && liveSpeedMax > 0
  const rangeCapable = status != null && 'liveSpeedMaxMbps' in status
  const liveSpeedStable = status?.liveSpeedStable === true
  const liveSpeedTone = liveSpeedStable
    ? 'text-emerald-600'
    : liveSpeedSamples >= 3
      ? 'text-red-600'
      : 'text-muted-foreground'
  const liveSpeedUpdatedAtMs =
    status?.liveSpeedUpdatedAtMs && status.liveSpeedUpdatedAtMs > 0
      ? status.liveSpeedUpdatedAtMs
      : 0
  const liveSpeedTime = liveSpeedUpdatedAtMs
    ? new Intl.DateTimeFormat(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date(liveSpeedUpdatedAtMs))
    : ''
  const nodesTime = nodesUpdatedAtMs
    ? new Intl.DateTimeFormat(undefined, {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(nodesUpdatedAtMs))
    : ''

  return (
    <Card data-testid="net-accel-card">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-title">
          <Gauge className="h-4 w-4 text-muted-foreground" aria-hidden />
          {t('netAccel.title')}
        </CardTitle>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('netAccel.refresh')}
            disabled={busy}
            onClick={() => {
              void load()
              void loadSubscription()
            }}
          >
            <RefreshCw className={cn('h-4 w-4', pending && 'animate-spin')} aria-hidden />
          </Button>
          <Button
            size="sm"
            data-testid="net-accel-toggle"
            disabled={disabled}
            onClick={() => void toggle(!on)}
          >
            {busy || pendingPhase ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <Power className="h-4 w-4" aria-hidden />
            )}
            {pendingPhase
              ? status?.phase === 'stopping'
                ? t('netAccel.disabling')
                : t('netAccel.enabling')
              : on
                ? t('netAccel.disable')
                : t('netAccel.enable')}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-label text-muted-foreground">{t('netAccel.hint')}</p>
        {shownError ? (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.settings.error' }}
            variant="danger"
            title={shownError}
            closable
          />
        ) : null}
        {status && !supported ? (
          <p className="text-label text-muted-foreground">{t('netAccel.unsupported')}</p>
        ) : null}
        {status && supported ? (
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label">
              <span
                data-testid="net-accel-state"
                className={cn(
                  'inline-flex items-center gap-1 font-medium',
                  running ? 'text-emerald-600' : 'text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'inline-block h-2 w-2 rounded-full',
                    running ? 'bg-emerald-500' : 'bg-muted-foreground',
                  )}
                  aria-hidden
                />
                {running ? t('netAccel.running') : t('netAccel.stopped')}
              </span>
              <span className="text-muted-foreground tabular-nums">
                {t('netAccel.portLabel', { port: status.mixedPort })}
              </span>
              {status.systemProxy ? (
                <span className="text-muted-foreground">{t('netAccel.systemProxyOn')}</span>
              ) : null}
            </div>
            {!running && status.message ? (
              <p className="text-label text-muted-foreground" data-testid="net-accel-message">
                {status.message}
              </p>
            ) : null}
            {running && status.message ? (
              <p className="text-label text-muted-foreground" data-testid="net-accel-message">
                {status.message}
              </p>
            ) : null}
            {running ? (
              <div
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-line-container bg-muted p-2.5 text-label"
                data-testid="net-accel-live-speed"
              >
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Gauge className="h-4 w-4 text-muted-foreground" aria-hidden />
                  {hasSpeedRange || rangeCapable
                    ? t('netAccel.liveSpeedRangeLabel')
                    : t('netAccel.liveSpeedLabel')}
                </span>
                {hasSpeedRange ? (
                  <>
                    <span
                      data-testid="net-accel-live-speed-value"
                      className={cn('font-semibold tabular-nums', liveSpeedTone)}
                    >
                      {liveSpeedSamples > 1
                        ? t('netAccel.liveSpeedRangeValue', {
                            min: liveSpeedMin.toFixed(1),
                            max: liveSpeedMax.toFixed(1),
                          })
                        : t('netAccel.liveSpeedValue', { speed: liveSpeedMax.toFixed(1) })}
                    </span>
                    <span
                      className="text-muted-foreground"
                      data-testid="net-accel-live-speed-source"
                    >
                      {t('netAccel.liveSpeedPool', { count: liveSpeedSamples })}
                    </span>
                    <span
                      data-testid="net-accel-live-speed-state"
                      className={cn('font-medium', liveSpeedTone)}
                    >
                      {liveSpeedSamples >= 3
                        ? liveSpeedStable
                          ? t('netAccel.liveSpeedStable')
                          : t('netAccel.liveSpeedNotStable')
                        : t('netAccel.liveSpeedAccumulating', { count: liveSpeedSamples })}
                    </span>
                    {liveSpeedTime ? (
                      <span className="text-muted-foreground">
                        {t('netAccel.liveSpeedUpdatedAt', { time: liveSpeedTime })}
                      </span>
                    ) : null}
                  </>
                ) : liveSpeedMbps > 0 ? (
                  <>
                    <span
                      data-testid="net-accel-live-speed-value"
                      className="font-semibold tabular-nums text-emerald-600"
                    >
                      {t('netAccel.liveSpeedValue', { speed: liveSpeedMbps.toFixed(1) })}
                    </span>
                    {status?.liveSpeedNode ? (
                      <span
                        className="text-muted-foreground"
                        data-testid="net-accel-live-speed-node"
                      >
                        {t('netAccel.liveSpeedNode', {
                          node: shortNodeName(status.liveSpeedNode),
                        })}
                      </span>
                    ) : null}
                    {liveSpeedTime ? (
                      <span className="text-muted-foreground">
                        {t('netAccel.liveSpeedUpdatedAt', { time: liveSpeedTime })}
                      </span>
                    ) : null}
                  </>
                ) : (
                  <span data-testid="net-accel-live-speed-value" className="text-muted-foreground">
                    {rangeCapable
                      ? t('netAccel.liveSpeedRangeMeasuring')
                      : t('netAccel.liveSpeedMeasuring')}
                  </span>
                )}
                <span className="text-muted-foreground">
                  {hasSpeedRange || rangeCapable
                    ? t('netAccel.liveSpeedRangeHint')
                    : t('netAccel.liveSpeedHint')}
                </span>
              </div>
            ) : null}
            {running && auto8k ? (
              <div
                className="space-y-1 rounded-md border border-line-container p-2.5"
                data-testid="net-accel-auto8k"
              >
                <p className="text-label font-medium">{t('netAccel.auto8kTitle')}</p>
                <p
                  data-testid="net-accel-auto8k-status"
                  className={cn(
                    'text-label',
                    watch?.phase === 'error' ? 'text-red-600' : 'text-muted-foreground',
                  )}
                >
                  {watch?.phase === 'error'
                    ? t('netAccel.auto8kFailed', {
                        reason: watch.message.replace(/^8K 自动优选暂时未完成：/, ''),
                      })
                    : watch?.phase === 'ready' && watch.node
                      ? t('netAccel.auto8kReady', {
                          count: watch.cleanNodes,
                          node: shortNodeName(watch.node),
                        })
                      : watch?.active && watch.phase === 'probing' && watch.tried > 0
                        ? t('netAccel.auto8kProgress', {
                            done: watch.tried,
                            clean: watch.cleanNodes,
                          })
                        : t('netAccel.auto8kRunning')}
                </p>
              </div>
            ) : null}
            {running && !auto8k ? (
              <div
                className="space-y-2 rounded-md border border-line-container p-2.5"
                data-testid="net-accel-watch-panel"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    data-testid="net-accel-watch-8k"
                    disabled={watchDisabled}
                    onClick={() => void watch8k()}
                  >
                    {watchInProgress ? (
                      <Loading iconOnly size="md" className="h-4 w-4" />
                    ) : watch?.phase === 'playing' ? (
                      <Clapperboard className="h-4 w-4" aria-hidden />
                    ) : (
                      <Play className="h-4 w-4" aria-hidden />
                    )}
                    {watchInProgress
                      ? t('netAccel.watchLoading')
                      : watch?.phase === 'playing'
                        ? t('netAccel.watchAgain')
                        : t('netAccel.watch8k')}
                  </Button>
                  <span className="text-label text-muted-foreground">
                    {t('netAccel.watchHint')}
                  </span>
                </div>
                {watch && watch.phase !== 'idle' && watch.phase !== 'error' ? (
                  <p
                    data-testid="net-accel-watch-status"
                    className={cn(
                      'text-label',
                      watch.phase === 'playing' ? 'text-emerald-600' : 'text-muted-foreground',
                    )}
                  >
                    {watch.message}
                  </p>
                ) : null}
                {watchError ? (
                  <p className="text-label text-red-600" data-testid="net-accel-watch-error">
                    {watchError}
                  </p>
                ) : null}
              </div>
            ) : null}
            <div
              className="space-y-2 rounded-md border border-line-container p-2.5"
              data-testid="net-accel-mobile-sub"
            >
              <p className="flex items-center gap-1.5 text-label font-medium">
                <Smartphone className="h-4 w-4 text-muted-foreground" aria-hidden />
                {t('netAccel.mobileSubTitle')}
              </p>
              <p className="text-label text-muted-foreground">{t('netAccel.mobileSubHint')}</p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                <code
                  data-testid="net-accel-mobile-sub-url"
                  className="min-w-0 flex-1 select-all break-all rounded-md border border-line-container bg-muted px-2 py-1.5 font-mono text-[11px] leading-relaxed"
                >
                  {subLoading
                    ? t('netAccel.mobileSubLoading')
                    : subUrl || t('netAccel.mobileSubLoadFailed')}
                </code>
                <Button
                  size="sm"
                  className="shrink-0"
                  data-testid="net-accel-copy-mobile-sub"
                  disabled={subLoading || !subUrl}
                  onClick={() => void copyMobileSub()}
                >
                  {copied ? (
                    <Check className="h-4 w-4" aria-hidden />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden />
                  )}
                  {copied ? t('netAccel.mobileSubCopied') : t('netAccel.mobileSubCopy')}
                </Button>
              </div>
              {copyError ? (
                <p className="text-label text-red-600" data-testid="net-accel-copy-error">
                  {copyError}
                </p>
              ) : null}
              {subError ? (
                <p className="text-label text-red-600" data-testid="net-accel-sub-error">
                  {t('netAccel.mobileSubLoadFailed')}：{subError}
                </p>
              ) : null}
              <p
                className="text-label text-muted-foreground"
                data-testid="net-accel-mobile-sub-meta"
              >
                {t('netAccel.mobileSubAutoUpdate')}
                {nodesCount > 0
                  ? nodesUpdatedAtMs
                    ? ` · ${t('netAccel.mobileSubUpdatedAt', { time: nodesTime, count: nodesCount })}`
                    : ` · ${t('netAccel.mobileSubNodes', { count: nodesCount })}`
                  : null}
              </p>
            </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
