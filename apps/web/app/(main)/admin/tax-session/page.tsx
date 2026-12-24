// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { formatLocalYmdHm } from '@ihui/shared/utils/date-utils'

/**
 * 电子税务局会话托管（2026-12-15 立）。
 *
 * 解决一件事：税局每次登录都要「账号密码 → 文字点选 → 短信验证 → 身份确认」，
 * 人工重复走四步没有意义。本页把登录参数与企业会话加密托管在号池里，
 * 供办税代办长期复用；会话过期时在这里重新接入一次即可。
 *
 * 明文凭据只在服务端内存出现，本页只显示脱敏后的账号与统一社会信用代码。
 */

import * as React from 'react'
import { toast } from '@/components/common/Toaster'
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react'

import { apiOrThrow as api } from '@/lib/api'
import { AdminPageTitle, PageShell } from '@/components/common'
import { dockedBrowserNavigate, dockedBrowserNewTab } from '@/lib/tauri-bridge'
import { Button, Input } from '@ihui/ui-react'

const BASE = '/api/admin/tax-session'

/** 税局业务登录页（吉林省电子税务局）。只在内置浏览器里打开。 */
const TAX_LOGIN_URL = 'https://etax.jilin.chinatax.gov.cn:8443/loginb/'

interface TaxSessionView {
  accountKey: string
  platform: string
  displayName: string | null
  sessionState: string
  lastProbeAt: string | null
  lastOkAt: string | null
  nextProbeAt: string | null
  expiresAt: string | null
  consecutiveFailures: number
  probeIntervalMinutes: number
  lastError: string | null
  maskedLoginName: string | null
  nsrsbhMasked: string | null
  companyName: string | null
  loginPerson: string | null
  identityType: string | null
  bureauName: string | null
  hasToken: boolean
  cookieCount: number
  updatedAt: string
}

const STATE_LABEL_KEY: Record<string, string> = {
  healthy: 'stateHealthy',
  degraded: 'stateDegraded',
  reauth_required: 'stateReauth',
  unknown: 'stateUnknown',
}

const STATE_CLASS: Record<string, string> = {
  healthy: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  degraded: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  reauth_required: 'bg-red-500/10 text-red-600 dark:text-red-400',
  unknown: 'border-line-container bg-muted text-muted-foreground',
}

const inputCls =
  'flex h-9 w-full rounded-md border border-line-container bg-background px-3 py-1 text-sm shadow-elevation-sm outline-none transition focus-visible:ring-1 focus-visible:ring-line-focus'

function fmt(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return formatLocalYmdHm(d)
}

