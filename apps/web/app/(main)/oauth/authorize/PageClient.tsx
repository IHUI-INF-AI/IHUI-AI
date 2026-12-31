// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ShieldCheck, ShieldAlert, Check } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { useAuthBootstrap } from '@/hooks/use-auth-bootstrap'
import { useLoginDialogStore } from '@/stores/login-dialog'
import { Loading, Button, Card, CardContent, CardHeader, CardTitle, CardDescription } from '@ihui/ui-react'

interface ScopeInfo {
  scope: string
  name: string
  description: string
  icon?: string
}

interface AuthorizeInfo {
  app: { name: string; clientId: string }
  scopes: ScopeInfo[]
}

interface ApproveResult {
  code: string
  state: string
}

function AuthorizeContent() {
  const t = useTranslations('oauth')
  const router = useRouter()
  const params = useSearchParams()
  const token = useAuthStore((s) => s.token)
  // 「还没查完」≠「确认未登录」(2026-10-26,与 admin/layout 同口径):冷启动静默续期未落定前
  // 不得弹登录框、不得 replace('/') —— 否则凭据有效的授权跳转会被画成"被踢回首页"。
  const { ready } = useAuthBootstrap()

  const clientId = params.get('client_id') ?? ''
  const redirectUri = params.get('redirect_uri') ?? ''
  const scope = params.get('scope') ?? ''
  const state = params.get('state') ?? ''
  const codeChallenge = params.get('code_challenge') ?? ''
  const codeChallengeMethod = params.get('code_challenge_method') ?? ''

  const [info, setInfo] = React.useState<AuthorizeInfo | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)

  const buildQuery = React.useCallback(
    (extra: Record<string, string> = {}) => {
      const q = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        state,
      })
      if (scope) q.set('scope', scope)
      if (codeChallenge) q.set('code_challenge', codeChallenge)
      if (codeChallengeMethod) q.set('code_challenge_method', codeChallengeMethod)
      for (const [k, v] of Object.entries(extra)) q.set(k, v)
      return q.toString()
    },
    [clientId, redirectUri, state, scope, codeChallenge, codeChallengeMethod],
  )

  React.useEffect(() => {
    // 校验进行中:保持 loading 占位,不触发任何登录弹窗/跳转副作用
    if (!ready) return
    if (!token) {
      useLoginDialogStore.getState().open('login', '/oauth/authorize')
      router.replace('/')
      return
    }
    if (!clientId || !redirectUri || !state) {
      setError('missing params')
      setLoading(false)
      return
    }
    let cancelled = false
    void (async () => {
      const res = await fetchApi<AuthorizeInfo>(`/api/auth/oauth/authorize?${buildQuery()}`)
      if (cancelled) return
      if (!res.success) setError(res.error)
      else setInfo(res.data)
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [ready, token, clientId, redirectUri, state, buildQuery, router])

  const redirectTo = (url: string) => {
    if (typeof window !== 'undefined') window.location.href = url
  }

  const onApprove = async () => {
    setSubmitting(true)
    const res = await fetchApi<ApproveResult>(
      `/api/auth/oauth/authorize?${buildQuery({ approve: 'true' })}`,
    )
    setSubmitting(false)
    if (!res.success) {
      setError(res.error)
      return
    }
    const sep = redirectUri.includes('?') ? '&' : '?'
    redirectTo(`${redirectUri}${sep}code=${res.data.code}&state=${res.data.state}`)
  }

  const onDeny = () => {
    // 2026-10-31 安全强化第 14 批(M2)纵深收紧:deny 跳转与 approve 同一裁决 ——
    // 仅当 info 已由服务端校验接口成功加载(redirect_uri 已过 redirectUris 精确
    // 白名单)才允许跳转。现读结构性事实:校验失败走 error 分支提前 return,拒绝
    // 按钮只在 info≠null 时渲染,所以本守卫在当前形态下是**纵深**(防未来渲染
    // 结构变化把按钮暴露到未校验态),不是堵现实可达漏洞 —— 如实记录,不夸大。
    // 刻意不套 isSafeNavigationTarget:合法第三方 client 的回调域不在本站白名单
    // 内,套了会误杀。
    if (!info) {
      setError('redirect_uri 未通过服务端校验,已阻止跳转')
      return
    }
    const sep = redirectUri.includes('?') ? '&' : '?'
    redirectTo(`${redirectUri}${sep}error=access_denied&state=${state}`)
  }

  if (loading) {
    return (
      <div className="flex min-h-[min(60vh,100%)] items-center justify-center">
        <Loading iconOnly size="md" className="h-6 w-6 text-muted-foreground" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-[min(60vh,100%)] items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="min-[640px]:p-3 flex flex-col items-center gap-3 p-3 text-center">
            <ShieldAlert className="h-10 w-10 text-destructive" />
            <p className="text-body text-destructive">{error}</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="px-4 py-4 mx-auto flex min-h-[min(60vh,100%)] max-w-lg items-center">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            {t('authorizeTitle')}
          </CardTitle>
          <CardDescription>
            {info ? t('authorizeDesc', { app: info.app.name }) : t('authorizeDesc', { app: '' })}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {info && (
            <div className="rounded-md bg-muted-soft px-3 py-2 text-body">
              <span className="font-medium">{info.app.name}</span>
              <span className="ml-2 text-label text-muted-foreground">{info.app.clientId}</span>
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-body font-medium">{t('scopes')}</h3>
            <ul className="space-y-2">
              {(info?.scopes ?? []).map((s) => (
                <li
                  key={s.scope}
                  className="flex items-start gap-2 rounded-md border border-line-container px-3 py-2"
                >
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <div className="text-body font-medium">{s.name}</div>
                    {s.description && (
                      <div className="text-label text-muted-foreground">{s.description}</div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {error && <div className="form-error">{error}</div>}

          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={onDeny}
              disabled={submitting}
            >
              {t('deny')}
            </Button>
            <Button type="button" className="flex-1" onClick={onApprove} disabled={submitting}>
              {submitting && <Loading iconOnly size="md" className="h-4 w-4" />}
              {t('approve')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function AuthorizePage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-[min(60vh,100%)] items-center justify-center">
          <Loading iconOnly size="md" className="h-6 w-6 text-muted-foreground" />
        </div>
      }
    >
      <AuthorizeContent />
    </React.Suspense>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
