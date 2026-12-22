// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { CheckCircle2, Loader2, RotateCw, UserPlus } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Button, Card, CardContent, Input, Label } from '@ihui/ui-react'
import { toast } from '@/components/common/Toaster'
import { AuthGatePrompt, BackButton } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'

interface ReferrerInfo {
  referrerName: string | null
  referrerCode: string | null
  code: string
}

export default function ReferrerPage() {
  const t = useTranslations('referrer')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const [code, setCode] = React.useState('')

  // 2026-09-30 登录态门
  const { ready, allow } = useAuthGate()
  const q = useQuery({
    queryKey: ['user', 'referrer'],
    queryFn: () => apiOrThrow<ReferrerInfo>('/user/referrer'),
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
      setCode('')
      void qc.invalidateQueries({ queryKey: ['user', 'referrer'] })
    },
    onError: (e: Error) => {
      toast.error(toUserFriendlyMessage(e) || t('bindFailed'))
    },
  })

  const info = q.data

  return (
    <div className="mx-auto w-full max-w-md px-4 py-4">
      <div className="mb-4 flex items-center justify-between">
        <BackButton fallbackHref="/distribution" />
        <h1 className="text-lg font-medium">{t('title')}</h1>
        <div className="w-10" />
      </div>

      {/* 2026-09-30 登录态门 */}
      {!ready ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 shrink-0 animate-spin" />
          <span>{tc('loading')}</span>
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} actionLabel={tc('login')} />
      ) : q.isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 shrink-0 animate-spin" />
          <span>{t('loading')}</span>
        </div>
      ) : q.isError ? (
        <div className="rounded-lg border border-border bg-card p-3 text-center">
          <p className="mb-3 text-body text-muted-foreground">{t('loadFailed')}</p>
          <Button variant="outline" size="sm" onClick={() => void q.refetch()}>
            <RotateCw className="mr-2 h-4 w-4" />
            {t('retry')}
          </Button>
        </div>
      ) : info ? (
        <div className="space-y-4">
          <Card>
            <CardContent className="min-[640px]:p-3 p-3">
              <h3 className="mb-2 text-body font-medium">{t('myReferrer')}</h3>
              {info.referrerName ? (
                <div className="flex items-center gap-2 text-body">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <span>
                    {info.referrerName}
                    {info.referrerCode ? ` (${info.referrerCode})` : ''}
                  </span>
                </div>
              ) : (
                <p className="text-body text-muted-foreground">{t('noReferrer')}</p>
              )}
              <p className="mt-3 text-label text-muted-foreground">
                {t('myInviteCode')}: {info.code}
              </p>
            </CardContent>
          </Card>

          {!info.referrerName && (
            <Card>
              <CardContent className="min-[640px]:p-3 space-y-3 p-3">
                <h3 className="text-body font-medium">{t('bindTitle')}</h3>
                <div className="space-y-1.5">
                  <Label htmlFor="invite-code">{t('codeLabel')}</Label>
                  <Input
                    id="invite-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder={t('codePlaceholder')}
                    maxLength={32}
                  />
                </div>
                <Button
                  className="w-full"
                  disabled={bindQ.isPending || !code.trim()}
                  onClick={() => bindQ.mutate(code.trim())}
                >
                  {bindQ.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <UserPlus className="mr-2 h-4 w-4" />
                  )}
                  {t('bindBtn')}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
