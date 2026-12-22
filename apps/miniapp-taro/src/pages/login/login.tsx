// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { toFriendlyOr } from '@ihui/shared/utils'
import { useTt, useI18n } from '@/i18n'
import { FONT_WEIGHTS, taroType } from '@ihui/design-tokens'
import { View, Text, Input, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState, useMemo, useRef, useEffect, useCallback, type ReactNode } from 'react'
import { MOBILE_LOGIN_TABS, type MobileLoginTab } from '@ihui/types'
import { useUserStore } from '@/stores/user'
import { sendSmsCode, loginBySms, loginByPassword, sendEmailCode, loginByEmailCode } from '@/api'
import { useLoginForm, type LoginApiResult, type LoginUser } from '@ihui/shared/hooks'
import { credentialStorage } from '@/lib/credential-storage'
import type { UserInfo } from '@/utils/auth'
import PhoneAreaCodePicker from '@/components/PhoneAreaCodePicker'
// 聚焦态描边走本端唯一实现(端内 wxss 没有 :focus 可用,只能运行时切档)
import { FocusInput } from '@/components/FocusField'
import PasswordVisibilityToggle from '@/components/PasswordVisibilityToggle'
import LoginPopUp from '@/components/LoginPopUp'
import ThemeRoot from '@/components/ThemeRoot'
import LineIcon from '@/components/LineIcon'
import './login.css'
import { aizhsUrl } from '@/constants/icon-urls'
import {
  loadTenantProviders,
  preloadTenantProviders,
  resolveProviderConfig,
} from '@/lib/tenant-providers'

/** 登录 tab(与 mobile-rn 共用 @ihui/types 的移动端页签词表:邮箱验证码/手机验证码/密码) */
type LoginTab = MobileLoginTab
const LOGIN_TABS: readonly LoginTab[] = MOBILE_LOGIN_TABS

