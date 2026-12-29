// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useRef, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { register, sendSmsCode, verifyAuthCode } from '@ihui/api-client'
import { useRegisterForm } from '@ihui/shared/hooks'
import { RegisterScreen as SharedRegisterScreen } from '@ihui/rn-app'
import { FloatBox, type FloatBoxType } from '../components/FloatBox'
import { useI18n } from '../i18n'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { VerifyCodeModal } from '../components/VerifyCodeModal'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { useHostPorts } from '../host/use-host-ports'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * mobile-rn 注册页(2026-07-29 重构:接入 @ihui/shared/hooks useRegisterForm)
 *
 * 消除本地 useState + handleRegister 重复逻辑,改用跨端共享 hook。
 * - type: 'account'(账号注册,无验证码)
 * - registerApi:调用 @ihui/api-client register,返回 token/user 给 hook
 * - onRegisterSuccess:注册成功后调 AuthContext.login(account, password) 自动登录;
 *   失败时跳 Login 页让用户手动登录(保留原 wrapper 行为)
 * - accountRef/passwordRef:缓存表单值供 onRegisterSuccess 使用,避免闭包 stale
 *
 * 2026-07-30 增补:接入本地 VerifyCodeModal 作为"手机号二次验证"附加触发器,
 * 账号密码注册成功后引导用户绑定/验证手机号(纯演示流程,不影响主注册提交)。
 *
 * 2026-07-30 进一步接入:本地 FloatBox 浮层提示,覆盖注册成功 / 失败 / 自动登录失败
 * 三种状态(替代 Alert.alert,与共享 LoginScreen 风格对齐)。
 *
 * 2026-07-30 协议勾选:启用 enableAgreement(合规对齐 web 端),复用共享组件 AgreementRow。
 */
export function RegisterScreen() {
  const { t } = useI18n()
  const { login } = useAuth()
  const navigation = useNavigation<NavigationProp>()
  // 色档取端内解析结果(用户偏好优先),不再直问系统 —— 否则用户设「亮色」+ 系统暗色时,
  // 共享注册屏按暗色画、页面正文按亮色画,同一屏两层不同色。
  const { resolvedTheme } = useTheme()
  const accountRef = useRef('')
  const passwordRef = useRef('')
  const [verifyVisible, setVerifyVisible] = useState(false)
  const [verifyPhone, setVerifyPhone] = useState('')
  // FloatBox 浮层提示状态
  const [toastVisible, setToastVisible] = useState(false)
  const [toastType, setToastType] = useState<FloatBoxType>('info')
  const [toastMessage, setToastMessage] = useState('')
  // 发码失败原因固定显示在页面顶部 ErrorToast，避免只落在屏幕下方被键盘遮挡
  const [codeSendError, setCodeSendError] = useState('')

  const showToast = useCallback((type: FloatBoxType, message: string): void => {
    setToastType(type)
    setToastMessage(message)
    setToastVisible(true)
  }, [])

  const hideToast = useCallback((): void => {
    setToastVisible(false)
  }, [])

  const form = useRegisterForm({
    type: 'account',
    enableCode: true,
    enableConfirmPassword: true,
    enableAgreement: true,
    enableAutoLogin: true,
    sendCodeApi: (v) => sendSmsCode(v.account.trim(), 'register'),
    registerApi: async (v) => {
      accountRef.current = v.account.trim()
      passwordRef.current = v.password
      const res = await register(v.account.trim(), v.password, v.code)
      if (res.success) {
        const user = res.data.user
        // 同步缓存手机号供后续弹窗使用
        if (user.phone) setVerifyPhone(user.phone)
        return {
          success: true,
          accessToken: res.data.accessToken,
          refreshToken: res.data.refreshToken,
          user: {
            id: user.id,
            nickname: user.nickname ?? user.username ?? '',
            avatar: user.avatar,
          },
        }
      }
      return { success: false, error: res.error }
    },
    onRegisterSuccess: async (result) => {
      if (!result.success) {
        showToast('error', result.error ?? t('auth.registerFailed'))
        return
      }
      showToast('success', t('auth.registerSuccess'))
      const r = await login(accountRef.current, passwordRef.current)
      if (!r.success) {
        showToast('warning', t('auth.autoLoginFailed'))
        // 浮层淡出后再跳 Login,避免页面提前销毁
        const navTimer = setTimeout(() => {
          clearTimeout(navTimer)
          navigation.navigate('Login')
        }, 1500)
        return
      }
      // 注册 + 自动登录成功,直接弹出二次验证
      if (verifyPhone) {
        setVerifyVisible(true)
      }
    },
  })

  // hook 的 error 为 i18n key(auth.* / register.*)时走 t() 翻译,后端错误消息原样透传
  const translateError = (err: string | null): string => {
    if (!err) return ''
    if (err.startsWith('auth.') || err.startsWith('register.')) return t(err)
    return err
  }

  // 协议未勾选错误(form.error === 'auth.agreeRequired' 时显示协议错误红字)
  const showAgreeErr = form.error === 'auth.agreeRequired'

  // 服务条款 / 隐私政策点击:跳转协议页面(对齐 LoginScreen 处理方式)
  const onOpenTerms = useCallback(() => {
    navigation.navigate('AgreementByType', { type: 'user-agreement' })
  }, [navigation])
  const onOpenPrivacy = useCallback(() => {
    navigation.navigate('Privacy')
  }, [navigation])

  const { onToast } = useHostPorts()

  return (
    <>
      <SharedRegisterScreen
        t={t}
        account={form.values.account}
        password={form.values.password}
        confirmPassword={form.values.confirmPassword}
        code={form.values.code}
        loading={form.submitting}
        error={codeSendError ? '' : translateError(form.error)}
        onAccountChange={(value) => {
          setCodeSendError('')
          form.setAccount(value)
          if (form.error) form.clearError()
        }}
        onPasswordChange={form.setPassword}
        onConfirmPasswordChange={form.setConfirmPassword}
        onCodeChange={form.setCode}
        countdown={form.countdown}
        sendingCode={form.sendingCode}
        codeSendError={codeSendError}
        onSendCode={async () => {
          setCodeSendError('')
          const result = await form.sendCode()
          if (!result.success) {
            setCodeSendError(translateError(result.error ?? 'register.sendCodeFailed'))
            return false
          }
          showToast('success', t('auth.codeSent'))
          return true
        }}
        onRegister={async () => {
          setCodeSendError('')
          await form.register()
        }}
        onBack={() => navigation.goBack()}
        colorScheme={resolvedTheme}
        enableAgreement
        agreed={form.agreed}
        onAgreedChange={form.setAgreed}
        showAgreeErr={showAgreeErr}
        onOpenTerms={onOpenTerms}
        onOpenPrivacy={onOpenPrivacy}
        onToast={onToast}
      />
      <VerifyCodeModal
        visible={verifyVisible}
        phone={verifyPhone || t('verify.noPhoneBound')}
        onClose={() => setVerifyVisible(false)}
        onResend={async () => {
          if (verifyPhone) {
            await sendSmsCode(verifyPhone, 'register')
          }
        }}
        onSubmit={async (code) => {
          if (!verifyPhone) {
            showToast('warning', t('verify.bindFirst'))
            setVerifyVisible(false)
            return
          }
          const res = await verifyAuthCode({ mobile: verifyPhone, code })
          if (res.success && res.data.valid) {
            showToast('success', t('verify.phoneOk'))
            setVerifyVisible(false)
          } else {
            showToast('error', res.error ?? t('verify.codeWrong'))
          }
        }}
      />
      <FloatBox visible={toastVisible} type={toastType} message={toastMessage} onHide={hideToast} />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
