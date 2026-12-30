// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import Image from 'next/image'
import { Smartphone } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useQueryClient } from '@tanstack/react-query'

import {
  Button,
  LoginForm,
  isValidPhone,
  loadAutoLoginPreference,
  saveAutoLogin,
  loadLoginHistory,
  planLoginRegion,
  sortByPlatformPriority,
  type LoginApiClient,
  type LoginResult,
  type LoginTab,
  type PasskeyAuthOptionsData,
  type QrPlatformConfig,
  Input,
} from '@ihui/ui-react'
import { OAUTH_BRAND_COLORS } from '@ihui/design-tokens'

import { useAuthStore, type AuthUser } from '@/stores/auth'
import { useLoginDialogStore } from '@/stores/login-dialog'
import { fetchApi } from '@/lib/api'
import {
  fetchLoginPreferences,
  loadLocalLoginPrefs,
  saveLocalLoginPrefs,
  saveLoginPreferences,
} from '@/lib/login-preferences'
import type { ThirdPartyPlatform, ApiResult } from '@ihui/types'
import { useThirdPartyConfig } from '@/hooks/use-third-party-config'
import { useServerLoginRegion } from '@/hooks/use-third-party-auth'
import { verifyTwoFactorLogin } from '@ihui/api-client'
import { QrCodeLogin } from './QrCodeLogin'
import { useTurnstile } from './LoginWithTurnstile'
import { waitForTurnstileToken } from './turnstile-token-wait'
import { canSilentlyReLogin } from '@ihui/shared/auth/auto-login-policy'
import { isSessionLoggedOut } from '@/lib/session-marker'

interface LoginFormContentProps {
  onSuccess?: () => void
  /** 启用的登录 tab(未传时共享 LoginForm 回落默认 4 tab:邮箱/手机/密码/扫码) */
  tabs?: LoginTab[]
}

/** 登录响应可能携带 2FA 挑战(后端 twoFactorRequired + challengeToken) */
type LoginResponseWith2fa = LoginResult & {
  twoFactorRequired?: boolean
  challengeToken?: string
}

/**
 * 2FA 验证面板(2026-08-06 立):登录响应 twoFactorRequired 时展示,
 * 收集 TOTP(6 位)或备用码(AAAA-AAAA),Promise 方式把 code 交回登录流程。
 */
function TwoFactorPanel({
  onSubmit,
  onCancel,
}: {
  onSubmit: (code: string) => void
  onCancel: () => void
}) {
  const tAuth = useTranslations('auth')
  const [code, setCode] = React.useState('')
  const [err, setErr] = React.useState('')
  const handleSubmit = () => {
    const v = code.trim()
    if (v.length < 6) {
      setErr(tAuth('twoFactorError'))
      return
    }
    onSubmit(v)
  }
  return (
    <div className="space-y-3">
      <div>
        <p className="text-body font-medium text-foreground">{tAuth('twoFactorTitle')}</p>
        <p className="mt-1 text-label text-muted-foreground">{tAuth('twoFactorHint')}</p>
      </div>
      <Input
        value={code}
        onChange={(e) => {
          setCode(e.target.value)
          setErr('')
        }}
        placeholder={tAuth('twoFactorPlaceholder')}
        // eslint-disable-next-line jsx-a11y/no-autofocus -- 两步验证码输入框需要自动聚焦，提升用户体验
        autoFocus
        className="h-10 w-full rounded-md border border-line-container bg-background px-3 text-body outline-none focus:border-line-selected"
        onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
      />
      {err && <p className="text-label text-destructive">{err}</p>}
      <div className="flex gap-2">
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={!code.trim()}
          className="flex-1 rounded-md bg-cta px-4 text-body font-medium text-cta-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {tAuth('twoFactorSubmit')}
        </Button>
        <Button
          variant="outline"
          type="button"
          onClick={onCancel}
          className="rounded-md border border-line-container px-4 text-body text-muted-foreground hover:bg-muted/50"
        >
          {tAuth('twoFactorCancel')}
        </Button>
      </div>
    </div>
  )
}

/** 2026-12-20:点下登录时若人机验证票据还在路上，最多等这么久再发请求（等不到照旧无票放行）。 */
const TURNSTILE_TOKEN_WAIT_MS = 8_000

