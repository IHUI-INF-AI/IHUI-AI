// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useI18n } from '@/i18n'
import { logger } from '@/utils/logger'
import { View, Text } from '@tarojs/components'
import { FocusInput as Input } from '@/components/FocusField'
// 描边画在外层容器 `.email-input-box` 上 ⇒ 走 hook 文档的 WRAP 形态②:handlers 留 Input、focusStyle 铺容器。
import { useFieldFocus } from '@/hooks/use-field-focus'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState, useRef, useCallback, useEffect } from 'react'
import { useCountdown } from '@ihui/shared'
import { useUiField } from '@/lib/ui-field-registry'
import { getProfile, bindEmail, post } from '@/api'
import { useAuthReadyGate } from '@/hooks/use-auth-ready-gate'
import ThemeRoot from '@/components/ThemeRoot'
import './email.css'
import { onToast } from '@/host/on-toast'
import { Button } from '@ihui/ui-native'

export default function Email() {
  const { t } = useI18n()
  const gate = useAuthReadyGate()
  const [currentEmail, setCurrentEmail] = useState('')
  const [email, setEmail] = useState('')
  // AI 操控通道(2026-09-21):只登记新邮箱(PII,回传值会被注册表打码);
  // 验证码字段属凭据,不交出写通道。
  useUiField({
    kind: 'input',
    label: t('user.email.emailPlaceholder'),
    placeholder: t('user.email.emailPlaceholder'),
    readValue: () => email,
    setValue: setEmail,
  })
  const [code, setCode] = useState('')
  // 两个输入盒各自的运行时聚焦档(描边在容器上)
  const ffEmail = useFieldFocus()
  const ffCode = useFieldFocus()
  // 截止戳派生:后台被节流后返回前台仍按墙钟对表(useDidShow 里 sync)
  const codeCountdown = useCountdown(60)
  const [submitting, setSubmitting] = useState(false)
  // 发码/绑定是写操作:count 只在 POST 返回后才置 true,连点会重复发码,故用 ref 做同 tick 互斥
  const sendingRef = useRef(false)
  const submittingRef = useRef(false)
  const navigateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // 页面卸载时清掉延迟返回定时器,避免多退一层页面;倒计时 interval 由 useCountdown 自身托管
  useEffect(
    () => () => {
      if (navigateTimerRef.current) clearTimeout(navigateTimerRef.current)
    },
    [],
  )

  const tt = useCallback(
    (k: string, fb: string) => {
      const v = t(k)
      return v === k ? fb : v
    },
    [t],
  )

  const maskedEmail = (() => {
    const e = (currentEmail || '').trim()
    if (!e) return tt('user.email.unbound', '未绑定')
    const atIdx = e.indexOf('@')
    if (atIdx <= 0) return e
    const head = e.slice(0, Math.min(2, atIdx))
    return head + '***' + e.slice(atIdx)
  })()

  useDidShow(() => {
    codeCountdown.sync()
    // G-933 冷启动门控:GET /user/profile(checkAuth)需鉴权,落定前不发
    gate.waitUntilReady(() => {
      void (async () => {
        try {
          const profile = await getProfile()
          const e = profile.email || ''
          setCurrentEmail(e)
          // 已绑定邮箱时清空输入,等用户主动输入新邮箱
          setEmail(e ? '' : e)
        } catch (e) {
          logger.error('user/email', '获取用户信息', e)
          onToast(tt('common.failed', '操作失败'), { kind: 'error' })
        }
      })()
    })
  })

  function startCountdown() {
    codeCountdown.reset(60)
    codeCountdown.start()
  }

  async function sendCode() {
    if (codeCountdown.count > 0 || sendingRef.current) return
    const target = (email || '').trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      onToast(tt('user.email.emailInvalid', '邮箱格式不正确'), { kind: 'error' })
      return
    }
    if (target === currentEmail) {
      onToast(tt('user.email.sameAsCurrent', '新邮箱不能与当前邮箱相同'), { kind: 'error' })
      return
    }
    sendingRef.current = true
    try {
      // 发码与 /user/email/bind 同一份存储(identifier=邮箱),scene=bind 让邮件文案说真话
      // (旧写法打 /auth/email/send —— 全仓零注册,再降级 /auth/sms/send 把邮箱当 phone 传,
      //  而 sms 的 scene 枚举里也没有 'email' ⇒ 两条腿必然都失败)
      await post<{ sent: boolean }>('/auth/email/code', { email: target, scene: 'bind' })
      onToast(tt('user.email.codeSent', '验证码已发送'), { kind: 'success' })
      startCountdown()
    } catch (e) {
      logger.error('user/email', '发送邮箱验证码', e)
      onToast(tt('user.email.codeSendFailed', '验证码发送失败'), { kind: 'error' })
    } finally {
      sendingRef.current = false
    }
  }

  async function onSubmit() {
    if (submitting || submittingRef.current) return
    const target = (email || '').trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      onToast(tt('user.email.emailInvalid', '邮箱格式不正确'), { kind: 'error' })
      return
    }
    if (code.trim().length !== 6) {
      onToast(tt('user.email.codeLength', '请输入 6 位验证码'), { kind: 'info' })
      return
    }
    submittingRef.current = true
    setSubmitting(true)
    try {
      await bindEmail(target, code.trim())
      onToast(tt('user.email.bindSuccess', '邮箱绑定成功'), { kind: 'success' })
      // 存引用以便卸载时取消:否则用户在 1s 内自行返回会多退一层页面
      navigateTimerRef.current = setTimeout(() => Taro.navigateBack(), 1000)
    } catch (e) {
      logger.error('user/email', '绑定邮箱', e)
      onToast(tt('common.failed', '操作失败'), { kind: 'error' })
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <ThemeRoot>
      <View className="email-page">
        {currentEmail ? (
          <View>
            <Text className="email-title">{tt('user.email.changeTitle', '更换邮箱')}</Text>
            <Text className="email-desc">
              {tt('user.email.currentLabel', '当前邮箱')}: {maskedEmail}
            </Text>
          </View>
        ) : (
          <View>
            <Text className="email-title">{tt('user.email.bindTitle', '绑定邮箱')}</Text>
            <Text className="email-desc">
              {tt('user.email.bindDesc', '绑定后可用于找回密码、接收通知')}
            </Text>
          </View>
        )}
        <View className="email-field">
          <View className="email-input-box" style={ffEmail.focusStyle}>
            <Input
              className="email-input"
              {...ffEmail.spread}
              type="text"
              placeholder={tt('user.email.emailPlaceholder', '请输入邮箱')}
              placeholderClass="email-placeholder"
              value={email}
              onInput={(e) => setEmail(e.detail.value)}
            />
          </View>
        </View>
        <View className="email-field">
          <View className="email-input-box" style={ffCode.focusStyle}>
            <Input
              className="email-input"
              {...ffCode.spread}
              type="number"
              maxlength={6}
              placeholder={tt('user.email.codePlaceholder', '请输入验证码')}
              placeholderClass="email-placeholder"
              value={code}
              onInput={(e) => setCode(e.detail.value)}
            />
            <Button
              variant="bare"
              className={`email-code-btn ${codeCountdown.isRunning ? 'disabled' : ''}`}
              hoverClass={codeCountdown.isRunning ? 'none' : 'opacity-60'}
              onClick={sendCode}
            >
              <Text>
                {codeCountdown.isRunning
                  ? `${codeCountdown.count}s`
                  : tt('user.email.getCode', '获取验证码')}
              </Text>
            </Button>
          </View>
        </View>
        <Button
          size="auto"
          variant="bare"
          className={`email-submit ${/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((email || '').trim()) && code.trim().length === 6 && !submitting ? '' : 'disabled'}`}
          hoverClass="opacity-60"
          onClick={onSubmit}
        >
          <Text>
            {submitting ? tt('user.email.binding', '绑定中…') : tt('user.email.bind', '绑定')}
          </Text>
        </Button>
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
