// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Bell, Loader2, ReceiptText, Settings, Wallet } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { TokenUsagePanel } from '@/components/ai/token-usage-panel'
import { VoiceRecord } from '@/components/chat/voice-record'

import { ProfileAvatar } from './ProfileAvatar'
import { ProfileStatsCards } from './ProfileStatsCards'
import { ProfileAccountInfo } from './ProfileAccountInfo'
import { ProfileEditForm } from './ProfileEditForm'
import {
  profileSchema,
  type ProfileForm,
  type ProfileResponse,
  type ChatHistoryData,
} from './types'

export default function ProfilePage() {
  const t = useTranslations('user.profile')
  const tc = useTranslations('common')
  const tNav = useTranslations('nav')
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  // 2026-10-15 登录态门:/api/users/:id(本人) 与 /api/ai/history = 当前用户私有态,
  // 未就绪/未登录不发注定 401 的查询
  const { allow, ready } = useAuthGate()
  const [saved, setSaved] = React.useState(false)
  const [errorMsg, setErrorMsg] = React.useState('')
  const [avatarUploading, setAvatarUploading] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const form = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema as never),
    defaultValues: {
      nickname: user?.nickname ?? '',
      email: '',
      phone: '',
      bio: '',
      gender: 0,
    },
  })
  const { reset } = form

  const { data, isError, refetch } = useQuery({
    queryKey: ['user', 'profile', user?.id],
    queryFn: async () => {
      const res = await fetchApi<ProfileResponse>(`/api/users/${user!.id}`)
      return unwrapApiResult(res)
    },
    enabled: allow && !!user?.id,
  })

  const {
    data: usageData,
    isError: usageError,
    refetch: refetchUsage,
  } = useQuery({
    queryKey: ['user', 'ai-usage', user?.id],
    queryFn: async () => {
      const res = await fetchApi<ChatHistoryData>('/api/ai/history?pageSize=100')
      return unwrapApiResult(res)
    },
    enabled: allow && !!user?.id,
  })

  const aiStats = React.useMemo(() => {
    const list = usageData?.list ?? []
    return {
      promptTokens: list.reduce((s, i) => s + i.promptTokens, 0),
      completionTokens: list.reduce((s, i) => s + i.completionTokens, 0),
      totalTokens: list.reduce((s, i) => s + i.totalTokens, 0),
      latestModel: list[list.length - 1]?.model ?? '—',
    }
  }, [usageData])

  React.useEffect(() => {
    if (!data?.user) return
    reset({
      nickname: data.user.nickname ?? '',
      email: data.user.email ?? '',
      phone: data.user.phone ?? '',
      bio: data.user.bio ?? '',
      gender: data.user.gender ?? 0,
    })
  }, [data, reset])

  const onSubmit = async (values: ProfileForm) => {
    setSaved(false)
    setErrorMsg('')
    const res = await fetchApi(`/api/users/${user?.id}`, {
      method: 'PATCH',
      body: JSON.stringify(values),
    })
    if (res.success) {
      setUser({ ...user!, ...values })
      setSaved(true)
    } else {
      setErrorMsg(res.error)
    }
  }

  const handleCroppedAvatar = async (file: File) => {
    if (!user?.id) return
    setAvatarUploading(true)
    setErrorMsg('')
    const formData = new FormData()
    formData.append('file', file)
    const res = await fetchApi<{ user: { avatar: string } }>(`/api/users/${user.id}/avatar`, {
      method: 'POST',
      body: formData,
    })
    setAvatarUploading(false)
    if (res.success) {
      setUser({ ...user!, avatar: res.data.user.avatar })
    } else {
      setErrorMsg(res.error)
    }
  }

  // 2026-12-04 修(报告 P0-3):未登录不再渲染「头像 U + 全 0 + 用户 ID —」的假资料页,
  // 也不让编辑表单在匿名态可提交。就绪前给一个小转圈,避免已登录用户首帧闪一下登录门。
  if (!ready) {
    return (
      <PageShell className="space-y-4">
        <div className="flex justify-center py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      </PageShell>
    )
  }

  if (!allow) {
    return (
      <PageShell className="space-y-4">
        <AuthGatePrompt message={t('loginRequired')} className="py-16" />
      </PageShell>
    )
  }

  const quickLinks = [
    { href: '/assets?tab=wallet', label: tNav('wallet'), icon: Wallet },
    { href: '/orders', label: tNav('orders'), icon: ReceiptText },
    { href: '/notifications', label: tNav('notifications'), icon: Bell },
    { href: '/settings', label: tNav('settings'), icon: Settings },
  ]

  return (
    <PageShell className="space-y-4">
      <ProfileAvatar
        avatar={user?.avatar ?? undefined}
        nickname={user?.nickname ?? 'U'}
        uploading={avatarUploading}
        fileInputRef={fileInputRef}
        onCropped={handleCroppedAvatar}
      />

      <ProfileStatsCards stats={data?.stats} isError={isError} />
      {isError && (
        <ErrorState
          dense
          message={t('profileLoadFailed')}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      )}

      {/* 2026-12-04 修(报告 P1-29):钱包/订单/通知/设置此前要绕「交易域/个人中心」,
          这里在「我的」首屏给四个直达块。 */}
      <section
        aria-label={tNav('mainNav')}
        className="grid grid-cols-2 gap-2 min-[640px]:grid-cols-4"
      >
        {quickLinks.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              className="border-line-container hover:bg-muted/40 text-body flex min-h-14 items-center gap-2 rounded-lg border px-3 py-2.5 transition-colors"
            >
              <Icon className="text-muted-foreground h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          )
        })}
      </section>

      <ProfileAccountInfo user={user} data={data} />

      <div className="space-y-2">
        <h2 className="section-title-sm">{t('aiUsage')}</h2>
        {usageError ? (
          <ErrorState
            dense
            message={t('usageLoadFailed')}
            onRetry={() => void refetchUsage()}
            retryLabel={tc('retry')}
          />
        ) : (
          <TokenUsagePanel
            promptTokens={aiStats.promptTokens}
            completionTokens={aiStats.completionTokens}
            totalTokens={aiStats.totalTokens}
            model={aiStats.latestModel}
          />
        )}
      </div>

      <div className="space-y-2">
        <h2 className="section-title-sm">{t('voiceRecord')}</h2>
        <VoiceRecord />
      </div>

      <ProfileEditForm
        form={form}
        onSubmit={onSubmit}
        isSubmitting={form.formState.isSubmitting}
        saved={saved}
        errorMsg={errorMsg}
      />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
