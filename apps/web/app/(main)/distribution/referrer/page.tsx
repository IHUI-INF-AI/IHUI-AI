// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'

import { ReferrerScreen } from '@ihui/rn-app/pilot'

import { apiOrThrow } from '@/lib/api'
import { toast } from '@/components/common/Toaster'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'

/**
 * 推荐人(web 承载器):渲染体复用 ReferrerScreen。
 * 本文件只做:取数 / 绑定 mutation、Toast、登录态门、返回路由。
 * 共享屏 2026-12-06 补 ownCode/ownCodeLabel 槽位后,「我的邀请码」一行不再端内自绘。
 */

interface ReferrerInfoRes {
  referrerName: string | null
  referrerCode: string | null
  code: string
}

export default function ReferrerPage() {
  const t = useTranslations('referrer')
  const tRoot = useTranslations()
  const router = useRouter()
  const qc = useQueryClient()
  const { resolvedTheme } = useTheme()
  const [code, setCode] = React.useState('')
  const [success, setSuccess] = React.useState('')

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()

  const q = useQuery({
    queryKey: ['user', 'referrer'],
    queryFn: () => apiOrThrow<ReferrerInfoRes>('/user/referrer'),
    enabled: allow,
  })

  const bindQ = useMutation({
    mutationFn: (inviteCode: string) =>
      apiOrThrow<unknown>('/user/referrer', {
        method: 'POST',
        body: JSON.stringify({ code: inviteCode }),
      }),
    onSuccess: () => {
      toast.success(t('bindSuccess'))
      setSuccess(t('bindSuccess'))
      setCode('')
      void qc.invalidateQueries({ queryKey: ['user', 'referrer'] })
    },
    onError: (e: Error) => {
      setSuccess('')
      toast.error(e.message || t('bindFailed'))
    },
  })

  if (!allow) {
    return (
      <div className="px-4 py-4">
        <AuthGatePrompt message="请先登录后查看推荐人信息" />
      </div>
    )
  }

  const info = q.data
    ? {
        referrerName: q.data.referrerName,
        referrerCode: q.data.referrerCode,
        ownCode: q.data.code,
      }
    : null

  return (
    <div className="mx-auto w-full max-w-md space-y-3 px-4 py-3">
      <ReferrerScreen
        t={tRoot}
        info={info}
        code={code}
        loading={q.isLoading}
        submitting={bindQ.isPending}
        error={q.isError ? t('loadFailed') : ''}
        success={success}
        onCodeChange={(v) => {
          setCode(v)
          if (success) setSuccess('')
        }}
        onSubmit={() => bindQ.mutate(code.trim())}
        onBack={() => router.push('/distribution')}
        ownCodeLabel={t('myInviteCode')}
        onRetry={() => void q.refetch()}
        retryLabel={t('retry')}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
