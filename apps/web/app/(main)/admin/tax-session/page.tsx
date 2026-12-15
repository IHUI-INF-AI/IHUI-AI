// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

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
import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, KeyRound, RefreshCw, ShieldCheck, UserCheck } from 'lucide-react'

import { apiOrThrow as api } from '@/lib/api'
import { dockedBrowserNavigate, dockedBrowserNewTab } from '@/lib/tauri-bridge'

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

const STATE_LABEL: Record<string, string> = {
  healthy: '会话有效',
  degraded: '会话异常',
  reauth_required: '需要重新登录',
  unknown: '尚未确认',
}

const STATE_CLASS: Record<string, string> = {
  healthy: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  degraded: 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400',
  reauth_required: 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400',
  unknown: 'border-border bg-muted text-muted-foreground',
}

const inputCls =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-elevation-sm outline-none transition focus-visible:ring-1 focus-visible:ring-ring'

function fmt(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function TaxSessionPage() {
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
      toast.error(`读取号码池失败：${(e as Error).message}`)
    } finally {
      setLoading(false)
    }
  }, [])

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
      toast.error(`检查失败：${(e as Error).message}`)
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
      toast.success('已在右侧工作区的内置浏览器打开税局登录页')
      return
    }
    const tabErr = await dockedBrowserNewTab(TAX_LOGIN_URL)
    if (!tabErr) {
      toast.success('已在内置浏览器新标签打开税局登录页')
      return
    }
    toast.error(`内置浏览器没打开：${tabErr}。先在右侧工作区切到「浏览器」标签，再点一次`)
  }

  /** 只读内置浏览器的 Cookie 库，把税局会话收进号池（不起任何浏览器进程）。 */
  const syncBuiltin = async () => {
    setSyncing(true)
    try {
      const r = await api<{ ok: boolean; reason: string; cookieCount: number }>(
        `${BASE}/sync-builtin`,
        { method: 'POST', body: JSON.stringify({ accountKey: rows[0]?.accountKey ?? 'admin' }) },
      )
      if (r.ok) toast.success(`已同步 ${r.cookieCount} 条会话凭据`)
      else toast.warning(r.reason)
      await load()
    } catch (e) {
      toast.error(`同步失败：${(e as Error).message}`)
    } finally {
      setSyncing(false)
    }
  }

  const save = async () => {
    if (!loginName.trim() || !password || !nsrsbh.trim()) {
      toast.error('登录账号、密码、统一社会信用代码需填齐')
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
      toast.success('已加密托管到号池')
      setFormOpen(false)
      setPassword('')
      setToken('')
      await load()
    } catch (e) {
      toast.error(`保存失败：${(e as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  const primary = rows[0]

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-display font-semibold tracking-tight">电子税务局会话托管</h1>
          <p className="font-[weight:inherit] mt-1 text-body text-muted-foreground">
            一次接入，长期复用。办税代办直接用这里的会话去申报、缴款、开证明，不再每次重走验证码与短信。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void openBuiltinLogin()}
            className="font-[weight:inherit] inline-flex h-9 items-center rounded-md border border-input bg-background px-3 text-body hover:bg-accent"
          >
            <ShieldCheck className="mr-2 h-4 w-4" />
            在内置浏览器登录税局
          </button>
          <button
            type="button"
            onClick={() => void syncBuiltin()}
            disabled={syncing}
            className="font-[weight:inherit] inline-flex h-9 items-center rounded-md border border-input bg-background px-3 text-body hover:bg-accent disabled:opacity-50"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
            同步会话
          </button>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="font-[weight:inherit] inline-flex h-9 items-center rounded-md border border-input bg-background px-3 text-body hover:bg-accent disabled:opacity-50"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </button>
          <button
            type="button"
            onClick={() => setFormOpen((v) => !v)}
            className="font-[weight:inherit] inline-flex h-9 items-center rounded-md bg-primary px-3 text-body text-primary-foreground hover:opacity-90"
          >
            <KeyRound className="mr-2 h-4 w-4" />
            重新接入
          </button>
        </div>
      </div>

      {primary ? (
        <div className="rounded-xl border bg-card text-card-foreground shadow-elevation-sm">
          <div className="space-y-1.5 border-b p-5 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-lg font-semibold">
                {primary.companyName ?? primary.displayName ?? '吉林省电子税务局'}
              </div>
              <span
                className={`font-[weight:inherit] inline-flex items-center rounded-full border px-2 py-0.5 text-label ${
                  STATE_CLASS[primary.sessionState] ?? STATE_CLASS.unknown
                }`}
              >
                {primary.sessionState === 'healthy' ? (
                  <CheckCircle2 className="mr-1 h-3 w-3" />
                ) : (
                  <AlertTriangle className="mr-1 h-3 w-3" />
                )}
                {STATE_LABEL[primary.sessionState] ?? primary.sessionState}
              </span>
            </div>
            <div className="font-[weight:inherit] text-body text-muted-foreground">主管税务机关：{primary.bureauName ?? '—'}</div>
          </div>
          <div className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <div className="font-[weight:inherit] text-label text-muted-foreground">登录账号</div>
                <div className="font-[weight:inherit] mt-1 font-mono text-body">{primary.maskedLoginName ?? '—'}</div>
              </div>
              <div>
                <div className="font-[weight:inherit] text-label text-muted-foreground">统一社会信用代码</div>
                <div className="font-[weight:inherit] mt-1 font-mono text-body">{primary.nsrsbhMasked ?? '—'}</div>
              </div>
              <div>
                <div className="font-[weight:inherit] text-label text-muted-foreground">法定代表人</div>
                <div className="font-[weight:inherit] mt-1 flex items-center gap-1 text-body">
                  <UserCheck className="h-3.5 w-3.5 text-muted-foreground" />
                  {primary.loginPerson ?? '—'}
                </div>
              </div>
              <div>
                <div className="font-[weight:inherit] text-label text-muted-foreground">身份类型</div>
                <div className="font-[weight:inherit] mt-1 text-body">{primary.identityType ?? '—'}</div>
              </div>
            </div>

            <div className="h-px bg-border" />

            <div className="font-[weight:inherit] grid gap-4 text-body sm:grid-cols-3">
              <div>
                <div className="font-[weight:inherit] text-label text-muted-foreground">最后确认成功</div>
                <div className="mt-1">{fmt(primary.lastOkAt)}</div>
              </div>
              <div>
                <div className="font-[weight:inherit] text-label text-muted-foreground">下次自动检查</div>
                <div className="mt-1">{fmt(primary.nextProbeAt)}</div>
              </div>
              <div>
                <div className="font-[weight:inherit] text-label text-muted-foreground">会话凭据</div>
                <div className="mt-1">
                  {primary.cookieCount} 条令牌
                  {primary.hasToken ? ' · 含业务令牌' : ' · 无业务令牌'}
                </div>
              </div>
            </div>

            {primary.lastError ? (
              <div className="font-[weight:inherit] rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-body text-amber-700 dark:text-amber-400">
                {primary.lastError}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void probe(primary.accountKey)}
                disabled={probing}
                className="font-[weight:inherit] inline-flex h-9 items-center rounded-md border border-input bg-background px-3 text-body hover:bg-accent disabled:opacity-50"
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${probing ? 'animate-spin' : ''}`} />
                立即检查
              </button>
              <span className="font-[weight:inherit] text-label text-muted-foreground">
                连续失败 {primary.consecutiveFailures} 次 · 检查间隔 {primary.probeIntervalMinutes} 分钟
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border bg-card p-10 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-muted-foreground" />
          <div className="font-[weight:inherit] mt-3 text-body text-muted-foreground">
            {loading ? '正在读取号码池…' : '号池里还没有税局会话，点右上角「重新接入」录入一次即可长期复用。'}
          </div>
        </div>
      )}

      {formOpen ? (
        <div className="rounded-xl border bg-card text-card-foreground shadow-elevation-sm">
          <div className="space-y-1.5 border-b p-5 pb-3">
            <div className="text-lg font-semibold">录入税局登录参数</div>
            <div className="font-[weight:inherit] text-body text-muted-foreground">加密后存入号池，只在服务端使用；页面此后只显示脱敏结果。</div>
          </div>
          <div className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="loginName" className="text-body font-medium">
                  登录账号
                </label>
                <input
                  id="loginName"
                  className={inputCls}
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  placeholder="手机号"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="password" className="text-body font-medium">
                  登录密码
                </label>
                <input
                  id="password"
                  type="password"
                  className={inputCls}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="不显示明文"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="nsrsbh" className="text-body font-medium">
                  统一社会信用代码
                </label>
                <input
                  id="nsrsbh"
                  className={inputCls}
                  value={nsrsbh}
                  onChange={(e) => setNsrsbh(e.target.value)}
                  placeholder="18 位"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="companyName" className="text-body font-medium">
                  企业名称
                </label>
                <input
                  id="companyName"
                  className={inputCls}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="loginPerson" className="text-body font-medium">
                  法定代表人
                </label>
                <input
                  id="loginPerson"
                  className={inputCls}
                  value={loginPerson}
                  onChange={(e) => setLoginPerson(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="djxh" className="text-body font-medium">
                  税务登记序号
                </label>
                <input id="djxh" className={inputCls} value={djxh} onChange={(e) => setDjxh(e.target.value)} placeholder="可留空" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="token" className="text-body font-medium">
                  业务令牌
                </label>
                <input
                  id="token"
                  className={inputCls}
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="从已登录浏览器读取，可留空后由系统登录时补"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="font-[weight:inherit] inline-flex h-9 items-center rounded-md px-3 text-body hover:bg-accent"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void save()}
                disabled={saving}
                className="font-[weight:inherit] inline-flex h-9 items-center rounded-md bg-primary px-3 text-body text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {saving ? '保存中…' : '加密保存'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <p className="font-[weight:inherit] text-label text-muted-foreground">
        说明：税局要求短信验证时，系统无法替代您本人接收短信，此时会提示「需要重新登录」——在那一次人工接入之后，后续申报、缴款、开证明都走托管会话，不需要再填任何参数。
      </p>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
