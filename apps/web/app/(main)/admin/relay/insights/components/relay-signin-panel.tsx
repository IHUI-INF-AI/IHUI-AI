// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { Loader2, LogIn } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button } from '@ihui/ui-react'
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
  SIGNIN_STATUS_LABEL,
  signInBrowserCapabilityOf,
  signInCapabilityOf,
  type SignInSession,
} from './relay-signin-types'

/** Magpie 登录会话：桌面内置浏览器登录 → 号池回调导入（2026-12-21 第 172 批）。 */
export function RelaySignInPanel() {
  const [provider, setProvider] = React.useState<RelayWebLoginProvider>('workbuddy')
  const [session, setSession] = React.useState<SignInSession | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState('')
  const seenWindowRef = React.useRef(false)
  const cap = RELAY_WEB_LOGIN[provider]
  const browserCap = signInBrowserCapabilityOf(provider)

  const start = async () => {
    if (!browserCap) {
      setError(cap.kind === 'none' ? cap.reason : '该智能体尚未接入内置浏览器探针')
      return
    }
    if (!isTauri()) {
      setError('内置浏览器登录需在桌面端使用；普通浏览器无法读取登录态。')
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
      setError(e instanceof Error ? toUserFriendlyMessage(e) : '创建登录会话失败')
    } finally {
      setBusy(false)
    }
  }

  const cancel = async (id: string, message = '已取消登录') => {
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
                ? imported.message || '登录态验证失败，请重试'
                : imported.status === 'no_window'
                  ? '登录窗口已关闭，登录未完成'
                  : '登录态尚未就绪，请重试'
            setSession((prev) => (prev ? { ...prev, status: 'failed', error: msg } : prev))
            toast.error(msg)
          } else {
            try {
              const out = await libraryRequest<{ session: SignInSession }>(
                `/api/admin/relay/magpie/signin/${session.id}`,
              )
              setSession(out.session)
              toast.success(
                `已写入号池：新增 ${out.session.result?.imported ?? imported.imported}，更新 ${out.session.result?.updated ?? 0}`,
              )
            } catch {
              setSession((prev) => (prev ? { ...prev, status: 'succeeded' } : prev))
              toast.success(`已写入号池：共 ${imported.imported} 个账号`)
            }
          }
        } else if (probe.status === 'waiting' && probe.windowGone && seenWindowRef.current) {
          stopped = true
          await cancel(session.id, '登录窗已关闭，登录未完成')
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
      void cancel(session.id, '等待 6.5 分钟仍未完成登录，已自动取消')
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
          Magpie 登录（内置浏览器 + 号池）
          <span className="ml-2 text-label font-normal text-muted-foreground">
            平台独占：Web 管理端
          </span>
        </h3>
        <p className="text-label text-muted-foreground">
          复用桌面端内置浏览器打开厂商登录页，探针验证成功后自动回调并把账号写入运营号池； 会话 10
          分钟过期，凭据不回显。
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <label htmlFor="magpie-signin-provider" className="text-label">
            智能体
          </label>
          <select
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
                {signInBrowserCapabilityOf(p) ? '（可用内置浏览器）' : '（未接内置浏览器探针）'}
              </option>
            ))}
          </select>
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
          用内置浏览器登录并导入号池
        </Button>
        {session?.status === 'pending' ? (
          <Button size="sm" variant="outline" onClick={() => void cancel(session.id)}>
            取消登录
          </Button>
        ) : null}
      </div>
      {!browserCap ? (
        <p className="rounded-md bg-muted/40 p-2 text-label text-muted-foreground">
          {cap.kind === 'none' ? cap.reason : '该智能体尚未接入内置浏览器探针'}
        </p>
      ) : !isTauri() ? (
        <p className="text-label text-muted-foreground">当前不是桌面端，内置浏览器登录不可用。</p>
      ) : null}
      {error ? <p className="text-label text-destructive">{error}</p> : null}
      {session ? (
        <div className="space-y-1 rounded-lg bg-muted/40 p-3 text-label">
          <p className="text-body font-medium">
            {session.agent} · {SIGNIN_STATUS_LABEL[session.status]}
          </p>
          <p className="text-muted-foreground">
            会话 {session.id} · 过期时间 {new Date(session.expiresAt).toLocaleTimeString()}
          </p>
          {session.status === 'pending' ? (
            <p className="text-muted-foreground">
              请在弹出的内置浏览器窗口完成登录，页面每 2.5 秒自动检测。
            </p>
          ) : null}
          {session.result ? (
            <p>
              共 {session.result.total} 个：新增 {session.result.imported}，更新{' '}
              {session.result.updated}， 跳过 {session.result.skipped}，失败 {session.result.failed}
            </p>
          ) : null}
          {session.error ? <p className="text-destructive">{session.error}</p> : null}
        </div>
      ) : null}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
