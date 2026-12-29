// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { CalendarCheck, Plus, RefreshCw } from 'lucide-react'

import {
  checkinAccountPool,
  createAccountPool,
  deleteAccountPool,
  listAccountPool,
  updateAccountPool,
} from '@ihui/api-client'
import {
  Loading,
  Button,
  Card,
  CardContent,
  Input,
  Label,
  NativeSelect,
  Textarea,
} from '@ihui/ui-react'
import { ACCOUNT_POOL_PROVIDERS } from '@ihui/types'
import { AuthGatePrompt, Empty, PageShell } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { cn } from '@/lib/utils'
import { resolveVendorDisplayName } from '@/components/chat/fallback-models'

interface PoolRow {
  id: string
  providerCode: string
  uid: string
  name: string
  isEnabled: boolean
  healthStatus: string
  tokenExpiresAt: string | null
  totalCalls: number
  checkinPending: boolean
  checkinSyncedAt: string | null
}

const PROVIDERS = ACCOUNT_POOL_PROVIDERS
const EMPTY_FORM = { providerCode: 'trae', name: '', token: '', refreshToken: '' }

/**
 * 账号池（Web 原生版，2026-12-20 收口）。
 * 列表、新增、启停、签到、删除与登录引导全部使用 Web 设计系统组件渲染。
 */
