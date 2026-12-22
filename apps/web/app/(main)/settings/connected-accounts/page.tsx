// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Loader2, Link2, Unlink } from 'lucide-react'

import { Card, CardHeader, CardTitle, CardContent, Button } from '@ihui/ui-react'
import { BackButton, AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { toast } from '@/components/common/Toaster'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { ConfirmDialog } from '@/components/feedback'
import { fetchApi } from '@/lib/api'
import { createDateFormatter, formatWithDateFormatterOrRaw } from '@/lib/date-format'

interface Binding {
  id: string
  platform: string
  platformUserId?: string
  // 契约:GET /auth/bindings 返回 userThirdPartyAccounts 原生行,时间字段为 createdAt(非 boundAt)
  createdAt: string
}

const PLATFORMS = [
  { key: 'wechat', label: '微信' },
  { key: 'github', label: 'GitHub' },
  { key: 'google', label: 'Google' },
] as const

export default function ConnectedAccountsPage() {
  const t = useTranslations('settings')
  const tc = useTranslations('common')
  const locale = useLocale()
  const qc = useQueryClient()
  const [confirmId, setConfirmId] = React.useState<string | null>(null)

  const dateFmt = React.useMemo(() => createDateFormatter(locale, 'yearMonthDayTime'), [locale])

  // 登录态门：未就绪显加载，确未登录显引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['settings', 'connected-accounts'],
    enabled: allow,
    queryFn: async () => {
      const res = await fetchApi<{ items?: Binding[] }>('/auth/bindings')
      if (!res.success) throw new Error(res.error)
      // API 契约:GET /auth/bindings 返回 { items: Binding[] }(与 scope-meta 等接口一致)
      return Array.isArray(res.data?.items) ? res.data.items : []
    },
  })

  const unbindMut = useMutation({
    mutationFn: (id: string) =>
      fetchApi(`/auth/bindings/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: (res) => {
      if (res.success) {
        toast.success(t('connectedAccountsUnbindSuccess'))
        qc.invalidateQueries({ queryKey: ['settings', 'connected-accounts'] })
      } else {
        toast.error(res.error || t('connectedAccountsUnbindFail'))
      }
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('connectedAccountsUnbindFail')),
  })

  const bindings = data ?? []
  const pendingBinding = bindings.find((b) => b.id === confirmId)

  const onBind = (platform: string) => {
    window.location.href = `/api/auth/${platform}?redirect=${encodeURIComponent(window.location.pathname)}`
  }

  const onConfirmUnbind = () => {
    if (!confirmId) return
    // 保持确认弹层打开到请求落定，期间展示 loading 并阻止重复提交
    unbindMut.mutate(confirmId, { onSettled: () => setConfirmId(null) })
  }

  const renderRow = (platform: (typeof PLATFORMS)[number]) => {
    const binding = bindings.find((b) => b.platform === platform.key)
    const isBound = !!binding
    return (
      <div
        key={platform.key}
        className="flex items-center justify-between ui-control rounded-md border p-3 transition-colors hover:bg-muted/30"
      >
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-muted p-2">
            <Link2 className="h-4 w-4" />
          </div>
          <div className="space-y-0.5">
            <p className="text-body font-medium">{platform.label}</p>
            {isBound ? (
              <p className="text-label text-muted-foreground">
                {t('connectedAccountsBoundAt')}:{' '}
                {formatWithDateFormatterOrRaw(binding!.createdAt, dateFmt)}
              </p>
            ) : (
              <p className="text-label text-muted-foreground">{t('connectedAccountsUnbound')}</p>
            )}
          </div>
        </div>
        {isBound ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmId(binding!.id)}
            disabled={unbindMut.isPending}
          >
            <Unlink className="h-4 w-4" />
            {t('connectedAccountsUnbind')}
          </Button>
        ) : (
          <Button size="sm" onClick={() => onBind(platform.key)}>
            <Link2 className="h-4 w-4" />
            {t('connectedAccountsBind')}
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="px-4 space-y-4 py-4">
      <BackButton />
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Link2 className="h-4 w-4" />
            {t('connectedAccountsPlatform')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {!ready ? (
            <div className="py-10 text-center text-body text-muted-foreground">
              <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
              {t('connectedAccountsLoading')}
            </div>
          ) : !allow ? (
            <AuthGatePrompt message={t('connectedAccountsLoginRequired')} />
          ) : isLoading ? (
            <div className="py-10 text-center text-body text-muted-foreground">
              <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
              {t('connectedAccountsLoading')}
            </div>
          ) : error ? (
            <ErrorState
              dense
              message={t('connectedAccountsLoadFailed')}
              hint={toUserFriendlyMessage(error) || undefined}
              onRetry={() => {
                void refetch()
              }}
              retryLabel={tc('retry')}
            />
          ) : (
            PLATFORMS.map(renderRow)
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!confirmId}
        title={t('connectedAccountsUnbind')}
        content={
          pendingBinding
            ? t('connectedAccountsUnbindConfirm', {
                platform:
                  PLATFORMS.find((p) => p.key === pendingBinding.platform)?.label ??
                  pendingBinding.platform,
              })
            : t('connectedAccountsUnbindConfirm', { platform: '' })
        }
        confirmText={t('connectedAccountsUnbind')}
        cancelText={t('connectedAccountsCancel')}
        variant="danger"
        loading={unbindMut.isPending}
        onConfirm={onConfirmUnbind}
        onCancel={() => {
          if (!unbindMut.isPending) setConfirmId(null)
        }}
      />
    </div>
  )
}