/**
 * 构造 web 端 LoginApiClient(2026-07-26 改用共享 LoginForm / 2026-07-31 接入 Turnstile)
 *
 * 基于本地 fetchApi 包装 5 个共享 LoginForm 期望的 API 端点。
 * 后端实际返回的 user 字段比共享 LoginResult.user 更丰富(包含 username/bio/permissions 等),
 * 结构上向后兼容(共享类型只取 id/phone/email/nickname/avatar 5 个字段)。
 *
 * Turnstile 集成(2026-07-31):三个登录端点(account/email/sms)请求体增加可选 `turnstileToken`。
 * - token 通过 useTurnstile() hook 从 LoginWithTurnstile wrapper 提供的 Context 获取
 * - 用 ref 捕获最新 token,避免 token 变化导致 apiClient 重建(保持 LoginForm 内部状态稳定)
 * - 未配置 NEXT_PUBLIC_TURNSTILE_SITE_KEY 时 token 为 null,body 不含 turnstileToken(降级放行)
 */
function useWebLoginApiClient(
  request2faCode: (challengeToken: string) => Promise<string>,
): LoginApiClient {
  const tAuth = useTranslations('auth')
  const { token: turnstileToken, reset: resetTurnstile, enabled: turnstileEnabled } = useTurnstile()
  const turnstileTokenRef = React.useRef(turnstileToken)
  turnstileTokenRef.current = turnstileToken
  const turnstileEnabledRef = React.useRef(turnstileEnabled)
  turnstileEnabledRef.current = turnstileEnabled
  // 2026-11-28 增:token 是一次性票据，登录请求一发出就被 siteverify 核销。
  // 失败（密码输错 / 验证码错 / 2FA 取消）后再拿同一枚 token 重试，会被后端判 403
  // 「人机验证失败,请重试」。这里在失败分支主动重置 widget，让重试拿到新票。
  const resetTurnstileRef = React.useRef(resetTurnstile)
  resetTurnstileRef.current = resetTurnstile
  // 2026-12-20 增:Turnstile 渲染→出票要数秒；此前点下登录立刻发请求，票据还没到就撞
  // 服务端 403「人机验证失败,请重试」。这里在控件可用时最多等 TURNSTILE_TOKEN_WAIT_MS
  // 把票据等到再发（不拦提交，等不到仍无票放行，由服务端裁决）。
  const acquireTurnstileToken = React.useCallback(
    (): Promise<string | null> =>
      waitForTurnstileToken({
        read: () => turnstileTokenRef.current,
        enabled: turnstileEnabledRef.current,
        timeoutMs: TURNSTILE_TOKEN_WAIT_MS,
      }),
    [],
  )

  return React.useMemo<LoginApiClient>(() => {
    const buildLoginBody = (base: Record<string, unknown>, tk: string | null): string => {
      if (tk) base.turnstileToken = tk
      return JSON.stringify(base)
    }

    /** 登录尝试失败 ⇒ 本轮 token 已作废，重置 widget（成功则弹窗关闭/跳转，不必再挑战） */
    const resetOnFailure = (res: ApiResult<LoginResult>): ApiResult<LoginResult> => {
      if (!res.success) resetTurnstileRef.current()
      return res
    }

    /**
     * 2026-08-06 立:2FA 挑战拦截 —— 登录响应 twoFactorRequired=true 时,
     * 弹 2FA 面板收集 TOTP/备用码 → verifyTwoFactorLogin → 返回完整登录结果。
     * 对共享 LoginForm 完全透明(它只看到最终成功/失败)。
     */
    const with2fa = async (
      p: Promise<ApiResult<LoginResponseWith2fa>>,
    ): Promise<ApiResult<LoginResult>> => {
      const res = await p
      if (res.success && res.data?.twoFactorRequired && res.data.challengeToken) {
        const code = await request2faCode(res.data.challengeToken)
        if (!code) return { success: false, error: tAuth('twoFactorCancelled') }
        return verifyTwoFactorLogin(res.data.challengeToken, code)
      }
      return res
    }

    return {
      loginByAccount: async (account, password, captcha, autoLogin) => {
        const body: Record<string, unknown> = { account, password }
        if (captcha) body.captcha = captcha
        if (typeof autoLogin === 'boolean') body.autoLogin = autoLogin
        try {
          const tk = await acquireTurnstileToken()
          return await with2fa(
            fetchApi<LoginResponseWith2fa>('/api/auth/login', {
              method: 'POST',
              body: buildLoginBody(body, tk),
            }),
          ).then(resetOnFailure)
        } catch (err) {
          // 2026-12-04:请求层在发请求之前抛错时(如前置注入失败/URL 非法),原实现
          // 一路冒到表单 catch,用户只看到「登录失败,请重试」,真因不可见。这里把
          // 异常转成可读错误上屏,并留一条 console 供现场定位。
          console.error('[login] loginByAccount failed:', err)
          return { success: false, error: toFriendlyOr(err, tAuth('loginRequestFailed')) }
        }
      },
      loginByEmailCode: async (email, code) => {
        const tk = await acquireTurnstileToken()
        return with2fa(
          fetchApi<LoginResponseWith2fa>('/api/auth/login/email', {
            method: 'POST',
            body: buildLoginBody({ email, code }, tk),
          }),
        ).then(resetOnFailure)
      },
      loginBySms: async (phone, code) => {
        const tk = await acquireTurnstileToken()
        return with2fa(
          fetchApi<LoginResponseWith2fa>('/api/auth/login/sms', {
            method: 'POST',
            body: buildLoginBody({ phone, code }, tk),
          }),
        ).then(resetOnFailure)
      },
      sendEmailCode: async (email) =>
        fetchApi<{ sent: boolean }>('/api/auth/email/code', {
          method: 'POST',
          body: JSON.stringify({ email }),
        }),
      sendSmsCode: async (phone) =>
        fetchApi<{ sent: boolean }>('/api/auth/sms/send', {
          method: 'POST',
          body: JSON.stringify({ phone, scene: 'login' }),
        }),
      /**
       * Passkey 免密登录(G-874,2026-10-22 立):后端 auth/options 与 auth/verify 早已实现,
       * 此前只有设置页注册侧在用、登录侧零调用方。这里补齐共享 LoginForm 需要的两个调用点,
       * 注入后共享表单才渲染 Passkey 入口(未注入的扩展端不渲染)。
       */
      passkeyAuthOptions: async () =>
        fetchApi<PasskeyAuthOptionsData>('/api/auth/passkey/auth/options', { method: 'POST' }),
      passkeyAuthVerify: async (challengeId, response) =>
        fetchApi<LoginResult>('/api/auth/passkey/auth/verify', {
          method: 'POST',
          body: JSON.stringify({ challengeId, response }),
        }),
    }
  }, [request2faCode, acquireTurnstileToken, tAuth])
}