export default function Login() {
  const { t } = useI18n()
  const tt = useTt()
  const { setAuth } = useUserStore()
  const [loginType, setLoginType] = useState<LoginTab>('phone')

  // 视觉状态:区号 / 密码可见性 / 输入框聚焦 / 协议勾选
  const [phoneHead, setPhoneHead] = useState('+86')
  const [showPwd, setShowPwd] = useState(false)
  const [isPhoneFocused, setIsPhoneFocused] = useState(false)
  const [isEmailFocused, setIsEmailFocused] = useState(false)
  const [isChecked, setIsChecked] = useState(false)
  const [showAgreeErr, setShowAgreeErr] = useState(false)

  // 登录成功后的角色展示弹窗(可选增强,LoginPopUp)
  const [showLoginPopUp, setShowLoginPopUp] = useState(false)
  const [popupUser, setPopupUser] = useState<UserInfo | null>(null)

  // 内联错误提示(对齐 RN errorAlert)
  const [inlineError, setInlineError] = useState('')

  // ===== 短信验证码登录状态 =====
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [isSmsLogging, setIsSmsLogging] = useState(false)
  const [phoneCountdown, setPhoneCountdown] = useState(0)
  const phoneTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // ===== 邮箱验证码登录状态(对齐 RN email tab) =====
  const [email, setEmail] = useState('')
  const [emailCode, setEmailCode] = useState('')
  const [emailSending, setEmailSending] = useState(false)
  const [emailCountdown, setEmailCountdown] = useState(0)
  const [emailLoading, setEmailLoading] = useState(false)
  const emailTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const phoneCodeBtnText = useMemo(
    () =>
      phoneCountdown > 0
        ? `${phoneCountdown}${tt('login.codeCountdownSuffix', '秒后重新获取')}`
        : t('login.getCode'),
    [phoneCountdown, tt, t],
  )
  const phoneCodeBtnDisabled = useMemo(
    () => phoneCountdown > 0 || phone.length !== 11,
    [phoneCountdown, phone],
  )

  const emailCodeBtnText = useMemo(
    () =>
      emailCountdown > 0
        ? `${emailCountdown}${tt('login.codeCountdownSuffix', '秒后重新获取')}`
        : t('login.getCode'),
    [emailCountdown, tt, t],
  )
  const emailCodeBtnDisabled = useMemo(
    () => emailCountdown > 0 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
    [emailCountdown, email],
  )

  useEffect(() => {
    // 卸载时清理所有倒计时定时器:缓存 ref 对象(而非 .current 值),
    // 在 cleanup 时读取最新 id,避免捕获挂载瞬间的 null 导致定时器泄漏。
    const timers = [timerRef, phoneTimerRef, emailTimerRef]
    return () => {
      for (const ref of timers) {
        if (ref.current) clearInterval(ref.current)
      }
    }
  }, [])

  // 运行时租户配置:挂载即静默预取(≤3s 超时,失败静默),不 await、不阻塞本页渲染;
  // 微信入口点击时由 handleWechatLogin 经 tenant-providers 解析器读取缓存。
  useEffect(() => {
    preloadTenantProviders()
  }, [])

  // 协议校验(对齐 RN requireAgree:未勾选 → 阻止提交 + 显示红色提示)
  const requireAgree = useCallback((): boolean => {
    if (!isChecked) {
      setShowAgreeErr(true)
      return false
    }
    setShowAgreeErr(false)
    return true
  }, [isChecked])

  async function sendSms() {
    if (phoneCodeBtnDisabled) return
    try {
      await sendSmsCode(phone)
      Taro.showToast({ title: t('login.codeSent'), icon: 'success' })
      setPhoneCountdown(60)
      phoneTimerRef.current = setInterval(() => {
        setPhoneCountdown((prev) => {
          if (prev <= 1 && phoneTimerRef.current) {
            clearInterval(phoneTimerRef.current)
            phoneTimerRef.current = null
          }
          return prev <= 1 ? 0 : prev - 1
        })
      }, 1000)
    } catch {
      // 错误已由 request 统一提示
    }
  }

  async function sendEmail() {
    if (emailCodeBtnDisabled) return
    setEmailSending(true)
    try {
      await sendEmailCode(email)
      Taro.showToast({ title: t('login.codeSent'), icon: 'success' })
      setEmailCountdown(60)
      emailTimerRef.current = setInterval(() => {
        setEmailCountdown((prev) => {
          if (prev <= 1 && emailTimerRef.current) {
            clearInterval(emailTimerRef.current)
            emailTimerRef.current = null
          }
          return prev <= 1 ? 0 : prev - 1
        })
      }, 1000)
    } catch {
      // 错误已统一提示
    } finally {
      setEmailSending(false)
    }
  }

  // ===== 手机号验证码登录 =====
  async function handleSmsLogin() {
    if (isSmsLogging) return
    if (!requireAgree()) return
    if (phone.length !== 11) {
      Taro.showToast({ title: t('login.phoneInvalid'), icon: 'none' })
      return
    }
    setIsSmsLogging(true)
    try {
      const res = await loginBySms(phone, code)
      setAuth(res.accessToken, res.user, res.refreshToken)
      credentialStorage.saveLoginHistory(phone)
      setPopupUser(res.user ?? null)
      setShowLoginPopUp(true)
    } catch {
      // 错误已统一提示
    } finally {
      setIsSmsLogging(false)
    }
  }

  // ===== 邮箱验证码登录(对齐 RN /auth/login/email) =====
  async function handleEmailLogin() {
    if (emailLoading) return
    if (!requireAgree()) return
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !emailCode) {
      Taro.showToast({ title: t('login.emailInvalid'), icon: 'none' })
      return
    }
    setEmailLoading(true)
    try {
      const res = await loginByEmailCode(email, emailCode)
      setAuth(res.accessToken, res.user, res.refreshToken)
      credentialStorage.saveLoginHistory(email)
      setPopupUser(res.user ?? null)
      setShowLoginPopUp(true)
    } catch {
      // 错误已统一提示
    } finally {
      setEmailLoading(false)
    }
  }

  // ===== 密码登录:用 @ihui/shared useLoginForm 替代本地 useState + handleLogin =====
  const lastLoginUserRef = useRef<UserInfo | undefined>(undefined)

  const loginApi = useCallback(
    async (account: string, password: string): Promise<LoginApiResult> => {
      try {
        const res = await loginByPassword(account, password)
        lastLoginUserRef.current = res.user
        const user: LoginUser | undefined = res.user
          ? {
              id: String(res.user.id ?? ''),
              nickname: res.user.nickname ?? '',
              avatar: res.user.avatar,
            }
          : undefined
        return {
          success: true,
          accessToken: res.accessToken,
          refreshToken: res.refreshToken,
          user,
        }
      } catch {
        return { success: false, error: '' }
      }
    },
    [],
  )

  const handlePasswordLoginSuccess = useCallback(
    (accessToken: string, refreshToken: string, user?: LoginUser) => {
      const fullUser: UserInfo | undefined = lastLoginUserRef.current ?? user
      if (fullUser) {
        setAuth(accessToken, fullUser, refreshToken)
      }
    },
    [setAuth],
  )

  const handlePasswordSuccess = useCallback(() => {
    setPopupUser(lastLoginUserRef.current ?? null)
    setShowLoginPopUp(true)
  }, [])

  const form = useLoginForm({
    loginApi,
    storage: credentialStorage,
    onLoginSuccess: handlePasswordLoginSuccess,
    onSuccess: handlePasswordSuccess,
  })

  const translateError = useCallback(
    (err: string | null): string => {
      if (!err) return ''
      if (err.startsWith('auth.') || err.startsWith('login.')) {
        return t(err) !== err ? t(err) : ''
      }
      return err
    },
    [t],
  )

  useEffect(() => {
    if (form.error) {
      setInlineError(translateError(form.error))
    }
  }, [form.error, translateError])

  const isLogging =
    loginType === 'phone' ? isSmsLogging : loginType === 'email' ? emailLoading : form.loading

  function handleLoginClick() {
    if (isLogging) return
    if (!requireAgree()) return
    if (loginType === 'phone') {
      void handleSmsLogin()
    } else if (loginType === 'email') {
      void handleEmailLogin()
    } else {
      void form.login()
    }
  }

  function openAgreement(type: 'user' | 'privacy') {
    const url =
      type === 'user'
        ? '/pkg-about/about/agreement/index?type=user-agreement'
        : '/pkg-about/about/privacy'
    Taro.navigateTo({ url })
  }

  async function handleWechatLogin() {
    if (process.env.TARO_ENV === 'weapp' || process.env.TARO_ENV === 'alipay') {
      // 等运行时租户配置落定(≤3s 超时,失败按编译期兜底),再判断本租户是否开放微信入口。
      await loadTenantProviders()
      const wechatConfig = resolveProviderConfig('wechat')
      if (!wechatConfig.enabled) {
        // 租户显式关停 / 未配置该入口:如实提示,不拉起静默登录。
        Taro.showToast({ title: t('login.wechatUnavailable'), icon: 'none' })
        return
      }
      setIsSmsLogging(true)
      useUserStore
        .getState()
        .loginByMiniApp({ withProfile: false })
        .then(() => {
          Taro.showToast({ title: t('login.loginSuccess'), icon: 'success' })
          setTimeout(() => Taro.reLaunch({ url: '/pages/index/index' }), 600)
        })
        .catch((e: unknown) => {
          // 判据已经把"未绑定 openid"和"答复不对"分成两条错误抛上来,
          // 这里必须把原因原样递到人眼前 —— 糊成一句"微信登录失败"就是让人原地重试一个走不通的分支。
          const reason = toFriendlyOr(e, '')
          Taro.showToast({ title: reason || t('login.wechatFailed'), icon: 'none' })
        })
        .finally(() => setIsSmsLogging(false))
    } else {
      // 非微信/支付宝容器(含 H5):这里不跳转,只如实说明 + 给出同页就有的下一步。
      // 立因:原先这条 else 导到 handleSsoLogin(),而 web-view 里没有任何一方接管
      // ihui-miniapp://sso/callback,跳过去必然拿不回登录态 = 死路;而手机号/邮箱
      // 验证码/密码三条在本页就是通的。
      // 现状(2026-10-22/G-957 代码腿):小程序接收腿已就位 —— pages/webview 的 onMessage
      // 接管 sso_code 回传并走 consumeSsoCode 换登录态;但 web 侧发送腿
      // (wx.miniProgram.postMessage)与小程序后台业务域名白名单仍未落地,整条闭环
      // 未通,本分支维持不导过去。
      Taro.showToast({ title: t('login.wechatUnavailable'), icon: 'none' })
    }
  }

  function handleSsoLogin() {
    // G-957:接收腿已就位(pages/webview onMessage → consumeSsoCode → 落 token → reLaunch),
    // 但 web 侧发送腿(wx.miniProgram.postMessage,需 jweixin)与小程序后台业务域名白名单
    // 都未落地;webview 内把 redirect 指向 ihui-miniapp://sso/callback 没有 OS 深链
    // 处理器接管,点进去必然停在 web 页拿不回登录态。故这里不再导航到那条死路,
    // 改为显式可见的暂不支持提示,并把用户引到本页可用的替代入口。
    void Taro.showModal({
      title: tt('login.ssoLoginTitle', '智汇AI网页授权登录'),
      content: t('login.ssoUnavailable'),
      showCancel: false,
      confirmText: t('common.confirm'),
    })
  }

  // phone/email 输入框:password 模式绑定 form.account(phone/email 模式的
  // accountValue 未被消费,已于 2026-09-10 清理)
  const onAccountInput = (e: { detail: { value: string } }) => {
    const v = e.detail.value
    setInlineError('')
    if (loginType === 'phone') setPhone(v)
    else if (loginType === 'email') setEmail(v)
    else form.setAccount(v)
  }

  // ===== 历史账号下拉(账号/邮箱/手机号通用;对齐 RN HistoryDropdown) =====
  const historyList = useMemo(() => {
    const list = credentialStorage.loadLoginHistory()
    const current = loginType === 'phone' ? phone : loginType === 'email' ? email : form.account
    return list.filter((a) => a !== current && a.length > 0)
  }, [loginType, phone, email, form.account])
  const [historyOpen, setHistoryOpen] = useState(false)

  function removeHistory(account: string) {
    const next = credentialStorage.removeFromLoginHistory?.(account) ?? []
    void next
  }
  function clearHistory() {
    credentialStorage.clearLoginHistory?.()
  }

  // identityTypy 不在 UserInfo 类型中,用交叉类型 + typeof 守卫安全读取(禁 any)
  const popupUserExt = popupUser as (UserInfo & { identityTypy?: unknown }) | null
  const popupIdentityTypy =
    typeof popupUserExt?.identityTypy === 'number' ? popupUserExt.identityTypy : 0

  return (
    <ThemeRoot className="container-ali">
      <View className="login-page">
        {/* ===== 顶部:logo + 品牌(对齐 RN header) ===== */}
        <View className="login-header">
          <View className="login-logo-box">
            <Image
              className="login-logo"
              src={aizhsUrl('remote-images/sqlogo.svg')}
              mode="aspectFit"
            />
          </View>
          <Text className="login-welcome">{t('login.brand')}</Text>
        </View>

        {/* ===== 内联错误提示(对齐 RN errorAlert) ===== */}
        {inlineError ? (
          <View className="login-error-alert">
            <LineIcon
              className="login-error-icon"
              name="triangle-alert"
              size={28}
              color="var(--color-danger)"
            />
            <Text className="login-error-text">{inlineError}</Text>
          </View>
        ) : null}

        {/* ===== 3 tab 切换(对齐 RN tabBar:分段控件) ===== */}
        <View className="login-tabbar">
          {LOGIN_TABS.map((tab) => {
            const active = tab === loginType
            const label =
              tab === 'email'
                ? tt('login.emailLogin', '邮箱登录')
                : tab === 'phone'
                  ? t('login.phoneLogin')
                  : t('login.passwordLogin')
            return (
              <View
                key={tab}
                className={`login-tab ${active ? 'login-tab-active' : ''}`}
                hoverClass="opacity-60"
                onClick={() => {
                  setLoginType(tab)
                  setShowAgreeErr(false)
                  setInlineError('')
                }}
              >
                <Text className={active ? 'login-tab-text-active' : ''}>{label}</Text>
              </View>
            )
          })}
        </View>

        {/* ===== 邮箱登录表单 ===== */}
        {loginType === 'email' ? (
          <View className="login-tabcontent">
            <View className="login-field">
              <Text className="login-label">{tt('login.email', '邮箱')}</Text>
              <View>
                <FocusInput
                  className="login-input"
                  type="text"
                  placeholder={tt('login.emailPlaceholder', '请输入邮箱')}
                  placeholderStyle={`color: var(--color-muted-foreground);font-size: ${taroType.body.fontSize};font-weight: ${FONT_WEIGHTS.regular};`}
                  value={email}
                  onInput={onAccountInput}
                  onFocus={() => setIsEmailFocused(true)}
                  onBlur={() => setIsEmailFocused(false)}
                />
                {historyOpen && isEmailFocused && historyList.length > 0 ? (
                  <HistoryDropdown
                    items={historyList}
                    onSelect={(v) => {
                      setEmail(v)
                      setHistoryOpen(false)
                    }}
                    onRemove={removeHistory}
                    onClear={clearHistory}
                    clearText={tt('login.clearHistory', '清空全部')}
                    removeLabel={tt('login.removeHistory', '删除该账号')}
                  />
                ) : null}
              </View>
            </View>
            <View className="login-field">
              <Text className="login-label">{tt('login.code', '验证码')}</Text>
              <View className="login-coderow">
                <FocusInput
                  className="login-input login-code-input"
                  type="number"
                  maxlength={6}
                  placeholder={t('login.codePlaceholder')}
                  placeholderStyle={`color: var(--color-muted-foreground);font-size: ${taroType.body.fontSize};font-weight: ${FONT_WEIGHTS.regular};`}
                  value={emailCode}
                  onInput={(e) => setEmailCode(e.detail.value)}
                />
                <View
                  className={`login-sendcode ${emailCodeBtnDisabled || emailSending ? 'login-sendcode-disabled' : ''}`}
                  hoverClass="opacity-60"
                  onClick={sendEmail}
                >
                  <Text>{emailSending ? tt('login.sending', '发送中…') : emailCodeBtnText}</Text>
                </View>
              </View>
            </View>

            <AgreementRow
              checked={isChecked}
              err={showAgreeErr}
              onChange={setIsChecked}
              onOpenTerms={() => openAgreement('user')}
              onOpenPrivacy={() => openAgreement('privacy')}
              tt={tt}
            />
            <PrimaryLoginButton onClick={() => void handleLoginClick()} loading={isLogging}>
              {isLogging ? t('login.logging') : t('login.login')}
            </PrimaryLoginButton>
          </View>
        ) : null}

        {/* ===== 手机号登录表单 ===== */}
        {loginType === 'phone' ? (
          <View className="login-tabcontent">
            <View className="login-field">
              <Text className="login-label">{tt('login.phone', '手机号')}</Text>
              <View
                className={`login-phone-row ${isPhoneFocused ? 'login-phone-row-focused' : ''}`}
              >
                <PhoneAreaCodePicker
                  value={phoneHead}
                  onChange={setPhoneHead}
                  focused={isPhoneFocused}
                />
                <Input
                  className="login-input login-phone-input"
                  type="number"
                  maxlength={11}
                  placeholder={t('login.phonePlaceholder')}
                  placeholderStyle={`color: var(--color-muted-foreground);font-size: ${taroType.body.fontSize};font-weight: ${FONT_WEIGHTS.regular};`}
                  value={phone}
                  onInput={onAccountInput}
                  onFocus={() => {
                    setIsPhoneFocused(true)
                    setHistoryOpen(false)
                  }}
                  onBlur={() => setIsPhoneFocused(false)}
                />
              </View>
              {isPhoneFocused && historyList.length > 0 ? (
                <HistoryDropdown
                  items={historyList}
                  onSelect={(v) => {
                    setPhone(v.replace(/\D/g, '').slice(0, 11))
                    setHistoryOpen(false)
                  }}
                  onRemove={removeHistory}
                  onClear={clearHistory}
                  clearText={tt('login.clearHistory', '清空全部')}
                  removeLabel={tt('login.removeHistory', '删除该账号')}
                />
              ) : null}
            </View>
            <View className="login-field">
              <Text className="login-label">{tt('login.code', '验证码')}</Text>
              <View className="login-coderow">
                <FocusInput
                  className="login-input login-code-input"
                  type="number"
                  maxlength={6}
                  placeholder={t('login.codePlaceholder')}
                  placeholderStyle={`color: var(--color-muted-foreground);font-size: ${taroType.body.fontSize};font-weight: ${FONT_WEIGHTS.regular};`}
                  value={code}
                  onInput={(e) => setCode(e.detail.value)}
                />
                <View
                  className={`login-sendcode ${phoneCodeBtnDisabled ? 'login-sendcode-disabled' : ''}`}
                  hoverClass="opacity-60"
                  onClick={sendSms}
                >
                  <Text>{phoneCodeBtnText}</Text>
                </View>
              </View>
            </View>

            <AgreementRow
              checked={isChecked}
              err={showAgreeErr}
              onChange={setIsChecked}
              onOpenTerms={() => openAgreement('user')}
              onOpenPrivacy={() => openAgreement('privacy')}
              tt={tt}
            />
            <PrimaryLoginButton onClick={() => void handleLoginClick()} loading={isLogging}>
              {isLogging ? t('login.logging') : t('login.login')}
            </PrimaryLoginButton>
          </View>
        ) : null}

        {/* ===== 账号密码登录表单 ===== */}
        {loginType === 'password' ? (
          <View className="login-tabcontent">
            <View className="login-field">
              <Text className="login-label">{tt('login.account', '账号')}</Text>
              <View>
                <FocusInput
                  className="login-input"
                  type="text"
                  placeholder={tt('login.accountPlaceholder', '手机号 / 邮箱 / 账号')}
                  placeholderStyle={`color: var(--color-muted-foreground);font-size: ${taroType.body.fontSize};font-weight: ${FONT_WEIGHTS.regular};`}
                  value={form.account}
                  onInput={(e) => {
                    form.setAccount(e.detail.value)
                    setInlineError('')
                  }}
                  onFocus={() => {
                    setHistoryOpen(true)
                  }}
                />
                {historyOpen && historyList.length > 0 ? (
                  <HistoryDropdown
                    items={historyList}
                    onSelect={(v) => {
                      form.setAccount(v)
                      setHistoryOpen(false)
                    }}
                    onRemove={removeHistory}
                    onClear={clearHistory}
                    clearText={tt('login.clearHistory', '清空全部')}
                    removeLabel={tt('login.removeHistory', '删除该账号')}
                  />
                ) : null}
              </View>
            </View>
            <View className="login-field">
              <View className="login-label-row">
                <Text className="login-label">{t('login.password')}</Text>
                <Text
                  className="login-forgot"
                  onClick={() => Taro.navigateTo({ url: '/pages/forgot-password/index' })}
                >
                  {t('login.forgotPassword')}
                </Text>
              </View>
              <View className="login-password-row">
                <FocusInput
                  className="login-input login-password-input"
                  password={!showPwd}
                  placeholder={t('login.passwordPlaceholder')}
                  placeholderStyle={`color: var(--color-muted-foreground);font-size: ${taroType.body.fontSize};font-weight: ${FONT_WEIGHTS.regular};`}
                  value={form.password}
                  onInput={(e) => form.setPassword(e.detail.value)}
                />
                <PasswordVisibilityToggle
                  visible={showPwd}
                  onToggle={() => setShowPwd((v) => !v)}
                />
              </View>
            </View>

            <AgreementRow
              checked={isChecked}
              err={showAgreeErr}
              onChange={setIsChecked}
              onOpenTerms={() => openAgreement('user')}
              onOpenPrivacy={() => openAgreement('privacy')}
              tt={tt}
              rightNode={
                <View
                  className="login-autologin"
                  hoverClass="opacity-60"
                  onClick={() => form.setAutoLogin(!form.autoLogin)}
                >
                  <View
                    className={`custom-checkbox ${form.autoLogin ? 'custom-checkbox-checked' : ''}`}
                  >
                    {/* 勾选符:原勾字符 → LineIcon。取值就是该字符实际渲染出来的那档:
                        login.css 的 .custom-checkmark 记 font-size 22rpx / color
                        var(--color-card)(该规则只剩排版属性,已随之删除,故类名不再挂)。
                        居中由父级 .custom-checkbox 的 flex 负责,与原先字符居中同位。 */}
                    {form.autoLogin ? (
                      <LineIcon name="check" size={22} color="var(--color-card)" />
                    ) : null}
                  </View>
                  <Text className="login-autologin-text">{tt('login.autoLogin', '自动登录')}</Text>
                </View>
              }
            />
            <PrimaryLoginButton onClick={() => void handleLoginClick()} loading={isLogging}>
              {isLogging ? t('login.logging') : t('login.login')}
            </PrimaryLoginButton>
          </View>
        ) : null}

        {/* ===== 第三方登录区:微信主推按钮 + "或"(原 Google 图标格已摘:端内无 Google 登录实现) ===== */}
        <View className="login-thirdparty">
          <View className="login-wechat-btn" hoverClass="opacity-60" onClick={handleWechatLogin}>
            <Image
              className="login-wechat-icon"
              src={aizhsUrl('remote-images/wx.svg')}
              mode="aspectFit"
            />
            <Text>{t('login.wechatLogin')}</Text>
          </View>

          <View className="login-divider">
            <View className="login-divider-line" />
            <Text className="login-divider-text">{tt('login.or', '或')}</Text>
            <View className="login-divider-line" />
          </View>
        </View>

        {/* ===== SSO 按钮(弱化,轮廓样式;对齐 RN ssoBtn) ===== */}
        <View className="login-sso-btn" hoverClass="opacity-60" onClick={handleSsoLogin}>
          <Text>{tt('login.ssoLoginTitle', '智汇AI网页授权登录')}</Text>
        </View>

        {/* ===== 注册链接(对齐 RN registerRow) ===== */}
        <View className="login-register-row">
          <Text className="login-register-text">{tt('login.noAccount', '没有账号?')}</Text>
          <Text
            className="login-register-link"
            onClick={() => Taro.navigateTo({ url: '/pages/register/index' })}
          >
            {tt('login.registerNow', '立即注册')}
          </Text>
        </View>
      </View>

      {/* 登录后角色展示弹窗(可选增强) */}
      <LoginPopUp
        visible={showLoginPopUp}
        userInfo={{
          nickname: popupUser?.nickname || popupUser?.userName || '',
          avatar: popupUser?.avatar || '',
          isVip: popupUser?.isVip ? 1 : 0,
          identityTypy: popupIdentityTypy,
        }}
        onClose={() => {
          setShowLoginPopUp(false)
          Taro.reLaunch({ url: '/pages/index/index' })
        }}
        onUpgrade={() => {
          setShowLoginPopUp(false)
          Taro.navigateTo({ url: '/pkg-shop/vip/index' })
        }}
      />
    </ThemeRoot>
  )
}

