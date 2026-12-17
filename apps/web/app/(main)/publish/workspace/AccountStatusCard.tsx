// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 作品库顶部的授权卡 — 登录态、到期时间、扫码区。
 * 逻辑全部在页面侧,这里只做展示与回调,避免授权状态机被 UI 拆散。
 */
import * as React from 'react'
import { Button } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { Loader2, LogOut, QrCode, RefreshCw, ShieldCheck, ShieldAlert } from 'lucide-react'

import type { DouyinAuthStatus } from './types'

export type LoginPhase = 'idle' | 'loading' | 'waiting' | 'expired' | 'success'

interface AccountStatusCardProps {
  status: DouyinAuthStatus | null
  statusLoading: boolean
  loginPhase: LoginPhase
  qrUrl: string | null
  loggingOut: boolean
  onRefresh: () => void
  onLogin: () => void
  onLogout: () => void
}

export function AccountStatusCard({
  status,
  statusLoading,
  loginPhase,
  qrUrl,
  loggingOut,
  onRefresh,
  onLogin,
  onLogout,
}: AccountStatusCardProps) {
  const t = useTranslations('publish.workspace')
  const loggedIn = Boolean(status?.loggedIn)
  const showQr = loginPhase === 'waiting' || loginPhase === 'expired' || loginPhase === 'loading'
  const [now, setNow] = React.useState<number | null>(null)

  // 票据约 6 小时到期；提前 30 分钟提醒，避免用户读到一半突然失效。
  React.useEffect(() => {
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const expiresAtMs = status?.expiresAt ? new Date(status.expiresAt).getTime() : Number.NaN
  const expiresSoon =
    loggedIn &&
    now !== null &&
    Number.isFinite(expiresAtMs) &&
    expiresAtMs > now &&
    expiresAtMs - now <= 30 * 60 * 1000

  if (statusLoading) {
    return (
      <div className="rounded-lg bg-card p-3 shadow-elevation-sm">
        <p className="flex items-center gap-2 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('loginWaiting')}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-2 rounded-lg bg-card p-3 shadow-elevation-sm">
      <div className="flex flex-wrap items-center gap-2 text-body">
        {loggedIn ? (
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
        ) : (
          <ShieldAlert className="h-4 w-4 text-amber-500" />
        )}
        <span>{loggedIn ? t('statusLoggedIn') : t('statusLoggedOut')}</span>
        {status?.expiresAt && (
          <span className="text-label text-muted-foreground">
            {t('expiresAtLabel')} {new Date(status.expiresAt).toLocaleString()}
          </span>
        )}
        <div className="ml-auto flex gap-2">
          <Button
            variant="outline"
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-stroke-default px-2.5 py-1 text-label hover:bg-accent/50"
            onClick={onRefresh}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t('refresh')}
          </Button>
          <Button
            type="button"
            className="inline-flex items-center gap-1 rounded-md bg-cta px-2.5 py-1 text-label text-cta-foreground hover:opacity-90"
            onClick={onLogin}
            disabled={loginPhase === 'loading' || loginPhase === 'waiting'}
          >
            <QrCode className="h-3.5 w-3.5" />
            {loggedIn ? t('relogin') : t('login')}
          </Button>
          {loggedIn && (
            <Button
              variant="outline"
              type="button"
              className="inline-flex items-center gap-1 rounded-md border border-stroke-danger/40 px-2.5 py-1 text-label text-destructive hover:bg-destructive/10 disabled:opacity-50"
              onClick={onLogout}
              disabled={loggingOut}
            >
              {loggingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              {t('logout')}
            </Button>
          )}
        </div>
      </div>

      {!loggedIn && <p className="text-label text-muted-foreground">{t('expiresHint')}</p>}
      {loggedIn && <p className="text-label text-muted-foreground">{t('isolatedHint')}</p>}
      {expiresSoon && <p className="text-label text-amber-600">{t('expiresSoon')}</p>}

      {showQr && (
        <div className="flex flex-col items-center gap-2 rounded-md bg-muted/40 p-3">
          <span className="text-label font-medium">{t('loginTitle')}</span>
          {qrUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- 服务端 CLI 生成的二维码,只能走 blob URL
            <img src={qrUrl} alt="Douyin QR" className="h-44 w-44 rounded-md bg-white p-1" />
          ) : (
            <div className="h-44 w-44 animate-pulse rounded-md bg-muted" />
          )}
          <span className="text-label text-muted-foreground">
            {loginPhase === 'expired' ? t('loginExpired') : t('loginWaiting')}
          </span>
          {loginPhase === 'expired' && (
            <button
              type="button"
              className="text-label text-primary hover:underline"
              onClick={onLogin}
            >
              {t('retryQr')}
            </button>
          )}
        </div>
      )}

      {loginPhase === 'success' && (
        <p className="text-label text-emerald-600">{t('loginSuccess')}</p>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
