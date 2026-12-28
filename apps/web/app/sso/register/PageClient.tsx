// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useAuthStore } from '@/stores/auth'
import { fetchApi } from '@/lib/api'
import { useDeadlineCountdown } from '@/hooks/use-deadline-countdown'
import { buildSsoRedirectUrl } from '@ihui/shared'
import {
  ensureSsoRedirectAllowed,
  firstPartyAllowedOrigins,
  resolveSafeRedirectTarget,
} from '@/lib/sso-redirect-guard'
import { resolvePostLoginLanding } from '@/lib/post-login-landing'
import { Loading, Button, Input, Label } from '@ihui/ui-react'
import { ArrowRight, Check } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { AuthShell, AuthShellPage } from '@/components/auth/AuthShell'
import { AgreementCheckbox } from '@/components/auth/AgreementCheckbox'
import { PasswordInput } from '@/components/login'

/**
 * SSO 统一注册页(2026-07-20 重做:整页弹窗化,与主站 LoginDialog 视觉统一)
 *
 * 设计:
 * - 路由保留(/sso/register),外部子项目跳转链接无需改
 * - 视觉改为"全屏遮罩 + 居中弹窗卡片"(AuthShellPage + AuthShell)
 * - 与主站 LoginDialog 共用 AuthShell 外壳,视觉完全统一
 * - 注册流程不变:填表 → 注册成功自动登录 → 调 /api/auth/sso/code → 跳回 redirect?sso_code=xxx
 *
 * 关闭策略:右上 X 按钮 → 跳转 redirect 或首页(让子项目处理"用户取消"逻辑)
 */
