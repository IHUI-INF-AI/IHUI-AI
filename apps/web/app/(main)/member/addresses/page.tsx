// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'

import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { MapPin, Plus } from 'lucide-react'

import {
  createAddress,
  deleteAddress,
  listAddresses,
  setDefaultAddress,
  updateAddress,
} from '@ihui/api-client'
import { Loading, Button } from '@ihui/ui-react'

import { AddressForm } from './AddressForm'
import { AddressesList } from './AddressesList'
import { EMPTY_ADDRESS } from './types'
import type { Address, AddressInput } from './types'
import { AuthGatePrompt, PageShell, toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useConfirm } from '@/hooks/use-confirm'

export default function MemberAddressesPage() {
  const t = useTranslations('memberAddressesPage')
  const tc = useTranslations('common')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const qc = useQueryClient()
  const [editing, setEditing] = React.useState<AddressInput | null>(null)
  const [editId, setEditId] = React.useState<string | null>(null)

  // 登录态门：确认中先显加载，确未登录显登录引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['member', 'addresses'],
    queryFn: () =>
      listAddresses().then((r) => {
        if (!r.success) throw new Error(r.error)
        return (r.data.list ?? []) as Address[]
      }),
    enabled: allow,
  })

  const saveMut = useMutation({
    mutationFn: async (input: AddressInput) => {
      const res = editId ? await updateAddress(editId, input) : await createAddress(input)
      return unwrapApiResult(res)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['member', 'addresses'] })
      setEditing(null)
      setEditId(null)
    },
  })
  const delMut = useMutation({
    mutationFn: async (id: string) => {
      const res = await deleteAddress(id)
      return unwrapApiResult(res)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['member', 'addresses'] }),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('actionFailed')),
  })
  const defaultMut = useMutation({
    mutationFn: async (id: string) => {
      const res = await setDefaultAddress(id)
      return unwrapApiResult(res)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['member', 'addresses'] }),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('actionFailed')),
  })

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: t('deleteAria'),
      description: tc('confirmIrreversibleDesc'),
      confirmText: tc('delete'),
      variant: 'destructive',
    })
    if (ok) delMut.mutate(id)
  }

  const addresses = data ?? []

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    if (!editing.name.trim() || !editing.phone.trim() || !editing.detail.trim()) return
    saveMut.mutate(editing)
  }

  const startCreate = () => {
    setEditing({ ...EMPTY_ADDRESS })
    setEditId(null)
  }
  const startEdit = (a: Address) => {
    setEditing({ ...a })
    setEditId(a.id)
  }
  const cancel = () => {
    setEditing(null)
    setEditId(null)
  }

  const set = <K extends keyof AddressInput>(key: K, value: AddressInput[K]) =>
    setEditing((prev) => (prev ? { ...prev, [key]: value } : prev))

  return (
    <PageShell className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
            <MapPin className="h-5 w-5 text-primary" />
            {t('title')}
          </h1>
          <p className="mt-0.5 text-body text-muted-foreground">{t('subtitle')}</p>
        </div>
        {!editing && ready && allow && (
          <Button size="sm" onClick={startCreate}>
            <Plus className="h-4 w-4" />
            {t('add')}
          </Button>
        )}
      </div>

      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('checkingAuth')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={t('loadFailed')}
          hint={toFriendlyOr(error, undefined)}
          onRetry={() => void refetch()}
          retryLabel={t('retry')}
        />
      ) : editing ? (
        <AddressForm
          editing={editing}
          isPending={saveMut.isPending}
          errorMessage={saveMut.isError ? toUserFriendlyMessage(saveMut.error) : undefined}
          onChange={set}
          onSubmit={handleSubmit}
          onCancel={cancel}
        />
      ) : (
        <AddressesList
          list={addresses}
          delPending={delMut.isPending}
          defaultPending={defaultMut.isPending}
          onEdit={startEdit}
          onDelete={(id) => void handleDelete(id)}
          onSetDefault={(id) => defaultMut.mutate(id)}
        />
      )}
      <ConfirmDialogRenderer />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
