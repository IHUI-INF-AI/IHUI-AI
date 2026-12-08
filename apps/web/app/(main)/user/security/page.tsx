// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { toast } from 'sonner'
import { toUserFriendlyMessage } from '@ihui/shared'

import { fetchApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useDeadlineCountdown } from '@/hooks/use-deadline-countdown'
import { BackButton } from '@/components/common'

import { PasswordSection } from './PasswordSection'
import { PhoneSection } from './PhoneSection'
import { DevicesSection } from './DevicesSection'
import { phoneRegex, createDateFmt, describeUserAgent } from './helpers'
import type { FormMsg } from './types'

export default function SecurityPage() {
  const t = useTranslations('user.security')
  const locale = useLocale()
  const user = useAuthStore((s) => s.user)
  // 2026-10-15 登录态门:/api/users/:id/devices = 当前用户的登录设备,未就绪/未登录不发注定 401 的查询
  const { allow } = useAuthGate()
  const [pwMsg, setPwMsg] = React.useState<FormMsg>(null)
  const [pwLoading, setPwLoading] = React.useState(false)
  // 同型根因 S-01:发码冷却由截止时间戳派生,后台节流不会延长冷却
  const [codeDeadline, setCodeDeadline] = React.useState<number | null>(null)
  const codeCountdown = useDeadlineCountdown(codeDeadline)
  const [newPhone, setNewPhone] = React.useState('')
  const [phoneCode, setPhoneCode] = React.useState('')
  const [phoneMsg, setPhoneMsg] = React.useState<FormMsg>(null)
  const [phoneLoading, setPhoneLoading] = React.useState(false)
  const [sendingCode, setSendingCode] = React.useState(false)

  const { data: devices, isLoading: devicesLoading } = useQuery({
    queryKey: ['user', 'security', 'devices', user?.id],
    queryFn: async () => {
      // 服务端 GET /api/users/:id/devices 返回 { devices: rows },字段是
      // userAgent/ip/lastSeenAt(没有 name/lastActive/current)。原实现把整个
      // 对象当数组用,登录后渲染必崩;这里按真实契约映射成展示模型。
      const r = await fetchApi<{
        devices: Array<{
          id: string
          userAgent: string | null
          ip: string | null
          lastSeenAt: string
        }>
      }>(`/api/users/${user?.id}/devices`)
      if (!r.success) throw new Error(r.error)
      const selfUa = typeof navigator !== 'undefined' ? navigator.userAgent : ''
      return (r.data.devices ?? []).map((d) => ({
        id: d.id,
        name: describeUserAgent(d.userAgent),
        ip: d.ip ?? '—',
        lastActive: d.lastSeenAt,
        current: Boolean(selfUa) && d.userAgent === selfUa,
      }))
    },
    enabled: allow && !!user?.id,
  })
  const devicesList = devices ?? []

  const onPasswordSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    const current = String(fd.get('current') ?? '')
    const next = String(fd.get('new') ?? '')
    const confirm = String(fd.get('confirm') ?? '')
    if (next !== confirm) {
      setPwMsg({ type: 'err', text: t('passwordNotMatch') })
      return
    }
    if (next.length < 6) {
      setPwMsg({ type: 'err', text: t('passwordTooShort') })
      return
    }
    if (next.length > 20) {
      setPwMsg({ type: 'err', text: t('passwordTooLong') })
      return
    }
    if (/[<>"'|\\]/.test(next)) {
      setPwMsg({ type: 'err', text: t('passwordInvalidChar') })
      return
    }
    setPwLoading(true)
    setPwMsg(null)
    const res = await fetchApi(`/api/users/${user?.id}/password`, {
      method: 'POST',
      body: JSON.stringify({ currentPassword: current, newPassword: next }),
    })
    setPwLoading(false)
    setPwMsg(
      res.success
        ? { type: 'ok', text: t('pwUpdated') }
        : { type: 'err', text: toUserFriendlyMessage(res.error) },
    )
    if (res.success) form.reset()
  }

  const startCountdown = () => {
    setCodeDeadline(Date.now() + 60_000)
  }

  const onSendCode = async () => {
    if (codeCountdown > 0 || sendingCode) return
    setPhoneMsg(null)
    if (!phoneRegex.test(newPhone)) {
      setPhoneMsg({ type: 'err', text: t('newPhonePlaceholder') })
      return
    }
    setSendingCode(true)
    try {
      const res = await fetchApi<{ sent: boolean }>('/api/auth/send-code', {
        method: 'POST',
        body: JSON.stringify({ phone: newPhone, scene: 'phone-binding' }),
      })
      if (!res.success) {
        setPhoneMsg({ type: 'err', text: toUserFriendlyMessage(res.error) })
        return
      }
      toast.success(t('sendCode'))
      startCountdown()
    } catch {
      setPhoneMsg({ type: 'err', text: t('newPhonePlaceholder') })
    } finally {
      setSendingCode(false)
    }
  }

  const onChangePhone = async () => {
    setPhoneMsg(null)
    if (!phoneRegex.test(newPhone)) {
      setPhoneMsg({ type: 'err', text: t('newPhonePlaceholder') })
      return
    }
    if (!phoneCode) {
      setPhoneMsg({ type: 'err', text: t('codePlaceholder') })
      return
    }
    setPhoneLoading(true)
    const res = await fetchApi<{ user: { id: string; phone: string } }>('/api/users/change-phone', {
      method: 'POST',
      body: JSON.stringify({ newPhone, code: phoneCode }),
    })
    setPhoneLoading(false)
    if (!res.success) {
      setPhoneMsg({ type: 'err', text: toUserFriendlyMessage(res.error) })
      return
    }
    toast.success(t('phoneChanged'))
    if (user) {
      useAuthStore.getState().setUser({ ...user, phone: res.data.user.phone })
    }
    setNewPhone('')
    setPhoneCode('')
    setPhoneMsg({ type: 'ok', text: t('phoneChanged') })
  }

  const dateFmt = createDateFmt(locale)

  return (
    <div className="px-4 space-y-4 py-4">
      <BackButton />
      <PasswordSection pwMsg={pwMsg} pwLoading={pwLoading} onSubmit={onPasswordSubmit} />
      <PhoneSection
        phone={user?.phone}
        newPhone={newPhone}
        setNewPhone={setNewPhone}
        phoneCode={phoneCode}
        setPhoneCode={setPhoneCode}
        phoneMsg={phoneMsg}
        codeCountdown={codeCountdown}
        sendingCode={sendingCode}
        phoneLoading={phoneLoading}
        onSendCode={onSendCode}
        onChangePhone={onChangePhone}
      />
      <DevicesSection devicesList={devicesList} devicesLoading={devicesLoading} dateFmt={dateFmt} />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