/**
 * 扫码登录平台配置(注入共享 LoginForm 的 qrPlatforms)。
 *
 * 共享 `QrTab` 负责渲染平台切换 Tab + 提示文字 + 操作行(刷新 / 切换方式),
 * web 端只注入 SVG 图标 + labelKey,避免共享包默认 emoji 图标(💬 🏢 📌 ✈️)
 * 与第三方登录按钮区的 SVG 风格不一致。
 */
export const QR_PLATFORMS: QrPlatformConfig[] = [
  {
    // 本站 App 扫码登录(非第三方 OAuth,走 /api/auth/qr/* 端点)
    key: 'app',
    labelKey: 'auth.appLogin',
    icon: <Smartphone className="h-[14px] w-[14px] shrink-0" />,
    webUrl: '/login?method=qr&platform=app',
  },
  {
    key: 'wechat',
    labelKey: 'auth.wechatLogin',
    icon: (
      <Image
        src="/images/oauth-providers/wechat.svg"
        alt=""
        width={14}
        height={14}
        loading="eager"
        className="h-[14px] w-[14px] shrink-0"
      />
    ),
    webUrl: '/login?method=qr&platform=wechat',
  },
  {
    key: 'enterpriseWechat',
    labelKey: 'auth.enterpriseWechat',
    icon: (
      <Image
        src="/images/oauth-providers/wecom.svg"
        alt=""
        width={14}
        height={14}
        loading="eager"
        className="h-[14px] w-[14px] shrink-0"
      />
    ),
    webUrl: '/login?method=qr&platform=enterpriseWechat',
  },
  {
    key: 'dingtalk',
    labelKey: 'auth.dingtalkLogin',
    icon: (
      <Image
        src="/images/oauth-providers/dingtalk.svg"
        alt=""
        width={14}
        height={14}
        loading="eager"
        className="h-[14px] w-[14px] shrink-0"
      />
    ),
    webUrl: '/login?method=qr&platform=dingtalk',
  },
  {
    key: 'feishu',
    labelKey: 'auth.feishuLogin',
    icon: (
      <Image
        src="/images/oauth-providers/feishu.svg"
        alt=""
        width={14}
        height={14}
        loading="eager"
        className="h-[14px] w-[14px] shrink-0"
      />
    ),
    webUrl: '/login?method=qr&platform=feishu',
  },
]

