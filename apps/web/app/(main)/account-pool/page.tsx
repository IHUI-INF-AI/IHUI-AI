// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  AccountPoolScreen,
  type AccountPoolDraft,
  type AccountPoolRow,
} from '@ihui/rn-app/pilot'
import {
  checkinAccountPool,
  createAccountPool,
  deleteAccountPool,
  listAccountPool,
  updateAccountPool,
} from '@ihui/api-client'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'

interface PoolRow extends AccountPoolRow {
  tokenExpiresAt: string | null
  checkinSyncedAt: string | null
}

const EMPTY_DRAFT: AccountPoolDraft = {
  providerCode: 'trae',
  name: '',
  token: '',
  refreshToken: '',
}

/**
 * 账号池：共享屏 AccountPoolScreen 的 Web 承载器。
 * 2026-12-07 收编：原 271 行 Web 版（手写卡片列表 + 三个内联弹层）改为共享屏，
 * 列表/增删改/启停/签到全部由屏渲染，本文件只负责取数、mutation 与 toast。
 */
export default function AccountPoolPage() {
  const t = useTranslations()
  const router = useRouter()
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()
  const qc = useQueryClient()
  const [draft, setDraft] = React.useState<AccountPoolDraft>(EMPTY_DRAFT)

  const listQ = useQuery({
    queryKey: ['account-pool'],
    enabled: allow,
    queryFn: async () => {
      const r = await listAccountPool<{ list: PoolRow[]; total: number }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const rows = listQ.data?.list ?? []
  const invalidate = () => qc.invalidateQueries({ queryKey: ['account-pool'] })

  const addMut = useMutation({
    mutationFn: async () => {
      const r = await createAccountPool({
        providerCode: draft.providerCode,
        name: draft.name.trim(),
        token: draft.token.trim(),
        refreshToken: draft.refreshToken.trim() || undefined,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success(t('accountPool.addSuccess'))
      setDraft(EMPTY_DRAFT)
      invalidate()
    },
    onError: (e: Error) => toast.error(t('accountPool.actionFailed'), { description: e.message }),
  })

  const toggleMut = useMutation({
    mutationFn: async (row: AccountPoolRow) => {
      const r = await updateAccountPool(row.id, { isEnabled: !row.isEnabled })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(t('accountPool.actionFailed'), { description: e.message }),
  })

  const checkinMut = useMutation({
    mutationFn: async (row: AccountPoolRow) => {
      const r = await checkinAccountPool(row.id)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success(t('accountPool.checkinSuccess'))
      invalidate()
    },
    onError: (e: Error) => toast.error(t('accountPool.actionFailed'), { description: e.message }),
  })

  const deleteMut = useMutation({
    mutationFn: async (row: AccountPoolRow) => {
      const r = await deleteAccountPool(row.id)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(t('accountPool.actionFailed'), { description: e.message }),
  })

  const busyId =
    (toggleMut.isPending ? toggleMut.variables?.id : undefined) ??
    (checkinMut.isPending ? checkinMut.variables?.id : undefined) ??
    (deleteMut.isPending ? deleteMut.variables?.id : undefined) ??
    null

  return (
    <AccountPoolScreen
      t={t}
      rows={rows}
      loading={!allow ? false : listQ.isLoading}
      refreshing={listQ.isFetching && !listQ.isLoading}
      busyId={busyId}
      submitting={addMut.isPending}
      draft={draft}
      onDraftChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
      onSave={() => {
        if (!draft.name.trim() || !draft.token.trim()) return
        addMut.mutate()
      }}
      onCheckin={(row) => checkinMut.mutate(row)}
      onToggle={(row) => toggleMut.mutate(row)}
      onDelete={(row) => deleteMut.mutate(row)}
      onRefresh={() => void listQ.refetch()}
      onBack={() => router.back()}
      onBackToCheckin={() => router.push('/checkin')}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