export default function SsoRegisterPage() {
  const t = useTranslations('sso')
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectUrl = searchParams.get('redirect') || '/'
  const clientId = searchParams.get('client_id') || 'web'
  const inviteCode = (searchParams.get('inviteCode') || '').trim()
  const invitationCode = (searchParams.get('invitationCode') || '').trim()

  const { token, user } = useAuthStore()
  const [phone, setPhone] = React.useState('')
  const [code, setCode] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [confirmPassword, setConfirmPassword] = React.useState('')
  const [agreed, setAgreed] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [exchanging, setExchanging] = React.useState(false)
  const [sendingCode, setSendingCode] = React.useState(false)
  // 同型根因 S-01:发码冷却改为截止时间戳派生,后台节流不再延长冷却
  const [codeDeadline, setCodeDeadline] = React.useState<number | null>(null)
  const countdown = useDeadlineCountdown(codeDeadline)
  const [registerSuccess, setRegisterSuccess] = React.useState(false)
  const [showAgreeErr, setShowAgreeErr] = React.useState(false)
  const inviteBindTriedRef = React.useRef(false)

  /**
   * 邀请归因：二维码 / RN 邀请链接统一落到 /sso/register?inviteCode=...。
   * 注册成功或已登录访问时自动调 /api/user/referrer 绑定推荐人；失败不阻塞注册/跳转。
   */
  const bindInviter = React.useCallback(async () => {
    if (!inviteCode || inviteBindTriedRef.current) return
    inviteBindTriedRef.current = true
    try {
      const r = await fetchApi<{ parentId?: string }>('/api/user/referrer', {
        method: 'POST',
        body: JSON.stringify({ code: inviteCode }),
      })
      if (r.success) toast.success(t('inviteBound'))
      else if (!/已绑定|already/i.test(r.error || '')) toast.error(r.error || t('inviteBindFailed'))
    } catch (err) {
      toast.error(toFriendlyOr(err, t('inviteBindFailed')))
    }
  }, [inviteCode, t])

  React.useEffect(() => {
    if (token && user && inviteCode) void bindInviter()
  }, [token, user, inviteCode, bindInviter])

  const handleClose = React.useCallback(() => {
    // 2026-09-22:redirect 为受保护的同源路径时直接跳回必被登录守卫 307 弹回本页
    // (表现为"关闭按钮点了没反应")。先确保能放行,仍不行则回首页,避免陷入 307 重定向闭环。
    void (async () => {
      // 2026-09-28 票 A3/G-413:ensureSsoRedirectAllowed 判的是"守卫会不会放行",**不是**协议闸,
      // 所以 `javascript:` / `/\evil.com` 此前会被原样喂给 router.push(Next 对跨 origin 目标
      // 执行整页导航 ⇒ 在刚建会话的本源里执行)。现与 /sso/login、/sso/redirect、/sso/mobile-auth
      // 共用同一把尺子;deep-link 按本页回跳契约继续放行。
      // 2026-11-01 安全强化:与 /sso/login 同型 —— `?redirect=` 未配 origin 白名单时
      // 任意外站绝对 URL 都被放过(本页刚建会话,这一跳是钓鱼落点)。收敂到同源 ∪ env。
      const target = resolveSafeRedirectTarget(redirectUrl, {
        allowDeepLink: true,
        allowedOrigins: firstPartyAllowedOrigins(),
      })
      const allowed = await ensureSsoRedirectAllowed(target)
      router.push(allowed ? target : '/')
    })()
  }, [router, redirectUrl])

  async function handleSendCode() {
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      toast.error(t('invalidPhone'))
      return
    }
    setSendingCode(true)
    try {
      const r = await fetchApi<{ sent: boolean }>('/api/auth/sms/send', {
        method: 'POST',
        body: JSON.stringify({ phone, scene: 'register' }),
      })
      if (r.success) {
        toast.success(t('codeSent'))
        setCodeDeadline(Date.now() + 60_000)
      } else {
        toast.error(!r.success ? r.error : t('sendCodeFailed'))
      }
    } catch (err) {
      toast.error(toFriendlyOr(err, t('sendCodeFailed')))
    } finally {
      setSendingCode(false)
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      toast.error(t('invalidPhone'))
      return
    }
    if (code.length < 4) {
      toast.error(t('codeRequired'))
      return
    }
    if (password.length < 6) {
      toast.error(t('passwordTooShort'))
      return
    }
    if (password !== confirmPassword) {
      toast.error(t('passwordMismatch'))
      return
    }
    if (!agreed) {
      setShowAgreeErr(true)
      return
    }
    setLoading(true)
    try {
      const r = await fetchApi<{
        accessToken: string
        refreshToken?: string
        user: { id: string; nickname: string; avatar?: string; roleId?: number }
      }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          phone,
          password,
          code,
          ...(invitationCode ? { invitationCode } : {}),
        }),
      })
      if (r.success && r.data) {
        useAuthStore.getState().setToken(r.data.accessToken, r.data.refreshToken ?? null)
        useAuthStore.getState().setUser(r.data.user)
        setRegisterSuccess(true)
        toast.success(t('registerSuccess'))
        await bindInviter()
        await generateCodeAndRedirect()
      } else {
        toast.error(!r.success ? r.error : t('registerFailed'))
      }
    } catch (err) {
      toast.error(toFriendlyOr(err, t('registerFailed')))
    } finally {
      setLoading(false)
    }
  }

  async function generateCodeAndRedirect() {
    const currentToken = useAuthStore.getState().token
    if (!currentToken) return
    setExchanging(true)
    try {
      // 2026-09-28 票 A3/G-413:与 /sso/login 同一把尺子 —— 服务端 isSafeRedirectUri 认
      // `startsWith('/') && !startsWith('//')`,而 `/\evil.com` 在那条规则下成立、在浏览器里
      // 却解析成 https://evil.com ⇒ 一枚"过了服务端校验"的 sso_code 会被送到外站。
      // 落点:带显式 redirect(子项目/深链跳来)时原样返回,否则 admin 落到监控大屏
      // (与主站 LoginDialog、/sso/login 共用 @/lib/post-login-landing 判据)。
      // 门 278 具名豁免(台账 scripts/data/redirect-origin-pinned-exemptions.json):
      // 与 /sso/login 的签发腿同形 —— target 是服务端 /api/auth/sso/code 的 redirectUri,
      // 权威落点集在那边的 zod refine 里(站内相对 ∪ localhost ∪ env 白名单 ∪ chromiumapp ∪ 深链);
      // 客户端再收一层"仅第一方"会砍断 CLI/扩展的回跳,而服务端拒签时本页不导航。
      const target = resolveSafeRedirectTarget(
        resolvePostLoginLanding(useAuthStore.getState().user, searchParams.get('redirect')) ?? '/',
        { allowDeepLink: true },
      )
      // 2026-09-22:先确认回跳目标能被登录守卫放行(必要时静默续种 cookie),
      // 否则生成的 sso_code 还没被消费就被 307 打回本页,用户感知即"按钮没反应"。
      if (!(await ensureSsoRedirectAllowed(target))) {
        toast.error(t('sessionExpired'))
        return
      }
      const r = await fetchApi<{ code: string; redirectUri: string }>('/api/auth/sso/code', {
        method: 'POST',
        body: JSON.stringify({ clientId, redirectUri: target }),
      })
      if (r.success && r.data?.code) {
        // 幂等构造:先剥离 redirect 里可能残留的 sso_code 再附加(2026-09-22 去重)
        router.push(buildSsoRedirectUrl(target, r.data.code))
      } else {
        toast.error(!r.success ? r.error : t('generateCodeFailed'))
      }
    } catch (err) {
      toast.error(toFriendlyOr(err, t('generateCodeFailed')))
    } finally {
      setExchanging(false)
    }
  }

  // 已登录分支:授权跳转卡片
  if (token && user) {
    return (
      <AuthShellPage onClose={handleClose}>
        <AuthShell
          title={registerSuccess ? t('registerSuccess') : t('alreadyLoggedIn')}
          subtitle={t('authorizing', { clientId })}
          onClose={handleClose}
        >
          <Button
            size="lg"
            className="w-full px-4"
            onClick={() => generateCodeAndRedirect()}
            disabled={exchanging}
          >
            {exchanging ? (
              <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            ) : (
              <ArrowRight className="mr-2 h-4 w-4" />
            )}
            {t('authorizeAndRedirect')}
          </Button>
        </AuthShell>
      </AuthShellPage>
    )
  }

  return (
    <AuthShellPage onClose={handleClose}>
      <AuthShell
        title={t('registerTitle')}
        subtitle={t('subtitle', { clientId })}
        onClose={handleClose}
        footer={t('footerHint')}
      >
        <form onSubmit={handleRegister} className="space-y-4">
          {invitationCode ? (
            <div className="space-y-1.5">
              <Label htmlFor="sso-invitation-code">{t('invitationCodeLabel')}</Label>
              <Input
                id="sso-invitation-code"
                value={invitationCode}
                readOnly
                className="h-10 bg-muted/50"
              />
              <p className="text-label text-muted-foreground">{t('invitationCodeAutoFilled')}</p>
            </div>
          ) : null}
          {inviteCode ? (
            <div className="space-y-1.5">
              <Label htmlFor="sso-invite-code">{t('inviteCodeLabel')}</Label>
              <Input
                id="sso-invite-code"
                value={inviteCode}
                readOnly
                className="h-10 bg-muted/50"
              />
              <p className="text-label text-muted-foreground">{t('inviteCodeAutoFilled')}</p>
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label>{t('phone')}</Label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t('phonePlaceholder')}
              autoComplete="tel"
              className="h-10"
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t('code')}</Label>
            <div className="flex gap-2">
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t('codePlaceholder')}
                maxLength={6}
                className="h-10 flex-1"
              />
              <Button
                size="lg"
                type="button"
                variant="tertiary"
                onClick={handleSendCode}
                disabled={sendingCode || countdown > 0 || phone.length !== 11}
                className="shrink-0 px-4"
              >
                {countdown > 0 ? `${countdown}s` : t('getCode')}
              </Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{t('password')}</Label>
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('passwordPlaceholder')}
              autoComplete="new-password"
              className="h-10"
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t('confirmPassword')}</Label>
            <PasswordInput
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t('confirmPasswordPlaceholder')}
              autoComplete="new-password"
              className="h-10"
            />
          </div>
          <AgreementCheckbox
            checked={agreed}
            onChange={(v) => {
              setAgreed(v)
              if (v) setShowAgreeErr(false)
            }}
            error={showAgreeErr && !agreed}
          />
          {showAgreeErr && !agreed && (
            <p className="text-label text-destructive">{t('mustAgree')}</p>
          )}
          <Button size="lg" type="submit" className="w-full px-4" disabled={loading || exchanging}>
            {loading || exchanging ? (
              <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            ) : (
              <Check className="mr-2 h-4 w-4" />
            )}
            {t('registerBtn')}
          </Button>
        </form>
      </AuthShell>
    </AuthShellPage>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
