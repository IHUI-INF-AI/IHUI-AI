// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { KeyRound } from 'lucide-react'
import { Loading } from '@ihui/ui-react'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { toast } from '@/components/common/Toaster'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { ApiKeyListCard } from './ApiKeyListCard'
import { CreateKeyDialog } from './CreateKeyDialog'
import { SecretDisplayDialog } from './SecretDisplayDialog'
import { createApiKey, deleteApiKey, fetchApiKeys, rotateApiKeySecret } from './helpers'
import { EMPTY_FORM, type CreateFormState, type DialogState } from './types'

export default function ApiKeysSettingsPage() {
  const t = useTranslations('apiKeysPage')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const [dialog, setDialog] = React.useState<DialogState>('idle')
  const [form, setForm] = React.useState<CreateFormState>(EMPTY_FORM)
  const [secret, setSecret] = React.useState('')
  const [secretKind, setSecretKind] = React.useState<'create' | 'rotate'>('create')

  // 登录态门：未就绪显加载，确未登录显引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  React.useEffect(() => {
    if (!ready || allow) return
    setDialog('idle')
    setSecret('')
  }, [ready, allow])

  const keysQuery = useQuery({ queryKey: ['user-api-keys'], queryFn: fetchApiKeys, enabled: allow })
  const list = keysQuery.data ?? []

  const createMut = useMutation({
    mutationFn: (f: CreateFormState) =>
      createApiKey({ name: f.name.trim(), permissions: f.permissions, rateLimit: f.rateLimit }),
    onSuccess: (res) => {
      toast.success(t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['user-api-keys'] })
      setSecretKind('create')
      setSecret(res.secret)
      setDialog('secret-display')
      setForm(EMPTY_FORM)
    },
    onError: (e: Error) => toast.error(t('createFailed'), { description: toUserFriendlyMessage(e) }),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteApiKey(id),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['user-api-keys'] })
    },
    onError: (e: Error) => toast.error(t('deleteFailed'), { description: toUserFriendlyMessage(e) }),
  })

  const rotateMut = useMutation({
    mutationFn: (id: string) => rotateApiKeySecret(id),
    onSuccess: (res) => {
      toast.success(t('rotateSuccess'))
      qc.invalidateQueries({ queryKey: ['user-api-keys'] })
      setSecretKind('rotate')
      setSecret(res.secret)
      setDialog('secret-display')
    },
    onError: (e: Error) => toast.error(t('rotateFailed'), { description: toUserFriendlyMessage(e) }),
  })

  const openCreate = () => {
    setForm(EMPTY_FORM)
    setDialog('create')
  }

  return (
    <PageShell className="max-w-full mx-auto w-full px-4 py-4 flex h-full flex-col">
      <header className="shrink-0 space-y-1">
        <h1 className="flex items-center gap-2 page-title">
          <KeyRound className="h-6 w-6 text-primary" />
          {t('pageTitle')}
        </h1>
        <p className="text-label text-muted-foreground">{t('pageSubtitle')}</p>
      </header>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
        {!ready ? (
          <div className="empty-state-center py-10">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            <span>{tc('loading')}</span>
          </div>
        ) : !allow ? (
          <AuthGatePrompt message={t('loginRequired')} />
        ) : (
          <ApiKeyListCard
            list={list}
            isLoading={keysQuery.isLoading}
            error={keysQuery.error as Error | null}
            onRetry={() => keysQuery.refetch()}
            onCreate={openCreate}
            onDelete={async (id) => {
              await deleteMut.mutateAsync(id)
            }}
            onRotate={async (id) => {
              await rotateMut.mutateAsync(id)
            }}
            pendingDelete={deleteMut.isPending}
            pendingRotate={rotateMut.isPending}
          />
        )}

        <CreateKeyDialog
          open={allow && dialog === 'create'}
          form={form}
          isPending={createMut.isPending}
          onFormChange={setForm}
          onClose={() => !createMut.isPending && setDialog('idle')}
          onSubmit={() => createMut.mutate(form)}
        />

        <SecretDisplayDialog
          open={allow && dialog === 'secret-display'}
          secret={secret}
          title={t(secretKind === 'create' ? 'secretTitleCreated' : 'secretTitleRotated')}
          onClose={() => setDialog('idle')}
        />
      </div>
    </PageShell>
  )
}
