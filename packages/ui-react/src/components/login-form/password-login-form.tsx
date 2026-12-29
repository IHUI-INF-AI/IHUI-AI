// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { RefreshCw, Check } from 'lucide-react'
import { Loading } from '../loading'

import { Button } from '../button'
import { Input } from '../input'
import { PasswordInput } from '../password-input'
import { Label } from '../label'
import { cn } from '../../lib/utils'
import { AgreementCheckbox } from './agreement-checkbox'
import { AccountHistoryInput } from './account-history-input'
import { LoginErrorAlert as ErrorAlert } from './login-error-alert'
import type { ApiResult, LoginApiClient, LoginResult } from './types'
import {
  saveRememberedCredentials,
  saveRememberedCredentialsWithPassword,
  loadRememberedCredentials,
  loadAutoLogin,
  saveAutoLogin,
  saveLoginHistory,
  hasRememberedPasswordForAccount,
  getRememberedPasswordForAccount,
  purgeRememberedPasswordVault,
} from '../../lib/remember-credentials'

export interface PasswordLoginFormProps {
  /** i18n 翻译函数 */
  t: (key: string, params?: Record<string, string | number>) => string
  /** 登录 API 客户端 */
  apiClient: LoginApiClient
  /** 登录成功回调 */
  onSuccess?: (result: LoginResult) => void | Promise<void>
  /**
   * 协议状态(受控**当前值**,不是内部 state)。
   *
   * 2026-10-03 数据出域合规整改:解构缺省由 `true` 改为 `false`。
   * 本组件不持有协议 state —— `AgreementCheckbox` 的 `checked` 直接吃这个 prop,
   * 所以这里的解构缺省**就是**"调用方不传 agreed 时初始渲染成什么样"的唯一开关。
   * 缺省 true 等于替每一个直接使用本导出子组件的调用方宣称"用户已同意隐私政策",
   * 且与内层 `login-form.tsx` 的 `defaultAgreed = false` 方向相反。
   * 缺省必须落在"未同意":不合规的方向是"误认为已同意"。
   * 显式传 `agreed={true}` 仍可勾上(受控用法的通道不受影响)。
   */
  agreed?: boolean
  onAgreedChange?: (v: boolean) => void
  /** 未勾选协议时调用(父组件决定 inline 提示还是弹窗) */
  onRequireAgree?: () => void
  showAgreeErr?: boolean
  /** 是否需要图形验证码 */
  captchaEnabled?: boolean
  /** 自定义样式 */
  inputClassName?: string
  buttonClassName?: string
  /** 是否显示忘记密码链接 */
  showForgotPassword?: boolean
  onForgotPassword?: () => void
  forgotPasswordHref?: string
  /**
   * 是否启用凭据持久化(记住密码 + 自动登录 + 账号历史)
   * 2026-07-30 立:消除 web 端 B 版本与共享包 A 版本功能差异。
   * true 时:显示"记住密码/自动登录"checkbox + 账号输入框带历史下拉,
   *         登录成功后持久化到 localStorage。
   * false 时:向后兼容(不显示 checkbox,账号输入框普通 Input 无下拉)。
   */
  enableCredentialPersistence?: boolean
  /**
   * 这一次渲染**是否允许**用记住的凭据自动提交表单。必填,且没有默认值 ——
   * 缺省安全方向必须是"不自动登录":一个静默把用户登回去的表单,比一个停在登录页
   * 多一次的表单严重得多(2026-09-29 实测到的第三径路:组件只读 `loadAutoLogin()` 的
   * 持久标志,从不问"用户刚刚是不是主动退出了",于是 web 端点完退出、落到登录页,
   * 300ms 后自己把账密提交上去又登回去了 —— 把共享层判据修好的那两条路全绕过了)。
   *
   * 正确写法是把决策交给跨端唯一判据,不要在这里写 `() => true` 应付类型:
   *   `canAutoSubmitCredentials={() => canSilentlyReLogin({ sessionLoggedOut: isSessionLoggedOut })}`
   * 调用方确实没有"登出标记"概念时(如扩展弹窗)才传 `() => true`,并在旁边写明为什么。
   */
  canAutoSubmitCredentials: () => boolean
}

