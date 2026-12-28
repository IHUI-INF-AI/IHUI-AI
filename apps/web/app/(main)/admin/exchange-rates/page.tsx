// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeCloseFormHandler, makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { ArrowLeftRight, Plus } from 'lucide-react'
import { Button } from '@ihui/ui-react'

import { ExchangeRateTable } from './ExchangeRateTable'
import { ExchangeRateDialog } from './ExchangeRateDialog'
import { EMPTY } from './helpers'
import { apiOrThrow } from '@/lib/api'
import type { ExchangeRate } from './types'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { useConfirm } from '@/hooks/use-confirm'

export default function ExchangeRatesPage() {
  const t = useTranslations('admin.exchangeRates')
  const tc = useTranslations('common')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const qc = useQueryClient()
  const [currentPage] = React.useState(1)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<ExchangeRate | null>(null)
  const [form, setForm] = React.useState(EMPTY)

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'exchange-rates', currentPage],
    queryFn: () => apiOrThrow<{ list: ExchangeRate[]; total: number }>('/api/admin/exchange-rates'),
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const rateNum = Number(form.rate)
      const body = {
        fromCurrency: form.fromCurrency,
        toCurrency: form.toCurrency,
        rate: rateNum,
        status: form.status,
      }
      return editing
        ? apiOrThrow<ExchangeRate>(`/api/admin/exchange-rates/${editing.id}`, {
            method: 'PUT',
            body: JSON.stringify(body),
          })
        : apiOrThrow<ExchangeRate>('/api/admin/exchange-rates', {
            method: 'POST',
            body: JSON.stringify(body),
          })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'exchange-rates'] })
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      close()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: number) =>
      apiOrThrow<void>(`/api/admin/exchange-rates/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'exchange-rates'] })
      toast.success(t('deleteSuccess'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY, setOpen })
  function openEdit(item: ExchangeRate) {
    openEditFormDialog({
      item: item,
      toForm: (item) => ({
        fromCurrency: item.fromCurrency,
        toCurrency: item.toCurrency,
        rate: String(item.rate),
        status: item.status,
      }),
      setEditing,
      setForm,
      setOpen,
    })
  }
  const close = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing })
  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.fromCurrency.trim()) {
      toast.error(t('fromCurrencyRequired'))
      return
    }
    if (!form.toCurrency.trim()) {
      toast.error(t('toCurrencyRequired'))
      return
    }
    const rateNum = Number(form.rate)
    if (!form.rate || isNaN(rateNum) || rateNum <= 0) {
      toast.error(t('rateInvalid'))
      return
    }
    saveMut.mutate()
  }

  const list = data?.list ?? []

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <AdminPageTitle className="flex items-center gap-2">
          <ArrowLeftRight className="h-6 w-6 text-primary" />
          {t('title')}
        </AdminPageTitle>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          {tc('create')}
        </Button>
      </div>

      <ExchangeRateTable
        list={list}
        isLoading={isLoading}
        onEdit={openEdit}
        onDelete={(item) => {
          void confirm({ title: t('deleteConfirm'), variant: 'destructive' }).then((ok) => {
            if (ok) deleteMut.mutate(item.id)
          })
        }}
        deletePending={deleteMut.isPending}
      />

      <ExchangeRateDialog
        open={open}
        editing={editing}
        form={form}
        setForm={setForm}
        savePending={saveMut.isPending}
        onSubmit={submit}
        onClose={close}
      />
      <ConfirmDialogRenderer />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
