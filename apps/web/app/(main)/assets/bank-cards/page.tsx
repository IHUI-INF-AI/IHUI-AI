// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { CreditCard, Plus, X } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { AuthGatePrompt, Empty, PageShell, Skeleton } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Loading, Badge, Button, Card, CardContent, Checkbox, Input, Label } from '@ihui/ui-react'
import type { BankCardInput, BankCardItem } from '@ihui/types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

type LoadMode = 'initial' | 'refresh' | 'silent'

function maskNumber(num: string): string {
  if (!num) return ''
  if (num.includes('*')) return num
  if (num.length <= 4) return num
  return `**** **** **** ${num.slice(-4)}`
}

/**
 * 钱包银行卡管理页（Web 原生版，2026-12-20 收口）。
 *
 * 页面布局、表单、卡片与操作按钮全部使用 Web 端设计系统渲染，不再经
 * react-native-web 转出 RN 共享屏；数据仍走同一端点：
 * - GET/POST/DELETE/PATCH /api/zhihui-value/bank-cards；
 * - 历史提现投影卡 `readOnly` 只展示、不出现删除/设默认按钮；
 * - 完整卡号只在新增表单出现，列表始终使用后端掩码。
 */
export default function BankCardsPage() {
  const tb = useTranslations('bankCard')
  const tc = useTranslations('common')
  const { allow } = useAuthGate()
  const [items, setItems] = React.useState<BankCardItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [refreshing, setRefreshing] = React.useState(false)
  const [error, setError] = React.useState('')

  const [adding, setAdding] = React.useState(false)
  const [bankName, setBankName] = React.useState('')
  const [holder, setHolder] = React.useState('')
  const [number, setNumber] = React.useState('')
  const [formDefault, setFormDefault] = React.useState(false)
  const [formBusy, setFormBusy] = React.useState(false)
  const [formFieldError, setFormFieldError] = React.useState('')
  const [formActionError, setFormActionError] = React.useState('')
  const [rowBusy, setRowBusy] = React.useState<string | null>(null)
  const [confirmId, setConfirmId] = React.useState<string | null>(null)
  const [actionError, setActionError] = React.useState('')

  const load = React.useCallback(
    async (mode: LoadMode = 'initial') => {
      if (mode === 'initial') setLoading(true)
      if (mode === 'refresh') setRefreshing(true)
      if (mode !== 'silent') setError('')
      try {
        const r = await fetchApi<BankCardItem[]>('/api/zhihui-value/bank-cards')
        if (!r.success) throw new Error(r.error || tb('loadFailed'))
        setItems(Array.isArray(r.data) ? r.data : [])
      } catch (err) {
        setError(
          err instanceof Error && toUserFriendlyMessage(err)
            ? toUserFriendlyMessage(err)
            : tb('loadFailed'),
        )
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [tb],
  )

  React.useEffect(() => {
    if (!allow) {
      setLoading(false)
      return
    }
    void load('initial')
  }, [allow, load])

  const addCard = React.useCallback(
    async (input: BankCardInput) => {
      const r = await fetchApi<BankCardItem>('/api/zhihui-value/bank-cards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      if (!r.success) throw new Error(r.error || tb('addFailed'))
      await load('silent')
    },
    [load, tb],
  )

  const deleteCard = React.useCallback(
    async (id: string) => {
      const r = await fetchApi<{ deleted?: boolean }>(
        `/api/zhihui-value/bank-cards/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
      )
      if (!r.success) throw new Error(r.error || tb('deleteFailed'))
      await load('silent')
    },
    [load, tb],
  )

  const setDefaultCard = React.useCallback(
    async (id: string) => {
      const r = await fetchApi<{ isDefault?: boolean }>(
        `/api/zhihui-value/bank-cards/${encodeURIComponent(id)}/default`,
        { method: 'PATCH' },
      )
      if (!r.success) throw new Error(r.error || tb('setDefaultFailed'))
      await load('silent')
    },
    [load, tb],
  )

  const resetForm = () => {
    setBankName('')
    setHolder('')
    setNumber('')
    setFormDefault(false)
    setFormFieldError('')
    setFormActionError('')
    setAdding(false)
  }

  const submitAdd = async () => {
    if (formBusy) return
    const digits = number.replace(/[\s-]/g, '')
    if (!bankName.trim() || !holder.trim()) {
      setFormFieldError(tb('formIncomplete'))
      return
    }
    if (!/^\d{12,19}$/.test(digits)) {
      setFormFieldError(tb('invalidNumber'))
      return
    }
    setFormBusy(true)
    setFormFieldError('')
    setFormActionError('')
    try {
      await addCard({
        number: digits,
        holder: holder.trim(),
        bankName: bankName.trim(),
        isDefault: formDefault,
      })
      resetForm()
    } catch {
      setFormActionError(tb('addFailed'))
    } finally {
      setFormBusy(false)
    }
  }

  const submitDelete = async (id: string) => {
    if (rowBusy) return
    setRowBusy(id)
    setActionError('')
    try {
      await deleteCard(id)
      setConfirmId(null)
    } catch {
      setActionError(tb('deleteFailed'))
    } finally {
      setRowBusy(null)
    }
  }

  const submitDefault = async (id: string) => {
    if (rowBusy) return
    setRowBusy(id)
    setActionError('')
    try {
      await setDefaultCard(id)
    } catch {
      setActionError(tb('setDefaultFailed'))
    } finally {
      setRowBusy(null)
    }
  }

  return (
    <PageShell back={false} className="mx-auto w-full max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-display font-semibold tracking-tight">{tb('title')}</h1>
          <p className="text-body text-muted-foreground">
            {tb('holder')} / {tb('number')}
          </p>
        </div>
        {allow ? (
          <Button
            type="button"
            data-testid="bank-card-add"
            disabled={formBusy}
            onClick={() => {
              if (adding) resetForm()
              else {
                setFormActionError('')
                setAdding(true)
              }
            }}
          >
            {adding ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {adding ? tc('cancel') : tb('add')}
          </Button>
        ) : null}
      </div>

      {!allow ? (
        <AuthGatePrompt />
      ) : (
        <>
          {error ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-destructive-soft px-3 py-2 text-body text-destructive"
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                {error}
              </span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={refreshing}
                onClick={() => void load('refresh')}
              >
                {refreshing ? tb('saving') : tc('retry')}
              </Button>
            </div>
          ) : null}
          {actionError ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg bg-destructive-soft px-3 py-2 text-body text-destructive"
            >
              <AlertCircle className="h-4 w-4" />
              {actionError}
            </div>
          ) : null}

          {adding ? (
            <Card>
              <CardContent className="space-y-4 p-4">
                <div className="text-title font-semibold">{tb('add')}</div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="bank-card-bank-name">{tb('bankName')}</Label>
                    <Input
                      id="bank-card-bank-name"
                      data-testid="bank-card-bank-name"
                      value={bankName}
                      maxLength={40}
                      placeholder={tb('bankNamePlaceholder')}
                      onChange={(e) => setBankName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="bank-card-holder">{tb('holder')}</Label>
                    <Input
                      id="bank-card-holder"
                      data-testid="bank-card-holder"
                      value={holder}
                      maxLength={40}
                      placeholder={tb('holderPlaceholder')}
                      onChange={(e) => setHolder(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="bank-card-number">{tb('number')}</Label>
                    <Input
                      id="bank-card-number"
                      data-testid="bank-card-number"
                      value={number}
                      maxLength={23}
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder={tb('numberPlaceholder')}
                      onChange={(e) => setNumber(e.target.value)}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="bank-card-form-default"
                    data-testid="bank-card-form-default"
                    checked={formDefault}
                    onCheckedChange={(checked) => setFormDefault(checked === true)}
                  />
                  <Label htmlFor="bank-card-form-default" className="cursor-pointer">
                    {tb('formDefault')}
                  </Label>
                </div>
                {formFieldError ? (
                  <p className="text-label text-destructive">{formFieldError}</p>
                ) : null}
                {formActionError ? (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-lg bg-destructive-soft px-3 py-2 text-body text-destructive"
                  >
                    <AlertCircle className="h-4 w-4" />
                    {formActionError}
                  </div>
                ) : null}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="tertiary" disabled={formBusy} onClick={resetForm}>
                    {tc('cancel')}
                  </Button>
                  <Button
                    type="button"
                    data-testid="bank-card-save"
                    disabled={formBusy}
                    onClick={() => void submitAdd()}
                  >
                    {formBusy ? (
                      <>
                        <Loading iconOnly size="md" className="h-4 w-4" />
                        {tb('saving')}
                      </>
                    ) : (
                      tc('save')
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {loading ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-32 w-full rounded-xl" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <Card>
              <CardContent className="p-4">
                <Empty icon={CreditCard} title={tb('empty')} />
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {items.map((item) => {
                const busy = rowBusy === item.id
                const editable = !item.readOnly
                const confirming = confirmId === item.id
                return (
                  <Card key={item.id}>
                    <CardContent className="space-y-4 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                            <CreditCard className="h-5 w-5 text-muted-foreground" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-title font-semibold">
                                {item.bankName}
                              </span>
                              {item.readOnly ? (
                                <Badge variant="secondary">{tb('readOnly')}</Badge>
                              ) : null}
                              {item.isDefault ? (
                                <Badge variant="default">{tb('default')}</Badge>
                              ) : null}
                            </div>
                            <div className="mt-1 font-mono text-label tracking-wide text-muted-foreground">
                              {maskNumber(item.number)}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="text-label text-muted-foreground">
                        {tb('holder')}: {item.holder}
                      </div>

                      {item.readOnly ? (
                        <p className="text-label text-muted-foreground">{tb('readOnlyHint')}</p>
                      ) : null}

                      {editable && confirming ? (
                        <div className="flex flex-wrap items-center justify-end gap-2 rounded-lg bg-muted-soft px-3 py-2">
                          <span className="mr-auto text-label text-muted-foreground">
                            {tb('deleteConfirm')}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="tertiary"
                            disabled={busy}
                            onClick={() => setConfirmId(null)}
                          >
                            {tc('cancel')}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            data-testid={`bank-card-delete-confirm-${item.id}`}
                            disabled={busy}
                            onClick={() => void submitDelete(item.id)}
                          >
                            {busy ? tb('deleting') : tc('delete')}
                          </Button>
                        </div>
                      ) : editable ? (
                        <div className="flex flex-wrap items-center justify-end gap-2 pt-3">
                          {!item.isDefault ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              data-testid={`bank-card-default-${item.id}`}
                              disabled={busy}
                              onClick={() => void submitDefault(item.id)}
                            >
                              {busy ? tb('saving') : tb('setDefault')}
                            </Button>
                          ) : null}
                          <RowDeleteButton
                            type="button"
                            data-testid={`bank-card-delete-${item.id}`}
                            disabled={busy}
                            onClick={() => {
                              setActionError('')
                              setConfirmId(item.id)
                            }}
                          >
                            {tc('delete')}
                          </RowDeleteButton>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      )}
    </PageShell>
  )
}
