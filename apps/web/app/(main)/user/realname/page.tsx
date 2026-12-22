// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useQuery } from '@tanstack/react-query'
import { Loader2, ShieldCheck, Clock, XCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { apiOrThrow } from '@/lib/api'
import { formatDate } from '@/lib/date-utils'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Card, CardContent } from '@ihui/ui-react'

/** 未认证/驳回时才加载实名提交表单,已认证与审核中只保留轻量状态卡。 */
const RealnameForm = dynamic(() => import('./RealnameForm').then((m) => m.RealnameForm), {
  loading: () => null,
})

interface RealnameInfo {
  authStatus?: 'unverified' | 'pending' | 'approved' | 'rejected' | null
  realName?: string
  idCard?: string
  authSource?: string
  rejectReason?: string
  authAt?: string
  createdAt?: string
}

export default function RealnamePage() {
  const t = useTranslations('user')

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()

  const { data: info, isLoading } = useQuery({
    queryKey: ['auth', 'realname', 'my'],
    queryFn: () => apiOrThrow<RealnameInfo>('/api/auth/realname/my'),
    enabled: allow,
  })

  const status = info?.authStatus ?? null

  return (
    <PageShell className="space-y-4">
      {!allow ? (
        <AuthGatePrompt message="请先登录后查看实名信息" />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('realname.loading')}
        </div>
      ) : status === 'approved' ? (
        <Card className="bg-emerald-50/40 dark:bg-emerald-950/20">
          <CardContent className="min-[640px]:p-3 flex items-center gap-4 p-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10">
              <ShieldCheck className="h-6 w-6 text-emerald-600 dark:text-emerald-500" />
            </div>
            <div className="space-y-1">
              <p className="text-body text-muted-foreground">{t('realname.approvedTitle')}</p>
              <p className="section-title">{info?.realName ?? '-'}</p>
              <p className="text-label text-muted-foreground">
                {t('realname.auditTime')}：{info?.authAt ? formatDate(info.authAt) : '-'}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : status === 'pending' ? (
        <Card className="bg-amber-50/40 dark:bg-amber-950/20">
          <CardContent className="min-[640px]:p-3 flex items-center gap-4 p-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500/10">
              <Clock className="h-6 w-6 text-amber-600 dark:text-amber-500" />
            </div>
            <div className="space-y-1">
              <p className="section-title">{t('realname.pendingTitle')}</p>
              <p className="text-body text-muted-foreground">{t('realname.pendingHint')}</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {status === 'rejected' && (
            <Card className="bg-red-50/40 dark:bg-red-950/20">
              <CardContent className="min-[640px]:p-3 flex items-center gap-4 p-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-500/10">
                  <XCircle className="h-6 w-6 text-red-600 dark:text-red-500" />
                </div>
                <div className="space-y-1">
                  <p className="section-title">{t('realname.rejectedTitle')}</p>
                  <p className="text-body text-red-600 dark:text-red-500">
                    {t('realname.rejectedReason')}：{info?.rejectReason ?? t('realname.noReason')}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          <RealnameForm isResubmit={status === 'rejected'} />
        </>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