/**
 * 密码登录表单(2026-07-26 抽取到共享包,2026-07-30 恢复凭据持久化)
 *
 * 视觉规范(对齐 web 端 PasswordLoginForm.tsx):
 *   - 容器:space-y-4 pt-2
 *   - 账号 Input h-10 + Label(启用持久化时用 AccountHistoryInput 带历史下拉)
 *   - 密码 Input h-10 + Label(右侧忘记密码链接)+ 密码显示/隐藏 toggle
 *   - 图形验证码 Input h-10 + SVG(可选,captchaEnabled=true 时显示)
 *   - 记住密码 + 自动登录 checkbox(可选,enableCredentialPersistence=true 时显示)
 *   - 协议复选框(可选)
 *   - submit Button h-10 w-full + loading
 *
 * 共享包关键差异:
 *   - 用 useState 管表单(避免引入 react-hook-form)
 *   - 图形验证码组件简单占位(调用方可通过 captcha 扩展点自定义,本组件只接受 svg+token 字符串)
 *   - 凭据持久化(2026-07-30 恢复):enableCredentialPersistence=true 时
 *     显示记住密码/自动登录 checkbox + 账号历史下拉,登录成功后持久化到 localStorage
 */
export function PasswordLoginForm({
  t,
  apiClient,
  onSuccess,
  agreed = false,
  onAgreedChange,
  onRequireAgree,
  showAgreeErr,
  captchaEnabled = false,
  inputClassName,
  buttonClassName,
  showForgotPassword = false,
  onForgotPassword,
  forgotPasswordHref,
  enableCredentialPersistence = false,
}: PasswordLoginFormProps) {
  // 账号同步预读;password 初始为空。只有用户显式勾选「记住密码，自动填充」时,
  // 下方 effect 才会从 AES-GCM 保险箱异步解出口令并回填。
  // 「保持登录」与「记住密码」是两个独立选择:前者决定 refresh token 寿命,
  // 后者决定本机是否保存一份加密口令用于下次回填。
  const remembered = React.useMemo(
    () => (enableCredentialPersistence ? loadRememberedCredentials() : null),
    [enableCredentialPersistence],
  )
  const [account, setAccount] = React.useState(remembered?.account ?? '')
  const [password, setPassword] = React.useState('')
  // 「自动登录」默认态 = 上次勾选过的持久标志。
  // 不再要求本机必须已有记住的账号：设置页打开开关或旧版本只存了开关时，
  // 登录页也要默认勾上，否则下一次登录成功会把开关回写成关。
  const [rememberPassword, setRememberPassword] = React.useState(
    enableCredentialPersistence ? loadAutoLogin() : false,
  )
  // 「记住密码，自动填充」默认态：
  // - 该账号已有可解回的口令记录 ⇒ 勾选；
  // - 上一次开了自动登录 ⇒ 默认也勾选，避免「勾了自动登录却没记住密码，
  //   下次只回填账号、不回填密码」。
  const [savePassword, setSavePassword] = React.useState(() => {
    if (!enableCredentialPersistence) return false
    const savedAccount = remembered?.account ?? ''
    return (!!savedAccount && hasRememberedPasswordForAccount(savedAccount)) || loadAutoLogin()
  })
  /** 勾「自动登录」时默认一并保存密码（用户仍可手动取消下面的自动填充勾选） */
  const setRememberPasswordChecked = React.useCallback((v: boolean) => {
    setRememberPassword(v)
    if (v) setSavePassword(true)
  }, [])
  const [captcha, setCaptcha] = React.useState('')
  const [captchaToken, setCaptchaToken] = React.useState<string | null>(null)
  const [captchaSvg, setCaptchaSvg] = React.useState<string | null>(null)
  const [captchaOk, setCaptchaOk] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const formRef = React.useRef<HTMLFormElement>(null)
  /** 上一次 effect 看到的账号,用来区分"换号"与"只是重渲染" */
  const previousAccountRef = React.useRef(remembered?.account?.trim() ?? '')
  /** 口令来源:stored=保险箱回填,user=用户手输;用户手输后不再被自动覆盖 */
  const passwordSourceRef = React.useRef<'stored' | 'user' | ''>('')
  /** 异步解密请求序号:账号快速切换时,旧结果不得覆盖新账号 */
  const passwordRequestRef = React.useRef(0)

  // 口令自动填充：只要账号存在（包括用户在本页重新输入/切换账号，而不再只限于
  // 挂载时已经记住的账号），就去保险箱按账号取一次加密口令并回填。
  // 此前 effect 以 savePassword 状态为前置闸：挂载时没有记住账号 ⇒ savePassword=false
  // ⇒ 用户手动输入账号后永远不查保险箱，表现就是「账号输完了密码没跟着打出来」。
  React.useEffect(() => {
    if (!enableCredentialPersistence) return
    const normalized = account.trim()
    if (previousAccountRef.current !== normalized) {
      previousAccountRef.current = normalized
      // 换号后旧口令立即作废（无论来自回填还是手输），再为新账号尝试回填。
      passwordSourceRef.current = ''
      setPassword('')
    }
    if (!normalized) return
    // 同一个账号下用户已手输过口令：不得用异步解密结果覆盖。
    if (passwordSourceRef.current === 'user') return
    const requestId = ++passwordRequestRef.current
    let cancelled = false
    void getRememberedPasswordForAccount(normalized).then((stored) => {
      if (cancelled || requestId !== passwordRequestRef.current) return
      if (passwordSourceRef.current === 'user') return
      if (!stored) return
      passwordSourceRef.current = 'stored'
      setSavePassword(true)
      setPassword(stored)
    })
    return () => {
      cancelled = true
    }
  }, [account, enableCredentialPersistence])

  // 加载图形验证码
  const refreshCaptcha = React.useCallback(async () => {
    if (!captchaEnabled || !apiClient.fetchCaptcha) return
    setCaptchaOk(false)
    setCaptcha('')
    try {
      const data = await apiClient.fetchCaptcha()
      if (data) {
        setCaptchaSvg(data.svg)
        setCaptchaToken(data.token)
      }
    } catch {
      /* 验证码加载失败不阻塞表单 */
    }
  }, [captchaEnabled, apiClient])

  React.useEffect(() => {
    if (captchaEnabled) void refreshCaptcha()
  }, [captchaEnabled, refreshCaptcha])

  // 2026-11-30:自动登录不再在这里"用回填的口令自动提交一次"。
  // web 端的长期登录由 httpOnly refresh cookie 静默续期(use-auth-bootstrap / use-auth),
  // 表单这一层没有任何可重放的口令;canAutoSubmitCredentials 因此不再被消费
  // (prop 仍保留在接口上,供调用方按旧签名传参,不构成行为回退)。

  /** 2026-12-04: 协议门禁会打断提交 —— 点「登录」先弹协议窗,用户同意后必须再点一次,
   *  现场体验等同于「点了没反应 / 登录失败」。记住被协议拦下的这次提交意向,agreed 变 true 时自动续跑。 */
  const pendingSubmitAfterAgreeRef = React.useRef(false)

  const runLogin = React.useCallback(async () => {
    setError(null)
    if (!account.trim()) {
      setError(t('auth.invalidAccount'))
      return
    }
    if (!password) {
      setError(t('auth.invalidPassword'))
      return
    }
    if (captchaEnabled && !captchaOk) {
      setError(t('auth.captchaPlaceholder'))
      await refreshCaptcha()
      return
    }
    setSubmitting(true)
    try {
      const result: ApiResult<LoginResult> = await apiClient.loginByAccount(
        account,
        password,
        captchaEnabled ? captcha : undefined,
      )
      if (!result.success || !result.data?.accessToken) {
        setError(result.error || t('auth.loginFailed'))
        if (captchaEnabled) await refreshCaptcha()
        return
      }
      // 记住账号(口令与账号分离):
      // - 每次登录成功都写账号历史(ihui-login-history,含去重/置顶/截断)
      // - 勾选「记住密码，自动填充」:账号 + 口令交给 AES-GCM 保险箱;
      //   只有密文落盘成功才保持勾选,失败不退化成明文
      // - 未勾选:只记账号,并清掉旧口令记录
      // - 「保持登录」独立决定 refresh token 的寿命
      if (enableCredentialPersistence) {
        saveLoginHistory(account)
        saveAutoLogin(!!rememberPassword)
        if (savePassword) {
          const saved = await saveRememberedCredentialsWithPassword(account, password)
          if (!saved) setSavePassword(false)
        } else {
          saveRememberedCredentials(account, '')
        }
      }
      await onSuccess?.(result.data)
    } catch (err) {
      // 2026-12-04:catch 一律吞成「登录失败,请重试」时,异常真因(请求层提前失败、
      // 指纹采集抛错、URL 拼装错误等)在浏览器里完全不可见 —— 排查一次登录失败
      // 要重建一轮才知道。这里保留用户可读文案,同时把真因打到 console 供定位。
      console.error('[login-form] submit failed:', err)
      setError(err instanceof Error && err.message ? err.message : t('auth.loginFailed'))
    } finally {
      setSubmitting(false)
    }
  }, [
    account,
    password,
    captchaEnabled,
    captchaOk,
    captcha,
    enableCredentialPersistence,
    rememberPassword,
    savePassword,
    apiClient,
    onSuccess,
    t,
    refreshCaptcha,
  ])

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!agreed) {
      pendingSubmitAfterAgreeRef.current = true
      onRequireAgree?.()
      return
    }
    await runLogin()
  }

  // 协议同意后自动续跑刚才被拦下的那次提交（不再要求用户二次点「登录」）
  React.useEffect(() => {
    if (!pendingSubmitAfterAgreeRef.current || !agreed) return
    pendingSubmitAfterAgreeRef.current = false
    void runLogin()
  }, [agreed, runLogin])

  const handleForgotPassword = (e: React.MouseEvent) => {
    e.preventDefault()
    if (onForgotPassword) {
      onForgotPassword()
    } else if (forgotPasswordHref) {
      window.location.href = forgotPasswordHref
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      onKeyDown={(e) => {
        // 兜底:Radix Dialog/Portal 内浏览器 implicit form submission 在某些场景失效
        // (实测:input 上按 Enter 不触发 form submit,但 form.requestSubmit() 能正常触发)。
        // 原因推测:Radix Dialog Content/FocusScope/Portal 组合干扰了浏览器原生 Enter 提交。
        // 修复:Enter 在 INPUT 上时主动 requestSubmit;AgreementCheckbox 自身 onKeyDown
        // 已处理 Enter(标签 target 不是 INPUT,不进入此分支,避免重复 requestSubmit)。
        // AccountHistoryInput 历史下拉打开 + 高亮项时,Enter 选中账号(stopPropagation 不进此分支)。
        if (
          e.key === 'Enter' &&
          !e.shiftKey &&
          !e.nativeEvent.isComposing &&
          (e.target as HTMLElement).tagName === 'INPUT'
        ) {
          e.preventDefault()
          e.currentTarget.requestSubmit()
        }
      }}
      className="space-y-3"
      noValidate
    >
      {error && <ErrorAlert message={error} />}

      <div className="space-y-1.5">
        <Label htmlFor="login-form-account">{t('auth.account')}</Label>
        {enableCredentialPersistence ? (
          <AccountHistoryInput
            t={t}
            id="login-form-account"
            type="text"
            autoComplete="username"
            placeholder={t('auth.accountPlaceholder')}
            inputClassName={cn('h-10', inputClassName)}
            value={account}
            onChange={setAccount}
            disabled={submitting}
            ariaLabel={t('auth.account')}
            active={!submitting}
          />
        ) : (
          <Input
            id="login-form-account"
            name="username"
            type="text"
            autoComplete="username"
            required
            aria-required
            placeholder={t('auth.accountPlaceholder')}
            className={cn('h-10', inputClassName)}
            value={account}
            onChange={(e) => setAccount(e.target.value)}
            disabled={submitting}
            data-testid="login-account-input"
          />
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="login-form-password">{t('auth.password')}</Label>
          {showForgotPassword && (onForgotPassword || forgotPasswordHref) && (
            <Button
              variant="bare"
              size="auto"
              onClick={handleForgotPassword}
              className="text-xs text-muted-foreground hover:text-primary"
            >
              {t('auth.forgotPassword')}
            </Button>
          )}
        </div>
        <PasswordInput
          id="login-form-password"
          name="password"
          autoComplete="current-password"
          required
          aria-required
          placeholder={t('auth.passwordPlaceholder')}
          className={cn('h-10', inputClassName)}
          value={password}
          onChange={(e) => {
            passwordSourceRef.current = 'user'
            setPassword(e.target.value)
          }}
          disabled={submitting}
          data-testid="login-password-input"
          showLabel={t('a11y.showPassword')}
          hideLabel={t('a11y.hidePassword')}
        />
      </div>

      {captchaEnabled && (
        <div className="space-y-1.5">
          <Label htmlFor="login-form-captcha">{t('auth.captcha')}</Label>
          <div className="flex items-center gap-2">
            <Input
              id="login-form-captcha"
              name="captcha"
              placeholder={t('auth.captchaPlaceholder')}
              autoComplete="off"
              required
              aria-required
              className={cn('h-10 flex-1', inputClassName)}
              value={captcha}
              onChange={(e) => {
                setCaptcha(e.target.value)
                if (captchaToken && e.target.value.length >= 4) {
                  setCaptchaOk(true)
                }
              }}
              disabled={submitting}
              data-testid="login-captcha-input"
            />
            {captchaSvg ? (
              <Button
                variant="bare"
                size="lg"
                type="button"
                onClick={() => void refreshCaptcha()}
                aria-label={t('auth.captchaRefresh')}
                className="inline-flex shrink-0 items-center justify-center rounded-md border border-line-container bg-background px-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                tabIndex={-1}
              >
                <span
                  className="h-10 w-[100px] [&_svg]:h-full [&_svg]:w-full"
                  dangerouslySetInnerHTML={{ __html: captchaSvg }}
                />
              </Button>
            ) : (
              <Button
                aria-label="刷新验证码"
                size="lg"
                type="button"
                variant="outline"
                className="shrink-0 px-3 text-sm px-4"
                onClick={() => void refreshCaptcha()}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
      )}

      {enableCredentialPersistence && (
        <label
          data-testid="remember-password-checkbox"
          className="group flex cursor-pointer items-center gap-2 select-none rounded-md"
        >
          <span
            role="checkbox"
            aria-checked={rememberPassword}
            aria-label={t('auth.autoLogin')}
            tabIndex={0}
            data-testid="remember-password-checkbox-box"
            onClick={(e) => {
              // preventDefault 掐掉 label 的默认转发(避免 sr-only input 被再点一次 → 双切换),
              // 同时避免焦点被交给隐藏 input(与 AgreementCheckbox 同款处理)。
              e.preventDefault()
              setRememberPasswordChecked(!rememberPassword)
            }}
            onKeyDown={(e) => {
              if (e.key === ' ') {
                e.preventDefault()
                setRememberPasswordChecked(!rememberPassword)
              } else if (e.key === 'Enter') {
                // Enter:提交所在表单(与 AgreementCheckbox 行为一致)
                e.preventDefault()
                const form = e.currentTarget.closest('form')
                if (form instanceof HTMLFormElement) form.requestSubmit()
              }
            }}
            className={cn(
              'flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-md border border-line-container outline-none transition-all duration-200',
              'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
              rememberPassword
                ? 'border-transparent bg-cta text-cta-foreground'
                : 'border-line-container bg-background group-hover:border-line-container-strong',
            )}
          >
            {rememberPassword && <Check aria-hidden="true" className="h-3 w-3" strokeWidth={3} />}
          </span>
          <input
            type="checkbox"
            className="sr-only"
            tabIndex={-1}
            checked={rememberPassword}
            onChange={(e) => setRememberPasswordChecked(e.target.checked)}
          />
          <span className="text-xs leading-5 text-muted-foreground">{t('auth.autoLogin')}</span>
        </label>
      )}

      {enableCredentialPersistence && (
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label
              data-testid="save-password-checkbox"
              className="group flex cursor-pointer items-center gap-2 select-none rounded-md"
            >
              <span
                role="checkbox"
                aria-checked={savePassword}
                aria-label={t('auth.rememberPasswordAutoFill')}
                tabIndex={0}
                data-testid="save-password-checkbox-box"
                onClick={(e) => {
                  e.preventDefault()
                  setSavePassword((v) => !v)
                }}
                onKeyDown={(e) => {
                  if (e.key === ' ') {
                    e.preventDefault()
                    setSavePassword((v) => !v)
                  } else if (e.key === 'Enter') {
                    e.preventDefault()
                    const form = e.currentTarget.closest('form')
                    if (form instanceof HTMLFormElement) form.requestSubmit()
                  }
                }}
                className={cn(
                  'flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-md border border-line-container outline-none transition-all duration-200',
                  'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
                  savePassword
                    ? 'border-transparent bg-cta text-cta-foreground'
                    : 'border-line-container bg-background group-hover:border-line-container-strong',
                )}
              >
                {savePassword && <Check aria-hidden="true" className="h-3 w-3" strokeWidth={3} />}
              </span>
              <input
                type="checkbox"
                className="sr-only"
                tabIndex={-1}
                checked={savePassword}
                onChange={(e) => setSavePassword(e.target.checked)}
              />
              <span className="text-xs leading-5 text-muted-foreground">
                {t('auth.rememberPasswordAutoFill')}
              </span>
            </label>
            {savePassword && (
              <Button
                variant="bare"
                size="auto"
                className="shrink-0 text-xs text-muted-foreground underline-offset-2 hover:text-primary hover:underline"
                onClick={async () => {
                  await purgeRememberedPasswordVault()
                  passwordSourceRef.current = ''
                  setSavePassword(false)
                  setPassword('')
                }}
              >
                {t('auth.clearSavedPassword')}
              </Button>
            )}
          </div>
          <p className="text-size-caption leading-4 text-muted-foreground/80">
            {t('auth.rememberPasswordAutoFillHint')}
          </p>
        </div>
      )}

      <AgreementCheckbox
        t={t}
        checked={agreed}
        onChange={(v) => onAgreedChange?.(v)}
        error={showAgreeErr && !agreed}
      />
      {showAgreeErr && !agreed && (
        <p className="text-xs text-destructive">{t('auth.agreeRequired')}</p>
      )}

      <Button
        size="lg"
        type="submit"
        className={cn('w-full px-4', buttonClassName)}
        disabled={submitting}
        data-testid="login-submit"
      >
        {submitting && <Loading iconOnly size="md" className="mr-2 h-4 w-4" />}
        {t('auth.loginBtn')}
      </Button>
    </form>
  )
}

/** 错误提示由 login-error-alert.tsx 统一实现（原此处第二份实现已收口）。 */
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