export default function TaxSessionPage() {
  const translate = useTranslations('admin.taxSession')
  const [rows, setRows] = React.useState<TaxSessionView[]>([])
  const [loading, setLoading] = React.useState(true)
  const [probing, setProbing] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [syncing, setSyncing] = React.useState(false)
  const [formOpen, setFormOpen] = React.useState(false)

  const [loginName, setLoginName] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [nsrsbh, setNsrsbh] = React.useState('')
  const [companyName, setCompanyName] = React.useState('')
  const [loginPerson, setLoginPerson] = React.useState('')
  const [djxh, setDjxh] = React.useState('')
  const [token, setToken] = React.useState('')

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const list = await api<TaxSessionView[]>(BASE)
      setRows(Array.isArray(list) ? list : [])
    } catch (e) {
      toast.error(translate('loadFailed', { msg: toUserFriendlyMessage(e) }))
    } finally {
      setLoading(false)
    }
  }, [translate])

  React.useEffect(() => {
    void load()
  }, [load])

  const probe = async (accountKey: string) => {
    setProbing(true)
    try {
      const r = await api<{ state: string; reason: string }>(`${BASE}/probe`, {
        method: 'POST',
        body: JSON.stringify({ accountKey }),
      })
      if (r.state === 'healthy') toast.success(r.reason)
      else toast.warning(r.reason)
      await load()
    } catch (e) {
      toast.error(translate('probeFailed', { msg: toUserFriendlyMessage(e) }))
    } finally {
      setProbing(false)
    }
  }

  /**
   * 在项目桌面端的内置浏览器里直接打开税局登录页（2026-12-15 立）。
   *
   * 铁律：不新开 Chrome、不起测试窗口。唯一合法载体是项目内置浏览器，
   * 所以这里只调桌面端宿主的 embedded_browser_open，浏览器内核由项目自己提供。
   * 登录完成后回到本页点「同步会话」，把 Cookie 收进号池。
   */
  const openBuiltinLogin = async () => {
    // 走右侧工作区的停靠浏览器（与项目日常浏览同一个载体），不新开窗口、不弹独立浏览器
    const navErr = await dockedBrowserNavigate(TAX_LOGIN_URL)
    if (!navErr) {
      toast.success(translate('openedDocked'))
      return
    }
    const tabErr = await dockedBrowserNewTab(TAX_LOGIN_URL)
    if (!tabErr) {
      toast.success(translate('openedTab'))
      return
    }
    toast.error(translate('openFailed', { err: tabErr }))
  }

  /** 只读内置浏览器的 Cookie 库，把税局会话收进号池（不起任何浏览器进程）。 */
  const syncBuiltin = async () => {
    setSyncing(true)
    try {
      const r = await api<{ ok: boolean; reason: string; cookieCount: number }>(
        `${BASE}/sync-builtin`,
        { method: 'POST', body: JSON.stringify({ accountKey: rows[0]?.accountKey ?? 'admin' }) },
      )
      if (r.ok) toast.success(translate('synced', { count: r.cookieCount }))
      else toast.warning(r.reason)
      await load()
    } catch (e) {
      toast.error(translate('syncFailed', { msg: toUserFriendlyMessage(e) }))
    } finally {
      setSyncing(false)
    }
  }

  const save = async () => {
    if (!loginName.trim() || !password || !nsrsbh.trim()) {
      toast.error(translate('fillRequired'))
      return
    }
    setSaving(true)
    try {
      await api(BASE, {
        method: 'POST',
        body: JSON.stringify({
          accountKey: 'admin',
          loginName: loginName.trim(),
          password,
          nsrsbh: nsrsbh.trim(),
          companyName: companyName.trim() || undefined,
          loginPerson: loginPerson.trim() || undefined,
          djxh: djxh.trim() || undefined,
          token: token.trim() || undefined,
        }),
      })
      toast.success(translate('saved'))
      setFormOpen(false)
      setPassword('')
      setToken('')
      await load()
    } catch (e) {
      toast.error(translate('saveFailed', { msg: toUserFriendlyMessage(e) }))
    } finally {
      setSaving(false)
    }
  }

  const primary = rows[0]

  return (
    <PageShell adminSurface className="space-y-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <AdminPageTitle className="text-display font-semibold tracking-tight">
            {translate('heading')}
          </AdminPageTitle>
          <p className="font-[weight:inherit] mt-1 text-body text-muted-foreground">
            {translate('subtitle')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void openBuiltinLogin()}>
            <ShieldCheck />
            {translate('loginInBrowser')}
          </Button>
          <Button variant="outline" onClick={() => void syncBuiltin()} disabled={syncing}>
            <RefreshCw className={syncing ? 'animate-spin' : ''} />
            {translate('sync')}
          </Button>
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={loading ? 'animate-spin' : ''} />
            {translate('refresh')}
          </Button>
          <Button onClick={() => setFormOpen((v) => !v)}>
            <KeyRound />
            {translate('reconnect')}
          </Button>
        </div>
      </div>

      {primary ? (
        <div className="rounded-xl bg-card text-card-foreground shadow-elevation-sm">
          <div className="space-y-1.5 border-b p-5 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-lg font-semibold">
                {primary.companyName ?? primary.displayName ?? translate('defaultBureau')}
              </div>
              <span
                className={`font-[weight:inherit] inline-flex items-center rounded-md border border-line-container px-2 py-0.5 text-label ${
                  STATE_CLASS[primary.sessionState] ?? STATE_CLASS.unknown
                }`}
              >
                {primary.sessionState === 'healthy' ? (
                  <CheckCircle2 className="mr-1 h-3 w-3" />
                ) : (
                  <AlertTriangle className="mr-1 h-3 w-3" />
                )}
                {STATE_LABEL_KEY[primary.sessionState]
                  ? translate(STATE_LABEL_KEY[primary.sessionState] ?? primary.sessionState)
                  : primary.sessionState}
              </span>
            </div>
            <div className="font-[weight:inherit] text-body text-muted-foreground">
              {translate('bureauLabel', { name: primary.bureauName ?? '—' })}
            </div>
          </div>
          <div className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <div className="font-[weight:inherit] text-label text-muted-foreground">
                  {translate('loginAccount')}
                </div>
                <div className="font-[weight:inherit] mt-1 font-mono text-body">
                  {primary.maskedLoginName ?? '—'}
                </div>
              </div>
              <div>
                <div className="font-[weight:inherit] text-label text-muted-foreground">
                  {translate('creditCode')}
                </div>
                <div className="font-[weight:inherit] mt-1 font-mono text-body">
                  {primary.nsrsbhMasked ?? '—'}
                </div>
              </div>
              <div>
                <div className="font-[weight:inherit] text-label text-muted-foreground">
                  {translate('legalRep')}
                </div>
                <div className="font-[weight:inherit] mt-1 flex items-center gap-1 text-body">
                  <UserCheck className="h-3.5 w-3.5 text-muted-foreground" />
                  {primary.loginPerson ?? '—'}
                </div>
              </div>
              <div>
                <div className="font-[weight:inherit] text-label text-muted-foreground">
                  {translate('identityType')}
                </div>
                <div className="font-[weight:inherit] mt-1 text-body">
                  {primary.identityType ?? '—'}
                </div>
              </div>
            </div>

            <div className="h-px bg-line-container" />

            <div className="font-[weight:inherit] grid gap-4 text-body sm:grid-cols-3">
              <div>
                <div className="font-[weight:inherit] text-label text-muted-foreground">
                  {translate('lastOk')}
                </div>
                <div className="mt-1">{fmt(primary.lastOkAt)}</div>
              </div>
              <div>
                <div className="font-[weight:inherit] text-label text-muted-foreground">
                  {translate('nextProbe')}
                </div>
                <div className="mt-1">{fmt(primary.nextProbeAt)}</div>
              </div>
              <div>
                <div className="font-[weight:inherit] text-label text-muted-foreground">
                  {translate('credentials')}
                </div>
                <div className="mt-1">
                  {translate('tokenCount', { count: primary.cookieCount })}
                  {primary.hasToken ? translate('tokenYes') : translate('tokenNo')}
                </div>
              </div>
            </div>

            {primary.lastError ? (
              <div className="font-[weight:inherit] rounded-md bg-amber-500/5 p-3 text-body text-amber-700 dark:text-amber-400">
                {primary.lastError}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                onClick={() => void probe(primary.accountKey)}
                disabled={probing}
              >
                <RefreshCw className={probing ? 'animate-spin' : ''} />
                {translate('checkNow')}
              </Button>
              <span className="font-[weight:inherit] text-label text-muted-foreground">
                {translate('failureSummary', {
                  failures: primary.consecutiveFailures,
                  minutes: primary.probeIntervalMinutes,
                })}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-card p-10 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-muted-foreground" />
          <div className="font-[weight:inherit] mt-3 text-body text-muted-foreground">
            {loading ? translate('loadingPool') : translate('emptyPool')}
          </div>
        </div>
      )}

      {formOpen ? (
        <div className="rounded-xl bg-card text-card-foreground shadow-elevation-sm">
          <div className="space-y-1.5 border-b p-5 pb-3">
            <div className="text-lg font-semibold">{translate('formTitle')}</div>
            <div className="font-[weight:inherit] text-body text-muted-foreground">
              {translate('formDesc')}
            </div>
          </div>
          <div className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="loginName" className="text-body font-medium">
                  {translate('loginAccount')}
                </label>
                <Input
                  id="loginName"
                  className={inputCls}
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  placeholder={translate('phonePlaceholder')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="password" className="text-body font-medium">
                  {translate('password')}
                </label>
                <Input
                  id="password"
                  type="password"
                  className={inputCls}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={translate('passwordPlaceholder')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="nsrsbh" className="text-body font-medium">
                  {translate('creditCode')}
                </label>
                <Input
                  id="nsrsbh"
                  className={inputCls}
                  value={nsrsbh}
                  onChange={(e) => setNsrsbh(e.target.value)}
                  placeholder={translate('creditCodePlaceholder')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="companyName" className="text-body font-medium">
                  {translate('companyName')}
                </label>
                <Input
                  id="companyName"
                  className={inputCls}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="loginPerson" className="text-body font-medium">
                  {translate('legalRep')}
                </label>
                <Input
                  id="loginPerson"
                  className={inputCls}
                  value={loginPerson}
                  onChange={(e) => setLoginPerson(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="djxh" className="text-body font-medium">
                  {translate('taxNo')}
                </label>
                <Input
                  id="djxh"
                  className={inputCls}
                  value={djxh}
                  onChange={(e) => setDjxh(e.target.value)}
                  placeholder={translate('taxNoPlaceholder')}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="token" className="text-body font-medium">
                  {translate('tokenLabel')}
                </label>
                <Input
                  id="token"
                  className={inputCls}
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={translate('tokenPlaceholder')}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setFormOpen(false)}>
                {translate('cancel')}
              </Button>
              <Button onClick={() => void save()} disabled={saving}>
                {saving ? translate('saving') : translate('saveEncrypted')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <p className="font-[weight:inherit] text-label text-muted-foreground">
        {translate('footer')}
      </p>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