export default function AccountPoolPage() {
  const t = useTranslations('accountPool')
  const tChat = useTranslations('chat')
  const { allow } = useAuthGate()
  const qc = useQueryClient()
  const [adding, setAdding] = React.useState(false)
  const [form, setForm] = React.useState(EMPTY_FORM)
  const [confirmId, setConfirmId] = React.useState<string | null>(null)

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
  const enabledCount = rows.filter((row) => row.isEnabled).length
  const invalidate = () => qc.invalidateQueries({ queryKey: ['account-pool'] })

  const addMut = useMutation({
    mutationFn: async () => {
      const r = await createAccountPool({
        providerCode: form.providerCode,
        name: form.name.trim(),
        token: form.token.trim(),
        refreshToken: form.refreshToken.trim() || undefined,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success(t('addSuccess'))
      setForm(EMPTY_FORM)
      setAdding(false)
      invalidate()
    },
    onError: (e: Error) =>
      toast.error(t('actionFailed'), { description: toUserFriendlyMessage(e) }),
  })

  const toggleMut = useMutation({
    mutationFn: async (row: PoolRow) => {
      const r = await updateAccountPool(row.id, { isEnabled: !row.isEnabled })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
    onError: (e: Error) =>
      toast.error(t('actionFailed'), { description: toUserFriendlyMessage(e) }),
  })

  const checkinMut = useMutation({
    mutationFn: async (row: PoolRow) => {
      const r = await checkinAccountPool(row.id)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success(t('checkinSuccess'))
      invalidate()
    },
    onError: (e: Error) =>
      toast.error(t('actionFailed'), { description: toUserFriendlyMessage(e) }),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await deleteAccountPool(id)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      setConfirmId(null)
      invalidate()
    },
    onError: (e: Error) =>
      toast.error(t('actionFailed'), { description: toUserFriendlyMessage(e) }),
  })

  const busyId =
    (toggleMut.isPending ? toggleMut.variables?.id : undefined) ??
    (checkinMut.isPending ? checkinMut.variables?.id : undefined) ??
    (deleteMut.isPending ? deleteMut.variables : undefined) ??
    null

  return (
    <PageShell backFallbackHref="/checkin" className="mx-auto w-full max-w-5xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-display font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-body text-muted-foreground">{t('subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/checkin">{t('backToCheckin')}</Link>
          </Button>
          <Button size="sm" onClick={() => setAdding((v) => !v)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('add')}
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => void listQ.refetch()}
            disabled={!allow || listQ.isFetching}
            aria-label={t('loading')}
          >
            <RefreshCw
              className={cn('h-4 w-4', listQ.isFetching && 'animate-spin')}
              aria-hidden="true"
            />
          </Button>
        </div>
      </div>

      {!allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : (
        <>
          {rows.length > 0 ? (
            <p className="text-label text-muted-foreground">
              {t('summary', { total: rows.length, enabled: enabledCount })}
            </p>
          ) : null}

          {adding ? (
            <Card>
              <CardContent className="space-y-4 p-4 min-[640px]:p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="pool-provider">{t('provider')}</Label>
                    <NativeSelect
                      id="pool-provider"
                      value={form.providerCode}
                      onChange={(e) => setForm((f) => ({ ...f, providerCode: e.target.value }))}
                    >
                      {PROVIDERS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pool-name">{t('name')}</Label>
                    <Input
                      id="pool-name"
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder={t('namePlaceholder')}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pool-token">{t('token')}</Label>
                  <Textarea
                    id="pool-token"
                    value={form.token}
                    onChange={(e) => setForm((f) => ({ ...f, token: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pool-refresh">{t('refreshToken')}</Label>
                  <Input
                    id="pool-refresh"
                    value={form.refreshToken}
                    onChange={(e) => setForm((f) => ({ ...f, refreshToken: e.target.value }))}
                    placeholder={t('optional')}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
                    {t('cancel')}
                  </Button>
                  <Button
                    size="sm"
                    disabled={!form.name.trim() || !form.token.trim() || addMut.isPending}
                    onClick={() => addMut.mutate()}
                  >
                    {addMut.isPending ? <Loading iconOnly size="md" className="h-4 w-4" /> : null}
                    {t('save')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {listQ.isLoading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-body text-muted-foreground">
              <Loading iconOnly size="md" className="h-5 w-5" />
              {t('loading')}
            </div>
          ) : listQ.error ? (
            <Card>
              <CardContent className="p-4 min-[640px]:p-4">
                <p className="text-body text-destructive">
                  {toFriendlyOr(listQ.error, t('actionFailed'))}
                </p>
              </CardContent>
            </Card>
          ) : rows.length === 0 ? (
            <Empty icon={CalendarCheck} title={t('empty')} description={t('emptyHint')} />
          ) : (
            <div className="space-y-2">
              {rows.map((row) => {
                const busy = busyId === row.id
                return (
                  <Card key={row.id}>
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 min-[640px]:p-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                            {resolveVendorDisplayName(row.providerCode, tChat)}
                          </span>
                          <span className="truncate text-body font-medium">{row.name}</span>
                          <span
                            className={cn(
                              'rounded-md px-1.5 py-0.5 text-label',
                              row.isEnabled
                                ? 'bg-emerald-500/10 text-emerald-600'
                                : 'bg-muted text-muted-foreground',
                            )}
                          >
                            {row.isEnabled ? t('enabled') : t('disabled')}
                          </span>
                          {row.checkinPending ? (
                            <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-label text-amber-600">
                              {t('syncPending')}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 truncate text-label text-muted-foreground">
                          {t('uid')}: {row.uid}
                          {typeof row.totalCalls === 'number'
                            ? ` · ${t('calls')}: ${row.totalCalls}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => checkinMut.mutate(row)}
                        >
                          <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                          {t('checkin')}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => toggleMut.mutate(row)}
                        >
                          {row.isEnabled ? t('disable') : t('enable')}
                        </Button>
                        <RowDeleteButton
                          size="sm"
                          variant="ghost"
                          className={cn(confirmId === row.id && 'text-destructive')}
                          disabled={busy}
                          onClick={() =>
                            confirmId === row.id ? deleteMut.mutate(row.id) : setConfirmId(row.id)
                          }
                          tone="default"
                          iconClassName="h-4 w-4"
                          iconProps={{ 'aria-hidden': 'true' }}
                        >
                          {confirmId === row.id ? t('confirmDelete') : t('delete')}
                        </RowDeleteButton>
                      </div>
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
