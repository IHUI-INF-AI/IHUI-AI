// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { MapPin, Loader2, Plus } from 'lucide-react'

import {
  createAddress,
  deleteAddress,
  listAddresses,
  setDefaultAddress,
  updateAddress,
} from '@ihui/api-client'
import { Button } from '@ihui/ui-react'

import { AddressForm } from './AddressForm'
import { AddressesList } from './AddressesList'
import { EMPTY_ADDRESS } from './types'
import type { Address, AddressInput } from './types'
import { AuthGatePrompt, BackButton } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AiAlert } from '@/components/ai/ai-assist'

export default function MemberAddressesPage() {
  const qc = useQueryClient()
  const [editing, setEditing] = React.useState<AddressInput | null>(null)
  const [editId, setEditId] = React.useState<string | null>(null)

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['member', 'addresses'],
    queryFn: () =>
      listAddresses()
        .then((r) => {
          if (!r.success) throw new Error(r.error)
          return (r.data.list ?? []) as Address[]
        })
        .catch(() => [] as Address[]),
    enabled: allow,
  })

  const saveMut = useMutation({
    mutationFn: async (input: AddressInput) => {
      const res = editId ? await updateAddress(editId, input) : await createAddress(input)
      if (!res.success) throw new Error(res.error)
      return res.data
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
      if (!res.success) throw new Error(res.error)
      return res.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['member', 'addresses'] }),
  })
  const defaultMut = useMutation({
    mutationFn: async (id: string) => {
      const res = await setDefaultAddress(id)
      if (!res.success) throw new Error(res.error)
      return res.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['member', 'addresses'] }),
  })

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
    <div className="px-4 space-y-4">
      <BackButton />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
            <MapPin className="h-5 w-5 text-primary" />
            收货地址
          </h1>
          <p className="mt-0.5 text-body text-muted-foreground">管理下单时使用的收货地址</p>
        </div>
        {!editing && (
          <Button size="sm" onClick={startCreate}>
            <Plus className="h-4 w-4" />
            新增
          </Button>
        )}
      </div>

      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.member.addresses.error' }}
          variant="danger"
          description={(error as Error).message}
        />
      )}

      {!allow ? (
        <AuthGatePrompt message="请先登录后管理收货地址" />
      ) : isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          加载中...
        </div>
      ) : editing ? (
        <AddressForm
          editing={editing}
          isPending={saveMut.isPending}
          errorMessage={saveMut.isError ? (saveMut.error as Error).message : undefined}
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
          onDelete={(id) => delMut.mutate(id)}
          onSetDefault={(id) => defaultMut.mutate(id)}
        />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
