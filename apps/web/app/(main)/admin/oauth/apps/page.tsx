// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeOpenFormHandler } from '@/lib/form-dialog'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Plus, KeyRound } from 'lucide-react'
import { Button } from '@ihui/ui-react'

import { OauthAppFilter } from './OauthAppFilter'
import { OauthAppTable } from './OauthAppTable'
import { OauthAppCreateDialog, OauthAppDeleteDialog } from './OauthAppDialog'
import { apiOrThrow } from '@/lib/api'
import { EMPTY_FORM } from './helpers'
import type { OAuthApp, OAuthAppForm, ListData } from './types'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

export default function AdminOAuthAppsPage() {
  const t = useTranslations('admin.oauthApps')
  const qc = useQueryClient()
  const [open, setOpen] = React.useState(false)
  const [form, setForm] = React.useState<OAuthAppForm>(EMPTY_FORM)
  const [err, setErr] = React.useState<string | null>(null)
  const [delTarget, setDelTarget] = React.useState<OAuthApp | null>(null)

  const { data: apps = [], isLoading } = useQuery({
    queryKey: ['admin', 'oauth', 'apps'],
    queryFn: () => apiOrThrow<ListData>('/api/admin/oauth/apps').then((d) => d.list ?? []),
  })

  const createMut = useMutation({
    mutationFn: () =>
      apiOrThrow<OAuthApp>('/api/admin/oauth/apps', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          ownerId: form.ownerId.trim(),
          redirectUris: form.redirectUris
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          scopes: form.scopes
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'oauth', 'apps'] })
      setOpen(false)
      setForm(EMPTY_FORM)
      setErr(null)
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  const toggleMut = useMutation({
    mutationFn: (a: OAuthApp) =>
      apiOrThrow(`/api/admin/oauth/apps/${a.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: a.status === 'active' ? 'disabled' : 'active' }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'oauth', 'apps'] }),
  })

  const delMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`/api/admin/oauth/apps/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'oauth', 'apps'] })
      setDelTarget(null)
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setErr(null)
    if (!form.name.trim()) {
      setErr(t('nameRequired'))
      return
    }
    if (!form.ownerId.trim()) {
      setErr(t('ownerIdRequired'))
      return
    }
    createMut.mutate()
  }

  const openCreate = makeOpenFormHandler({ setForm, form: EMPTY_FORM, setErr, setOpen })
  function closeDelete() {
    setDelTarget(null)
    setErr(null)
  }

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <AdminPageHeading
          icon={KeyRound}
          titleClassName="flex items-center gap-2"
          title={t('title')}
          subtitle={t('subtitle')}
        />
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          {t('create')}
        </Button>
      </div>

      <OauthAppFilter />

      <OauthAppTable
        list={apps}
        isLoading={isLoading}
        togglePending={toggleMut.isPending}
        onToggle={(a) => toggleMut.mutate(a)}
        onDelete={(a) => {
          setErr(null)
          setDelTarget(a)
        }}
      />

      <OauthAppCreateDialog
        open={open}
        form={form}
        setForm={setForm}
        err={err}
        savePending={createMut.isPending}
        onSubmit={submit}
        onClose={() => { setOpen(false); setErr(null) }}
      />

      <OauthAppDeleteDialog
        target={delTarget}
        err={err}
        deletePending={delMut.isPending}
        onConfirm={() => delTarget && delMut.mutate(delTarget.id)}
        onClose={closeDelete}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