/* ===== 协议同意行(对齐 RN AgreementRow:16×16 checkbox + 链接) ===== */
function AgreementRow({
  checked,
  err,
  onChange,
  onOpenTerms,
  onOpenPrivacy,
  tt,
  rightNode,
}: {
  checked: boolean
  err: boolean
  onChange: (v: boolean) => void
  onOpenTerms: () => void
  onOpenPrivacy: () => void
  tt: (k: string, fb: string) => string
  rightNode?: ReactNode
}) {
  return (
    <View className="login-agreement">
      <View className="login-agreement-main">
        <View
          className={`custom-checkbox ${err && !checked ? 'custom-checkbox-error' : ''} ${checked ? 'custom-checkbox-checked' : ''}`}
          hoverClass="opacity-60"
          onClick={() => onChange(!checked)}
        >
          {/* 勾选符:原勾字符 → LineIcon;两处勾选(自动登录 / 协议)同取值,
              详见上方自动登录那处的取值出处说明。 */}
          {checked ? <LineIcon name="check" size={22} color="var(--color-card)" /> : null}
        </View>
        <Text className="login-agreement-text">
          {tt('login.agreePrefix', '我已阅读并同意')}
          <Text className="textItem" onClick={onOpenTerms}>
            {tt('login.termsOfService', '《用户协议》')}
          </Text>
          {tt('login.and', '和')}
          <Text className="textItem" onClick={onOpenPrivacy}>
            {tt('login.privacyPolicy', '《隐私政策》')}
          </Text>
        </Text>
        {rightNode ? <View className="login-agreement-right">{rightNode}</View> : null}
      </View>
      {err && !checked ? (
        <Text className="login-agreement-error">
          {tt('login.agreeRequired', '请先阅读并同意服务协议和隐私政策')}
        </Text>
      ) : null}
    </View>
  )
}