/**
 * 共享 LoginForm 的 QR tab 注入 web 端 QrCodeLogin(SDK 二维码)。
 * 接收共享 QrTab 注入的 { platform, refreshKey },只渲染当前平台的二维码面板。
 */
function QrCodeLoginEmbedded({
  platform,
  refreshKey,
}: {
  platform: ThirdPartyPlatform
  refreshKey: number
}) {
  // 2026-12-04 P2-4:此前在共享 QrTab 的「刷新二维码 / 切换登录方式」之外又常驻
  // 一条「二维码不显示？重新加载 · 或」,同屏三套恢复入口且末句悬空。刷新与切换
  // 已由 QrTab 统一提供,这里只渲染二维码本身,不再重复。
  return (
    <div className="w-full">
      <QrCodeLogin platform={platform} refreshKey={refreshKey} />
    </div>
  )
}

export function LoginFormContent({ onSuccess, tabs }: LoginFormContentProps) {
  // 共享 @ihui/ui-react.LoginForm 内部调用完整路径的 auth 键,
  // 必须用无命名空间的 useTranslations() 让 t 能解析完整路径;
  // 若用 useTranslations('auth'),键路径会变成 auth.auth.emailLogin 失败并回退显示 key 名。
  const t = useTranslations()
  const qc = useQueryClient()
  const setToken = useAuthStore((s) => s.setToken)
  const setTokenWithPrefs = useAuthStore((s) => s.setTokenWithPrefs)
  const setUser = useAuthStore((s) => s.setUser)
  const setMode = useLoginDialogStore((s) => s.setMode)
  const thirdParty = useThirdPartyConfig()
  // 2026-12-04 P1-20:把非主推通道收进「更多登录方式」,减少首屏入口数量。
  // 2026-12-11 机主定案:账号密码是管理员的常用入口,必须常驻首屏,不再收进「更多登录方式」;
  // 「更多登录方式」此后只负责展开第三方平台与其余扫码渠道。
  const [showMore, setShowMore] = React.useState(false)

  // 登录方式优先级(2026-10-27 起按 IP 判):后端按**访客来源 IP** 判国内/海外,
  // 判不出才回落到界面语言。国内 ⇒ 微信扫码排第一 + 微信整行主推大按钮;
  // 海外 ⇒ 邮箱第一、手机号不开放(海外号码被前后端双重拒绝) + Google 主推、GitHub 紧随。
  // 排序、剔除、主推可用性三件事的判据都住在 @ihui/ui-react 的 planLoginRegion,端内不复算。
  const locale = useLocale()
  const ipRegion = useServerLoginRegion()
  const isPlatformAvailable = React.useCallback(
    (platform: ThirdPartyPlatform) =>
      thirdParty.providers.some((p) => p.key === platform && p.enabled && !p.forceDisabled),
    [thirdParty.providers],
  )
  const plan = React.useMemo(
    () => planLoginRegion({ ipRegion, locale, requestedTabs: tabs, isPlatformAvailable }),
    [ipRegion, locale, tabs, isPlatformAvailable],
  )
  const isDomestic = plan.region === 'domestic'
  // 账号密码页签常驻首屏(2026-12-11 机主定案):管理员用账密登录,不能让他在弹窗里找入口。
  // 四个常用入口(扫码/手机/邮箱/账号密码)一眼可见;更多平台仍由「更多登录方式」展开。
  const visibleTabs = plan.tabs
  // 默认只保留主推平台(大按钮),其余第三方图标进「更多登录方式」;展开后原样返回。
  const visibleThirdParty = React.useMemo(() => {
    if (showMore) return thirdParty
    const featured = plan.featuredPlatform
    const providers = featured
      ? thirdParty.providers.filter((provider) => provider.key === featured)
      : []
    return { ...thirdParty, providers }
  }, [showMore, thirdParty, plan.featuredPlatform])
  // 扫码 tab 内部的渠道顺序也跟着地区走:国内档访客点进扫码后第一个面板必须是微信,
  // 否则"微信扫码最优先"只做到了 tab 那一层。排序执行器与图标网格共用同一份。
  const qrPlatforms = React.useMemo(
    () => sortByPlatformPriority(QR_PLATFORMS, plan.qrPlatformPriority),
    [plan.qrPlatformPriority],
  )
  // 默认扫码只露首选渠道(国内=微信),其余渠道(企业微信/钉钉/飞书/App)随「更多登录方式」展开;
  // 否则 5 个扫码渠道横排,仍会把"默认只露微信"的减法抵消掉。
  const visibleQrPlatforms = React.useMemo(
    () => (showMore ? qrPlatforms : qrPlatforms.slice(0, 1)),
    [qrPlatforms, showMore],
  )
  // 2026-09-06:移动全屏登录页(调用方显式给了少于 4 项 tabs)才自动回填最近手机号。
  const isMobileLayout = !!tabs && tabs.length < 4
  const featuredBackground =
    plan.featuredPlatform === 'google'
      ? OAUTH_BRAND_COLORS.google
      : plan.featuredPlatform === 'wechat'
        ? OAUTH_BRAND_COLORS.wechat
        : undefined
  // 最近一次登录手机号(取自账号历史,成就"自动显示手机号一键登录");在挂载后读取,
  // 避免 SSR 渲染 JSON 不一致造成 hydration mismatch。
  const [recentPhone, setRecentPhone] = React.useState('')
  React.useEffect(() => {
    if (!isMobileLayout || typeof window === 'undefined') return
    setRecentPhone(loadLoginHistory().find((a) => isValidPhone(a)) ?? '')
  }, [isMobileLayout])

  // 2026-08-06 立:2FA 登录流程 —— pending2fa 非空时显示验证面板,
  // request2faCode 返回 Promise,面板提交 code 后 resolve(对登录流程透明)。
  const [pending2fa, setPending2fa] = React.useState(false)
  const pending2faResolve = React.useRef<((code: string) => void) | null>(null)
  const request2faCode = React.useCallback((_challengeToken: string) => {
    return new Promise<string>((resolve) => {
      pending2faResolve.current = resolve
      setPending2fa(true)
    })
  }, [])
  const submit2fa = React.useCallback((code: string) => {
    setPending2fa(false)
    pending2faResolve.current?.(code)
    pending2faResolve.current = null
  }, [])
  const cancel2fa = React.useCallback(() => {
    setPending2fa(false)
    pending2faResolve.current?.('')
    pending2faResolve.current = null
  }, [])

  const apiClient = useWebLoginApiClient(request2faCode)

  // 设置页「自动登录」开关打开时，本地登录表单也默认勾上自动登录，
  // 避免两处 (ihui-login-prefs / ihui-auto-login) 状态各说各话。
  // 放在惰性初始化里而不是 effect：必须赶在子表单首次渲染读取 ihui-auto-login 之前同步，
  // 否则首帧仍会按旧值渲染成未勾选。服务端渲染 window 不存在时跳过，幂等。
  React.useState(() => {
    if (typeof window !== 'undefined' && loadLocalLoginPrefs().autoLogin) saveAutoLogin(true)
    return null
  })

  const handleSuccess = React.useCallback(
    async (data: LoginResult) => {
      // 只有用户明确选择过「自动登录」才把本次值写回偏好：
      // 扫码/验证码/第三方登录没有勾选框，若这里拿默认 false 回写，
      // 会把服务端按「未保存偏好默认 30 天」或别处已开启的偏好直接关掉。
      const explicitAutoLogin = loadAutoLoginPreference()
      const autoLogin = explicitAutoLogin ?? loadLocalLoginPrefs().autoLogin
      if (data.refreshToken) {
        setTokenWithPrefs(data.accessToken, data.refreshToken, autoLogin)
      } else {
        setToken(data.accessToken, data.refreshToken)
      }
      if (data.user) setUser(data.user as unknown as AuthUser)
      // 登录表单的「自动登录」勾选同步到登录偏好（本地缓存 + 服务端），
      // 让设置页开关和登录表单显示同一个值，不会刷新后变回关闭。
      if (explicitAutoLogin !== null) {
        saveLocalLoginPrefs({ autoLogin: explicitAutoLogin })
        // 登录成功后紧接着就会关闭弹窗/跳转，fire-and-forget 的 PUT 容易被卸载/导航打断，
        // 导致服务端仍是旧开关、下次设置页读取又把本地自动登录覆盖回关闭。这里等它写完
        // 再收尾；网络失败不阻塞登录（本地 ihui-auto-login 已落盘，仍保留本次选择）。
        try {
          // 给偏好同步设上限：网络慢/接口挂起时不得把登录成功后的关闭与跳转一起拖住；
          // 本地 ihui-auto-login 已同步落盘，超时后请求仍在后台继续跑完。
          await Promise.race([
            saveLoginPreferences({ autoLogin: explicitAutoLogin }).catch(() => null),
            new Promise((resolve) => setTimeout(resolve, 2000)),
          ])
        } catch {
          /* 本地偏好已持久化，服务端同步失败不阻塞登录 */
        }
      } else {
        // 扫码/验证码/第三方登录没有勾选框：登录成功后从服务端拉一次真实偏好回填本地，
        // 避免本地默认值把后续密码登录的“自动登录”默认态与设置页口径弄反。
        void fetchLoginPreferences().catch(() => null)
      }
      qc.invalidateQueries({ queryKey: ['header'] })
      qc.invalidateQueries({ queryKey: ['announcements'] })
      onSuccess?.()
    },
    [setToken, setTokenWithPrefs, setUser, qc, onSuccess],
  )

  return (
    <div className="relative">
      <LoginForm
        t={t}
        apiClient={apiClient}
        onSuccess={handleSuccess}
        thirdParty={visibleThirdParty}
        showAgreement
        agreementMode="notice-dialog"
        onRegister={() => setMode('register')}
        showForgotPassword
        onForgotPassword={() => setMode('forgot')}
        qrComponent={({ platform, refreshKey }) => (
          <QrCodeLoginEmbedded platform={platform} refreshKey={refreshKey} />
        )}
        qrPlatforms={visibleQrPlatforms}
        tabs={visibleTabs}
        // 2026-07-30 立:启用凭据持久化(记住密码 + 自动登录 + 账号历史下拉)
        enableCredentialPersistence
        // 2026-09-29 立:自动提交凭据必须先过跨端判据。此前这条径路只读 localStorage 里的
        // 持久标志,从不问"用户刚刚是不是主动退出",于是 web 点完退出落到登录页,300ms 后
        // 表单自己把账密提交上去又登回去了 —— 绕过了 use-auth-bootstrap / api.ts 那两条
        // 已收口的径路。判据唯一住在 @ihui/shared/auth/auto-login-policy,这里只注入 web 落盘实现。
        canAutoSubmitCredentials={() =>
          canSilentlyReLogin({ sessionLoggedOut: isSessionLoggedOut })
        }
        // 2026-09-06 立:移动端开启微信整行大按钮 + 最近手机号自动回填
        // 2026-10-26 海外策略:海外改推 Google,手机号自动回填仅国内移动端启用
        // 2026-10-27 按 IP 判档:主推平台与网格优先序一并交给 planLoginRegion(桌面也主推)
        thirdPartyFeaturedPlatform={plan.featuredPlatform}
        thirdPartyFeaturedBackground={featuredBackground}
        thirdPartyPriorityPlatforms={plan.priorityPlatforms}
        phoneDefaultAccount={isDomestic && isMobileLayout ? recentPhone : undefined}
        // 2026-09-19 紧凑化(用户要求登录弹窗内容在视口内完整显示、禁止滚动):
        // 表单纵向间距 16→12 / 输入框与提交钮 h-10→h-9 / 第三方网格 3→4 列
        // (8 平台 3 行→2 行)。仅桌面弹窗与移动全屏页共用本组件,twMerge 覆盖共享默认。
        className="space-y-3"
        inputClassName="h-9"
        buttonClassName="h-9"
        thirdPartyColumns={4}
      />
      {!showMore && (
        <Button
          variant="bare"
          size="auto"
          type="button"
          data-testid="login-more-methods"
          onClick={() => setShowMore(true)}
          className="mt-2 w-full text-center text-label text-muted-foreground transition-colors hover:text-foreground"
        >
          {t('auth.moreLoginMethods')}
        </Button>
      )}
      {pending2fa && (
        // 2FA 验证面板覆盖层:登录响应 twoFactorRequired 时弹出
        <div className="absolute inset-0 z-10 flex items-start justify-center rounded-lg bg-background pt-10">
          {/* 2026-09-05 移动端:改 max-w 上限式,390px 手机视口内不再溢出(父级是 p-3 卡片,预留 2*20px+边距) */}
          <div className="w-full max-w-[320px] rounded-lg p-3 shadow-elevation-lg">
            <TwoFactorPanel onSubmit={submit2fa} onCancel={cancel2fa} />
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
