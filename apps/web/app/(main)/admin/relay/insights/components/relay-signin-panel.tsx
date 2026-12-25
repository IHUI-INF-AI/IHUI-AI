// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, LogIn } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, NativeSelect } from '@ihui/ui-react'
import {
  RELAY_WEB_LOGIN,
  RELAY_WEB_LOGIN_PROVIDERS,
  type RelayWebLoginProvider,
} from '@/lib/relay-web-login'
import {
  closeEmbeddedBrowser,
  isTauri,
  magpieBrowserLoginImport,
  openEmbeddedBrowser,
  type MagpieBrowserImportResult,
} from '@/lib/tauri-bridge'
import { libraryRequest } from './agent-library-types'
import {
  SIGNIN_STATUS_KEY,
  signInBrowserCapabilityOf,
  signInCapabilityOf,
  type SignInSession,
} from './relay-signin-types'

/** Magpie 登录会话：桌面内置浏览器登录 → 号池回调导入（2026-12-21 第 172 批）。 */
export function RelaySignInPanel() {
  const t = useTranslations('admin.relaySigninPanel')
  const [provider, setProvider] = React.useState<RelayWebLoginProvider>('workbuddy')
  const [session, setSession] = React.useState<SignInSession | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState('')
  const seenWindowRef = React.useRef(false)
  const cap = RELAY_WEB_LOGIN[provider]
  const browserCap = signInBrowserCapabilityOf(provider)

  const start = async () => {
    if (!browserCap) {
      setError(cap.kind === 'none' ? cap.reason : t('noProbe'))
      return
    }
    if (!isTauri()) {
      setError(t('desktopOnlyError'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await libraryRequest<{ session: SignInSession }>(
        '/api/admin/relay/magpie/signin',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ agent: provider }),
        },
      )
      const openErr = await openEmbeddedBrowser(browserCap.loginUrl, browserCap.tabTitle)
      if (openErr) {
        await libraryRequest(`/api/admin/relay/magpie/signin/${res.session.id}/cancel`, {
          method: 'POST',
        }).catch(() => undefined)
        throw new Error(openErr)
      }
      seenWindowRef.current = false
      setSession(res.session)
    } catch (e) {
      setError(e instanceof Error ? toUserFriendlyMessage(e) : t('createFailed'))
    } finally {
      setBusy(false)
    }
  }

  const cancel = async (id: string, message = t('cancelled')) => {
    setError('')
    await closeEmbeddedBrowser().catch(() => undefined)
    try {
      const res = await libraryRequest<{ session: SignInSession }>(
        `/api/admin/relay/magpie/signin/${id}/cancel`,
        { method: 'POST' },
      )
      setSession(res.session)
    } catch {
      setSession((prev) => (prev ? { ...prev, status: 'cancelled', error: message } : prev))
    }
  }

  React.useEffect(() => {
    if (!session || session.status !== 'pending' || !isTauri()) return
    const sessionCap = signInCapabilityOf(session.agent)
    if (!sessionCap) return
    let stopped = false
    let ticking = false
    const tick = async () => {
      if (stopped || ticking) return
      ticking = true
      try {
        const probe = await sessionCap.probe()
        if (stopped) return
        if (probe.status === 'waiting' && !probe.windowGone) seenWindowRef.current = true
        if (probe.status === 'ok') {
          stopped = true
          // 2026-12-22 第 241 批(F-060 收口):先让 Rust 读 jar 直投(probe 只回账号,
          // 不再带 cookie/token),再关登录标签;顺序反了 jar 没了会直投失败。
          let imported: MagpieBrowserImportResult
          try {
            imported = await magpieBrowserLoginImport({
              provider: session.agent,
              signinId: session.id,
            })
          } finally {
            await closeEmbeddedBrowser().catch(() => undefined)
          }
          if (imported.status !== 'ok') {
            const msg =
              imported.status === 'not_logged_in' || imported.status === 'error'
                ? imported.message || t('verifyFailed')
                : imported.status === 'no_window'
                  ? t('windowClosed')
                  : t('notReady')
            setSession((prev) => (prev ? { ...prev, status: 'failed', error: msg } : prev))
            toast.error(msg)
          } else {
            try {
              const out = await libraryRequest<{ session: SignInSession }>(
                `/api/admin/relay/magpie/signin/${session.id}`,
              )
              setSession(out.session)
              toast.success(
                t('writtenPoolUpdated', {
                  imported: out.session.result?.imported ?? imported.imported,
                  updated: out.session.result?.updated ?? 0,
                }),
              )
            } catch {
              setSession((prev) => (prev ? { ...prev, status: 'succeeded' } : prev))
              toast.success(t('writtenPoolTotal', { count: imported.imported }))
            }
          }
        } else if (probe.status === 'waiting' && probe.windowGone && seenWindowRef.current) {
          stopped = true
          await cancel(session.id, t('windowClosedNotDone'))
        } else if (probe.status === 'error') {
          setError(toUserFriendlyMessage(probe.message))
        }
      } catch {
        // 瞬态（窗口未建好/IPC 注入竞态）：下一轮再试。
      } finally {
        ticking = false
      }
    }
    const timer = setInterval(() => void tick(), 2500)
    const timeout = setTimeout(() => {
      void cancel(session.id, t('timeout'))
    }, 390_000)
    return () => {
      stopped = true
      clearInterval(timer)
      clearTimeout(timeout)
    }
    // cancel 为渲染内闭包，依赖它会导致轮询重建；只跟随会话 id/状态。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id, session?.status, session?.agent])

  return (
    <section
      className="space-y-2 border-t border-line-divider pt-3"
      data-testid="relay-signin-panel"
    >
      <div>
        <h3 className="text-body font-medium">
          {t('title')}
          <span className="ml-2 text-label font-normal text-muted-foreground">
            {t('platformOnly')}
          </span>
        </h3>
        <p className="text-label text-muted-foreground">{t('desc')}</p>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <label htmlFor="magpie-signin-provider" className="text-label">
            {t('providerLabel')}
          </label>
          <NativeSelect
            id="magpie-signin-provider"
            className="h-9 rounded-md border border-line-container bg-background px-2 text-body"
            value={provider}
            disabled={busy || session?.status === 'pending'}
            onChange={(e) => {
              setProvider(e.target.value as RelayWebLoginProvider)
              setError('')
            }}
          >
            {RELAY_WEB_LOGIN_PROVIDERS.map((p) => (
              <option key={p} value={p}>
                {p}
                {signInBrowserCapabilityOf(p) ? t('capAvailable') : t('capUnsupported')}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Button
          size="sm"
          onClick={() => void start()}
          disabled={busy || session?.status === 'pending'}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <LogIn className="h-4 w-4" aria-hidden />
          )}
          {t('loginButton')}
        </Button>
        {session?.status === 'pending' ? (
          <Button size="sm" variant="outline" onClick={() => void cancel(session.id)}>
            {t('cancel')}
          </Button>
        ) : null}
      </div>
      {!browserCap ? (
        <p className="rounded-md bg-muted/40 p-2 text-label text-muted-foreground">
          {cap.kind === 'none' ? cap.reason : t('noProbe')}
        </p>
      ) : !isTauri() ? (
        <p className="text-label text-muted-foreground">{t('notDesktop')}</p>
      ) : null}
      {error ? <p className="text-label text-destructive">{error}</p> : null}
      {session ? (
        <div className="space-y-1 rounded-lg bg-muted/40 p-3 text-label">
          <p className="text-body font-medium">
            {session.agent} · {t(SIGNIN_STATUS_KEY[session.status])}
          </p>
          <p className="text-muted-foreground">
            {t('sessionMeta', {
              id: session.id,
              time: new Date(session.expiresAt).toLocaleTimeString(),
            })}
          </p>
          {session.status === 'pending' ? (
            <p className="text-muted-foreground">{t('pendingHint')}</p>
          ) : null}
          {session.result ? (
            <p>
              {t('resultSummary', {
                total: session.result.total,
                imported: session.result.imported,
                updated: session.result.updated,
                skipped: session.result.skipped,
                failed: session.result.failed,
              })}
            </p>
          ) : null}
          {session.error ? <p className="text-destructive">{session.error}</p> : null}
        </div>
      ) : null}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