/* ===== 主登录按钮(对齐 RN PrimaryLoginButton:灰蓝底圆角) ===== */
function PrimaryLoginButton({
  children,
  onClick,
  loading,
}: {
  children: ReactNode
  onClick: () => void
  loading: boolean
}) {
  return (
    <View
      className={`login-primary-btn ${loading ? 'login-btn-disabled' : ''}`}
      hoverClass="opacity-60"
      onClick={loading ? undefined : onClick}
    >
      <Text className="login-primary-btn-text">{children}</Text>
    </View>
  )
}

/* ===== 历史账号下拉(对齐 RN HistoryDropdown) ===== */
function HistoryDropdown({
  items,
  onSelect,
  onRemove,
  onClear,
  clearText,
  removeLabel,
}: {
  items: string[]
  onSelect: (v: string) => void
  onRemove: (v: string) => void
  onClear: () => void
  clearText: string
  /** 单条删除的无障碍名称(矢量图标本身无文字,读屏需要)**/
  removeLabel: string
}) {
  return (
    <View className="login-history-dropdown">
      {items.map((acc) => (
        <View key={acc} className="login-history-item">
          <Text className="login-history-item-main" onClick={() => onSelect(acc)} numberOfLines={1}>
            {acc}
          </Text>
          <View
            className="login-history-item-del"
            hoverClass="opacity-60"
            onClick={() => onRemove(acc)}
            ariaRole="button"
            ariaLabel={removeLabel}
          >
            <LineIcon
              name="x"
              size={taroType.title.fontSize}
              color="var(--color-muted-foreground)"
            />
          </View>
        </View>
      ))}
      {onClear ? (
        <View className="login-history-clear" hoverClass="opacity-60" onClick={onClear}>
          <Text>{clearText}</Text>
        </View>
      ) : null}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
