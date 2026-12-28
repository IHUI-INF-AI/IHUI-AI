// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Plus } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Button } from '@ihui/ui-react'

import { AuthGatePrompt, PageShell, toast } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { TeamList } from './TeamList'
import { TeamDialog } from './TeamDialog'
import type { TeamMember } from './types'
import { ErrorState } from '@/components/common/ErrorState'
import { createDateFormatter } from '@/lib/date-format'

export default function TeamPage() {
  const locale = useLocale()
  const t = useTranslations('developerTeamPage')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const [open, setOpen] = React.useState(false)
  const [editId, setEditId] = React.useState<string | null>(null)
  const [email, setEmail] = React.useState('')
  const [role, setRole] = React.useState<TeamMember['role']>('developer')

  const dateFmt = createDateFormatter(locale, 'yearMonthDay')

  // 登录态门：确认中先显加载，确未登录显本页专属引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const {
    data: list = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['developer', 'team'],
    queryFn: () => apiOrThrow<TeamMember[]>('/api/developer/team'),
    enabled: allow,
  })

  const inviteMut = useMutation({
    mutationFn: () =>
      apiOrThrow('/api/developer/team/invite', {
        method: 'POST',
        body: JSON.stringify({ email, role }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'team'] })
      closeDialog()
      toast.success(t('inviteSent'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const updateRoleMut = useMutation({
    mutationFn: (m: TeamMember) =>
      apiOrThrow(`/api/developer/team/${m.id}`, {
        method: 'PUT',
        body: JSON.stringify({ role }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'team'] })
      closeDialog()
      toast.success(t('roleUpdated'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const removeMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`/api/developer/team/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'team'] })
      toast.success(t('memberRemoved'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function closeDialog() {
    setOpen(false)
    setEditId(null)
    setEmail('')
    setRole('developer')
  }

  function openEdit(m: TeamMember) {
    setEditId(m.id)
    setEmail(m.email)
    setRole(m.role === 'owner' ? 'admin' : m.role)
    setOpen(true)
  }

  function handleSave() {
    if (editId) {
      const m = list.find((x) => x.id === editId)
      if (m) updateRoleMut.mutate(m)
    } else {
      inviteMut.mutate()
    }
  }

  if (!ready) {
    return (
      <PageShell className="space-y-4">
        <p className="flex items-center justify-center gap-2 py-10 text-center text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {tc('loading')}
        </p>
      </PageShell>
    )
  }

  if (!allow) {
    return (
      <PageShell className="space-y-4">
        <AuthGatePrompt message={t('loginRequired')} />
      </PageShell>
    )
  }

  return (
    <PageShell className="space-y-4">
      <div className="flex justify-end">
        <Button
          size="sm"
          onClick={() => {
            closeDialog()
            setOpen(true)
          }}
          className="shrink-0 whitespace-nowrap"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">{t('invite')}</span>
        </Button>
      </div>

      {error && (
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      )}

      <TeamList
        list={list}
        isLoading={isLoading}
        dateFmt={dateFmt}
        removePending={removeMut.isPending}
        onEdit={openEdit}
        onRemove={(id) => removeMut.mutate(id)}
      />

      <TeamDialog
        open={open}
        isEdit={!!editId}
        email={email}
        role={role}
        isPending={inviteMut.isPending || updateRoleMut.isPending}
        onOpenChange={(v) => !v && closeDialog()}
        onEmailChange={setEmail}
        onRoleChange={setRole}
        onSave={handleSave}
        onCancel={closeDialog}
      />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
