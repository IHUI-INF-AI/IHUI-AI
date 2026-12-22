// © 2026 IHUI AI (智汇AI) · 版权所有者: 李
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { useTheme } from '../context/ThemeContext'
import { appAlert } from '../components/BottomPops'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useI18n } from '../i18n'
import { AccountCancelScreen as SharedAccountCancelScreen } from '@ihui/rn-app'
import { deleteAccountWithCode, sendSmsCode } from '@ihui/api-client'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useCountdown } from '@ihui/shared/hooks'
import { useAuth } from '../context/AuthContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const CONFIRM_SENTENCE = '确认注销'

export default function AccountCancelScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const { user, ready, logout } = useAuth()
  const navigation = useNavigation<NavigationProp>()

  const [inputPhone, setInputPhone] = useState(user?.phone ?? '')
  // 冷启动时 user 可能晚于本屏挂载才恢复；手机号只读，同步补回避免输入框一直为空
  useEffect(() => {
    setInputPhone(user?.phone ?? '')
  }, [user?.phone])
  const [confirmText, setConfirmText] = useState('')
  const [smsCode, setSmsCode] = useState('')
  // 截止戳派生:App 从后台回前台时按墙钟对表(AppState 监听里 sync)
  // 初值取 0:shared useCountdown 的 `seconds` 是「初始剩余秒数」,传 60/5 会让
  // 发送验证码/确认注销在挂载时就被锁住;额度改在真正触发时 reset(60)/reset(5)。
  const smsCountdown = useCountdown(0)
  const confirmCountdown = useCountdown(0)
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  // 二次确认闸门的状态位:第一击开弹窗,弹窗内那一击才真发请求(见 onSubmit)
  const confirmGateRef = useRef(false)

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        smsCountdown.sync()
        confirmCountdown.sync()
      }
    })
    return () => sub.remove()
    // smsCountdown.sync/confirmCountdown.sync 均为 useCountdown 内 useCallback(fn,[]) 的稳定
    // 引用(见 shared/hooks/use-countdown.ts:78),穿透返回值后实为稳定 ⇒ exhaustive-deps 误报。
  }, [smsCountdown.sync, confirmCountdown.sync]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (confirmCountdown.count > 0 || !showConfirmModal) return
    setShowConfirmModal(false)
    // 自动关窗同样要复位二次确认闸门,否则下一次点击会跳过弹窗直接注销。
    confirmGateRef.current = false
  }, [confirmCountdown.count, showConfirmModal])

  const onSendSms = useCallback(async () => {
    if (!ready || !user) {
      appAlert(t('home.pubTip'), t('account.loginRequired'))
      return
    }
    const phone = inputPhone.trim()
    if (!phone) {
      appAlert(t('home.pubTip'), t('account.phoneRequired'))
      return
    }
    if (!/^1\d{10}$/.test(phone)) {
      appAlert(t('home.pubTip'), t('account.phoneInvalid'))
      return
    }
    // 真实发送短信验证码(对齐原项目 account-cancel.vue onGetCode → sendTextMsg)
    const res = await sendSmsCode(phone, 'login')
    if (res.success) {
      appAlert(t('home.pubTip'), t('account.smsSent'))
      smsCountdown.reset(60)
      smsCountdown.start()
    } else {
      appAlert(t('home.pubTip'), res.error ?? t('account.smsFailRetry'))
    }
    // smsCountdown.reset/start 均为 useCountdown 内 useCallback 稳定引用 ⇒ 误报。
  }, [inputPhone, ready, smsCountdown.reset, smsCountdown.start, t, user]) // eslint-disable-line react-hooks/exhaustive-deps

  const validate = useCallback((): string => {
    if (!inputPhone.trim()) return t('account.phoneRequired')
    if (!/^1\d{10}$/.test(inputPhone.trim())) return t('account.phoneInvalid')
    if (!smsCode.trim()) return t('account.smsRequired')
    if (smsCode.trim().length < 4) return t('account.smsMin')
    if (confirmText.trim() !== CONFIRM_SENTENCE)
      return t('account.confirmHint', { s: CONFIRM_SENTENCE })
    return ''
  }, [inputPhone, smsCode, confirmText, t])

  const onSubmit = useCallback(async () => {
    if (!ready || !user) {
      appAlert(t('home.pubTip'), t('account.loginRequired'))
      return
    }
    const err = validate()
    if (err) {
      appAlert(t('home.pubTip'), err)
      return
    }
    // 共享屏的主提交按钮与二次确认弹窗的"确认注销"按钮**回调的是同一个 onSubmit**,
    // 而 setShowConfirmModal(true) 在 RN 侧从未被调用 ⇒ "注销后数据不可恢复"这道
    // 5 秒倒计时闸门在 RN 端根本不出现。用这一位区分两击:第一击只开闸门。
    if (!confirmGateRef.current) {
      confirmGateRef.current = true
      confirmCountdown.reset(5)
      confirmCountdown.start()
      setShowConfirmModal(true)
      return
    }
    confirmGateRef.current = false
    setSubmitting(true)
    try {
      // 后端 deleteAccountSchema 只认 code / password 二选一。原实现走 deleteAccount()
      // 把**短信验证码**当 password 提交 ⇒ 有密码账号收「登录密码错误」、无密码账号收
      // 「该账户未设置密码」,RN 端注销 0% 可用。验证码必须走 code 通道。
      const res = await deleteAccountWithCode(smsCode.trim())
      if (!res.success) {
        appAlert(t('home.pubTip'), res.error ?? t('account.failRetry'))
        return
      }
      appAlert(t('account.okTitle'), t('account.okBody'), [
        {
          text: t('common.gotIt'),
          onPress: () => {
            void logout()
          },
        },
      ])
    } catch (e: unknown) {
      const detail = errorMessageOr(e, typeof e === 'string' ? e : '')
      appAlert(t('home.pubTip'), detail.trim() ? toUserFriendlyMessage(e) : t('account.failRetry'))
    } finally {
      setSubmitting(false)
    }
    // confirmCountdown.reset/start 均为 useCountdown 内 useCallback 稳定引用 ⇒ 误报。
  }, [validate, ready, logout, smsCode, t, user, confirmCountdown.reset, confirmCountdown.start]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <SharedAccountCancelScreen
      t={t}
      phone={inputPhone}
      confirmText={confirmText}
      smsCode={smsCode}
      countdown={smsCountdown.count}
      showConfirmModal={showConfirmModal}
      confirmCountdown={confirmCountdown.count}
      submitting={submitting}
      consequences={[
        t('settings.accountDeletionConsequence1'),
        t('settings.accountDeletionConsequence2'),
        t('settings.accountDeletionConsequence3'),
        t('settings.accountDeletionConsequence4'),
        t('settings.accountDeletionConsequence5'),
        t('settings.accountDeletionConsequence6'),
        t('settings.accountDeletionConsequence7'),
      ]}
      phoneReadOnly={true}
      onPhoneChange={setInputPhone}
      onConfirmTextChange={setConfirmText}
      onSmsCodeChange={setSmsCode}
      onSendSms={onSendSms}
      onSubmit={onSubmit}
      onCloseModal={() => {
        confirmGateRef.current = false
        setShowConfirmModal(false)
      }}
      onBack={() => navigation.goBack()}
      colorScheme={resolvedTheme}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
