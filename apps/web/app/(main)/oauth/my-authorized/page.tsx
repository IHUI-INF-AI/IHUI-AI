// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { formatLocalDateTime } from '@/lib/date-utils'
import { useTranslations, useLocale } from 'next-intl'
import { KeyRound } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { Loading, Card, CardContent, CardHeader, CardTitle, CardDescription } from '@ihui/ui-react'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useConfirm } from '@/hooks/use-confirm'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface AuthorizedItem {
  id: string
  clientId: string
  appName: string
  scope: string | null
  createdAt: string
  lastUsedAt: string | null
}

export default function MyAuthorizedPage() {
  const t = useTranslations('oauth')
  const tc = useTranslations('common')
  const locale = useLocale()
  // 登录态门:未就绪/未登录不发注定 401 的请求,改显登录引导
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()
  const { confirm, ConfirmDialogRenderer } = useConfirm()

  const [items, setItems] = React.useState<AuthorizedItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [revokingId, setRevokingId] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await fetchApi<{ items: AuthorizedItem[] }>('/api/auth/oauth/my-authorized')
    if (!res.success) setError(res.error)
    else setItems(res.data.items ?? [])
    setLoading(false)
  }, [])

  React.useEffect(() => {
    if (!allow) return
    void load()
  }, [load, allow])

  const onRevoke = async (id: string) => {
    const ok = await confirm({
      title: t('revoke'),
      description: tc('confirmIrreversibleDesc'),
      confirmText: t('revoke'),
      variant: 'destructive',
    })
    if (!ok) return
    setRevokingId(id)
    const res = await fetchApi(`/api/auth/oauth/my-authorized/${id}`, { method: 'DELETE' })
    setRevokingId(null)
    if (!res.success) {
      setError(res.error)
      return
    }
    setItems((prev) => prev.filter((it) => it.id !== id))
  }

  return (
    <PageShell className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 page-title">
          <KeyRound className="h-6 w-6 text-primary" />
          {t('myAuthorized')}
        </h1>
        <p className="page-subtitle">{t('myAuthorizedDesc')}</p>
      </div>

      {error && <div className="form-error">{error}</div>}

      {!allow ? (
        <AuthGatePrompt message={tGate('loginRequired')} />
      ) : loading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {tc('search')}...
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-body text-muted-foreground">
            {t('noAuthorizations')}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((it) => (
            <Card key={it.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="break-words text-base">{it.appName}</CardTitle>
                    <CardDescription className="text-label">{it.clientId}</CardDescription>
                  </div>
                  <RowDeleteButton
                    size="sm"
                    variant="destructive"
                    tone="default"
                    disabled={revokingId === it.id}
                    onClick={() => void onRevoke(it.id)}
                    loading={revokingId === it.id}
                    iconClassName="h-3.5 w-3.5"
                  >
                    {t('revoke')}
                  </RowDeleteButton>
                </div>
              </CardHeader>
              <CardContent className="space-y-1 text-label text-muted-foreground">
                {it.scope && (
                  <div>
                    <span className="font-medium text-foreground">{t('scopes')}:</span> {it.scope}
                  </div>
                )}
                <div>
                  <span className="font-medium text-foreground">{t('authorizedAt')}:</span>{' '}
                  {formatLocalDateTime(it.createdAt, locale)}
                </div>
                {it.lastUsedAt && (
                  <div>
                    <span className="font-medium text-foreground">{t('lastUsedAt')}:</span>{' '}
                    {formatLocalDateTime(it.lastUsedAt, locale)}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <ConfirmDialogRenderer />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
