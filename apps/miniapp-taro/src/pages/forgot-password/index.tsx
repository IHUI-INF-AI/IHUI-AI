// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt, useI18n } from '@/i18n'
import { goToLogin } from '@/utils/auth'
import { View, Text } from '@tarojs/components'
import { FocusInput } from '@/components/FocusField'
import Taro, { useDidShow } from '@tarojs/taro'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useCountdown } from '@ihui/shared'
import { sendSmsCode, post } from '@/api'
import PhoneAreaCodePicker from '@/components/PhoneAreaCodePicker'
import LineIcon from '@/components/LineIcon'
import ThemeRoot from '@/components/ThemeRoot'
import BackChevron from '@/components/BackChevron'
import './index.css'
import { onToast } from '@/host/on-toast'
import { Button } from '@ihui/ui-native'

/** 密码可见性切换：仅本页使用，按钮本体走唯一 @ihui/ui-native Button，图标走统一 LineIcon。 */
function PasswordVisibilityToggle({
  visible,
  onToggle,
  label,
}: {
  visible: boolean
  onToggle: () => void
  label?: string
}) {
  const tt = useTt()
  return (
    <Button
      size={label ? 'xs' : 'icon'}
      variant="ghost"
      ariaRole="button"
      ariaLabel={
        visible ? tt('a11y.hidePassword', '隐藏密码') : tt('a11y.showPassword', '显示密码')
      }
      className="shrink-0"
      onClick={onToggle}
      hoverClass="opacity-60"
    >
      {label ? <Text className="password-toggle-label">{label}</Text> : null}
      <LineIcon
        className="eye-icon"
        name={visible ? 'eye' : 'eye-off'}
        size={40}
        color="var(--color-muted-foreground)"
      />
    </Button>
  )
}

/**
 * 找回密码页 — 视觉对齐 RN SharedChangePwdScreen(2026-09-08 样式迁移)
 * 业务流程保持端内 2 步:① 手机号 + 验证码 → ② 新密码 + 确认密码
 * (RN 共享屏为单步改密,端内多出的一步为业务差异,样式按同族字段规则对齐)
 */
export default function ForgotPassword() {
  const { t } = useI18n()
  const tt = useTt()
  const [step, setStep] = useState<1 | 2>(1)
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // 视觉状态:区号 / 密码可见性(RN 输入框无聚焦样式)
  const [phoneHead, setPhoneHead] = useState('+86')
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  // 截止戳派生:后台被节流后返回前台仍按墙钟对表(useDidShow 里 sync)
  const codeCountdown = useCountdown(60)
  const [submitting, setSubmitting] = useState(false)

  // 重置成功后的延迟回登录:页面若在 800ms 内被返回/替换,定时器不能把用户从新页面拽走
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current)
    }
  }, [])

  useDidShow(() => {
    codeCountdown.sync()
  })

  const codeBtnText = useMemo(
    () => (codeCountdown.count > 0 ? `${codeCountdown.count}秒后重新获取` : t('forgot.getCode')),
    [codeCountdown.count, t],
  )
  const codeBtnDisabled = codeCountdown.count > 0 || phone.length !== 11

  async function sendCode() {
    if (codeBtnDisabled) return
    if (phone.length !== 11) {
      onToast(t('forgot.phoneInvalid'), { kind: 'error' })
      return
    }
    try {
      await sendSmsCode(phone)
      onToast(t('forgot.codeSent'), { kind: 'success' })
      // 重发时先复位再启动,确保走完整 60s 截止戳
      codeCountdown.reset(60)
      codeCountdown.start()
    } catch {
      // 错误已由 request 统一提示
    }
  }

  function goStep2() {
    if (phone.length !== 11) {
      onToast(t('forgot.phoneInvalid'), { kind: 'error' })
      return
    }
    if (!code.trim()) {
      onToast(t('forgot.codeInvalid'), { kind: 'error' })
      return
    }
    setStep(2)
  }

  async function submitReset() {
    if (submitting) return
    if (newPassword.length < 6) {
      onToast(t('forgot.passwordTooShort'), { kind: 'error' })
      return
    }
    if (newPassword !== confirmPassword) {
      onToast(t('forgot.passwordMismatch'), { kind: 'info' })
      return
    }
    setSubmitting(true)
    try {
      // 失败必须落地,不得吞掉后报成功。`post` 走 unwrapApi:失败时它已经 toast 过真实原因
      // (400 验证码错误/已过期、403 内置管理员不可重置、429 限流…)并 throw,所以这里只需
      // 停止流程,不再重复提示。旧实现在此处 catch 后无条件提示「重置成功」并跳回登录页 ——
      // 用户拿旧密码仍能登录,却以为已经改过密码(2026-11-13 修)。
      await post('/auth/reset-password', { phone, code, newPassword })
      onToast(t('forgot.resetSuccess'), { kind: 'success' })
      if (navTimerRef.current) clearTimeout(navTimerRef.current)
      navTimerRef.current = setTimeout(goToLogin, 800)
    } catch {
      // 错误已由 api-bridge 统一提示;停在原页,让用户改验证码/密码后重试。
    } finally {
      setSubmitting(false)
    }
  }

  function backToLogin() {
    Taro.navigateBack({
      fail: () => goToLogin(),
    })
  }

  return (
    <ThemeRoot className="container-ali">
      <View className="container1">
        {/* 顶部:返回 + 标题(对齐 RN SharedChangePwdScreen header) */}
        <View className="fp-header">
          <BackChevron onTap={backToLogin} />
          <Text className="fp-title">{tt('forgot.title', '找回密码')}</Text>
        </View>

        {/* 表单体(对齐 RN body:padding 14 + gap 12) */}
        <View className="fp-body">
          {/* 步骤指示器(端内 2 步业务流程,RN 无此元素) */}
          <Text className="fp-step">{step === 1 ? t('forgot.step1') : t('forgot.step2')}</Text>

          {step === 1 ? (
            <>
              {/* 手机号输入框 + 区号 */}
              <View className="fp-field">
                <Text className="fp-label">{t('forgot.phone')}</Text>
                <View className="fp-input-box">
                  <PhoneAreaCodePicker value={phoneHead} onChange={setPhoneHead} />
                  <FocusInput
                    className="fp-input"
                    type="number"
                    maxlength={11}
                    placeholder={t('forgot.phonePlaceholder')}
                    placeholderStyle="color: var(--color-text-tertiary);"
                    value={phone}
                    onInput={(e) => setPhone(e.detail.value)}
                  />
                </View>
              </View>

              {/* 验证码输入框 + 发送按钮(对齐 RN codeRow/codeBtn 同族样式) */}
              <View className="fp-field">
                <Text className="fp-label">{t('forgot.code')}</Text>
                <View className="fp-coderow">
                  <View className="fp-input-box fp-input-box-flex">
                    <FocusInput
                      className="fp-input"
                      type="number"
                      maxlength={6}
                      placeholder={t('forgot.codePlaceholder')}
                      placeholderStyle="color: var(--color-text-tertiary);"
                      value={code}
                      onInput={(e) => setCode(e.detail.value)}
                    />
                  </View>
                  <Button
                    size="lg"
                    variant="brand-outline"
                    className="shrink-0"
                    hoverClass="opacity-60"
                    onClick={sendCode}
                    disabled={codeBtnDisabled}
                  >
                    {codeBtnText}
                  </Button>
                </View>
              </View>
            </>
          ) : (
            <>
              {/* 新密码输入框 + 可见性切换 */}
              <View className="fp-field">
                <Text className="fp-label">{t('forgot.newPassword')}</Text>
                <View className="fp-input-box">
                  <FocusInput
                    className="fp-input"
                    password={!showNew}
                    maxlength={20}
                    placeholder={t('forgot.newPasswordPlaceholder')}
                    placeholderStyle="color: var(--color-text-tertiary);"
                    value={newPassword}
                    onInput={(e) => setNewPassword(e.detail.value)}
                  />
                  <PasswordVisibilityToggle
                    visible={showNew}
                    onToggle={() => setShowNew((v) => !v)}
                  />
                </View>
              </View>

              {/* 确认密码输入框 + 可见性切换 */}
              <View className="fp-field">
                <Text className="fp-label">{t('forgot.confirmPassword')}</Text>
                <View className="fp-input-box">
                  <FocusInput
                    className="fp-input"
                    password={!showConfirm}
                    maxlength={20}
                    placeholder={t('forgot.confirmPasswordPlaceholder')}
                    placeholderStyle="color: var(--color-text-tertiary);"
                    value={confirmPassword}
                    onInput={(e) => setConfirmPassword(e.detail.value)}
                  />
                  <PasswordVisibilityToggle
                    visible={showConfirm}
                    onToggle={() => setShowConfirm((v) => !v)}
                  />
                </View>
              </View>
            </>
          )}

          {/* 主按钮(对齐 RN submitBtn:brand 底):直接使用唯一按钮基座 @ihui/ui-native Button */}
          <View className="login-btn">
            <Button
              size="lg"
              variant="default"
              className="w-full"
              disabled={submitting}
              onClick={step === 1 ? goStep2 : submitReset}
              hoverClass="opacity-60"
            >
              {step === 1 ? t('forgot.next') : submitting ? t('forgot.resetting') : t('forgot.submit')}
            </Button>
          </View>

          {/* 返回链接(端内 2 步流程步骤回退 / 回登录) */}
          <View className="back-row">
            {step === 2 ? (
              /* back-label-exempt: 步骤回退文字链接,非页头返回键 until 2026-12-31 */
              <Button
                size="xs"
                variant="ghost"
                hoverClass="opacity-60"
                onClick={() => setStep(1)}
              >
                <Text className="back-link">{t('forgot.back')}</Text>
              </Button>
            ) : (
              <Button
                size="xs"
                variant="ghost"
                hoverClass="opacity-60"
                onClick={backToLogin}
              >
                <Text className="back-link">{t('forgot.backLogin')}</Text>
              </Button>
            )}
          </View>
        </View>
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‌​‍‌​‍​‌​​‌‌​‍‌ ⁠
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
