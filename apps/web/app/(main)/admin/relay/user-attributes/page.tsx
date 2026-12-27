// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 用户自定义属性页(2026-09-17 立,PROJECT_PLAN 4-3 条目 55 缺失的管理端补齐)。
 *
 * 背景:55 标注「待排期」,后端 4 端点(按用户列出 / 覆盖写 / 删除 / 按属性值反查)已落地并注册
 * (routes/index.ts:1150),但前端零消费。本页补齐后 55 具备完整可用闭环。
 *
 * 数据源 /api/admin/relay/user-attributes/*。
 * 用途:给用户挂 KV 标签(tier=vip / source=referral / industry=edu),供分组、风控、运营筛选;
 * 避免把业务标签硬编码进代码或塞进 email 等字段。key 仅允许 [a-z0-9_],value ≤ 255。
 */
import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { formatDate } from '@/lib/date-utils'
import { unwrapApiResult } from '@/lib/api-result'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { Loader2, Plus, Tags, UserSearch } from 'lucide-react'

import { Badge, Button, Input, Label, Loader2 as LoaderIcon } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { TruncatedText, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'
import { useConfirm } from '@/hooks/use-confirm'

interface UserAttribute {
  id: string
  userId: string
  attrKey: string
  attrValue: string
  updatedBy: string | null
  updatedAt: string
}

const KEY_RE = /^[a-z0-9_]{1,64}$/

export default function UserAttributesPage() {
  const t = useTranslations('admin.relayUserAttributes')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const qc = useQueryClient()
  const [userId, setUserId] = React.useState('')
  const [queryUserId, setQueryUserId] = React.useState('')
  const [newKey, setNewKey] = React.useState('')
  const [newValue, setNewValue] = React.useState('')
  const [findKey, setFindKey] = React.useState('')
  const [findValue, setFindValue] = React.useState('')
  const [findResult, setFindResult] = React.useState<string[] | null>(null)

  const attrsQ = useQuery({
    queryKey: ['admin', 'relay', 'user-attributes', queryUserId],
    enabled: queryUserId !== '',
    queryFn: async () => {
      const r = await fetchApi<{ attrs: UserAttribute[]; total: number }>(
        `/api/admin/relay/user-attributes/${encodeURIComponent(queryUserId)}`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data.attrs
    },
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'user-attributes'] })
  }

  const setMut = useMutation({
    mutationFn: async (p: { uid: string; key: string; value: string }) => {
      if (!KEY_RE.test(p.key)) {
        throw new Error(t('keyInvalidLen'))
      }
      if (!p.value || p.value.length > 255) throw new Error(t('valueInvalid'))
      const r = await fetchApi(
        `/api/admin/relay/user-attributes/${encodeURIComponent(p.uid)}/${encodeURIComponent(p.key)}`,
        { method: 'PUT', body: JSON.stringify({ value: p.value }) },
      )
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      invalidate()
      setNewKey('')
      setNewValue('')
      toast.success(t('saved'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: async (p: { uid: string; key: string }) => {
      const r = await fetchApi(
        `/api/admin/relay/user-attributes/${encodeURIComponent(p.uid)}/${encodeURIComponent(p.key)}`,
        { method: 'DELETE' },
      )
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      invalidate()
      toast.success(t('deleted'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const findMut = useMutation({
    mutationFn: async () => {
      if (!KEY_RE.test(findKey.trim())) throw new Error(t('keyInvalid'))
      if (!findValue.trim()) throw new Error(t('valueRequired'))
      const qs = new URLSearchParams({ key: findKey.trim(), value: findValue.trim() })
      const r = await fetchApi<{ userIds: string[]; total: number }>(
        `/api/admin/relay/user-attributes/find?${qs.toString()}`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data.userIds
    },
    onSuccess: (ids) => {
      setFindResult(ids)
      toast.success(t('findHit', { count: ids.length }))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const loadUser = () => {
    const uid = userId.trim()
    if (!uid) {
      toast.error(t('userIdRequired'))
      return
    }
    setQueryUserId(uid)
    setFindResult(null)
  }

  const busy = setMut.isPending || deleteMut.isPending
  const attrs = attrsQ.data ?? []

  const columns: Column<UserAttribute>[] = [
    {
      key: 'attrKey',
      title: t('colKey'),
      render: (attr) => <span className="font-mono">{attr.attrKey}</span>,
    },
    {
      key: 'attrValue',
      title: t('colValue'),
      render: (attr) => <TruncatedText value={attr.attrValue} />,
    },
    {
      key: 'updatedBy',
      title: t('colUpdatedBy'),
      render: (attr) => <span className="text-muted-foreground">{attr.updatedBy ?? '—'}</span>,
    },
    {
      key: 'updatedAt',
      title: t('colUpdatedAt'),
      render: (attr) => (
        <span className="text-muted-foreground">{formatDate(new Date(attr.updatedAt))}</span>
      ),
    },
    {
      key: 'action',
      title: t('colActions'),
      render: (attr) => (
        <RowDeleteButton
          aria-label={t('deleteAria')}
          size="xs"
          variant="outline"
          disabled={busy}
          onClick={() => {
            void confirm({
              title: t('deleteTitle'),
              description: t('deleteDesc', { key: attr.attrKey }),
              variant: 'destructive',
            }).then((ok) => {
              if (ok) deleteMut.mutate({ uid: queryUserId, key: attr.attrKey })
            })
          }}
          tone="default"
          iconClassName="h-3 w-3"
          iconProps={{ 'aria-hidden': true }}
        />
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading
        icon={Tags}
        iconClassName="h-5 w-5"
        iconAriaHidden
        titleClassName="flex items-center gap-2"
        title={t('pageTitle')}
        subtitle={t('pageSubtitle')}
      />

      <div className="rounded-lg p-3">
        <h2 className="text-body font-medium">{t('byUserTitle')}</h2>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-[240px] flex-1 space-y-1.5">
            <Label htmlFor="ua-user">{t('userIdLabel')}</Label>
            <Input
              id="ua-user"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder="users.id(UUID)"
            />
          </div>
          <Button size="sm" onClick={loadUser}>
            <UserSearch className="h-4 w-4" aria-hidden />
            <span>{t('search')}</span>
          </Button>
        </div>

        {queryUserId !== '' && (
          <>
            <div className="mt-4">
              <DataTable
                columns={columns}
                data={attrs}
                rowKey={(attr) => attr.id}
                loading={attrsQ.isLoading}
                loadingRows={4}
                emptyState={<span className="text-muted-foreground">{t('emptyUserAttrs')}</span>}
              />
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div className="min-w-[160px] flex-1 space-y-1.5">
                <Label htmlFor="ua-new-key">{t('attrKeyLabel')}</Label>
                <Input
                  id="ua-new-key"
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  placeholder="tier"
                />
              </div>
              <div className="min-w-[200px] flex-1 space-y-1.5">
                <Label htmlFor="ua-new-value">{t('attrValueLabel')}</Label>
                <Input
                  id="ua-new-value"
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  placeholder="vip"
                />
              </div>
              <Button
                size="sm"
                disabled={busy}
                onClick={() =>
                  setMut.mutate({ uid: queryUserId, key: newKey.trim(), value: newValue.trim() })
                }
              >
                {setMut.isPending ? (
                  <LoaderIcon className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Plus className="h-4 w-4" aria-hidden />
                )}
                <span>{t('saveAttr')}</span>
              </Button>
            </div>
          </>
        )}
      </div>

      <div className="rounded-lg p-3">
        <h2 className="text-body font-medium">{t('findByAttrTitle')}</h2>
        <p className="mt-1 text-label text-muted-foreground">
          {t('findByAttrHint')}
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-[160px] flex-1 space-y-1.5">
            <Label htmlFor="ua-find-key">{t('attrKeyLabel')}</Label>
            <Input
              id="ua-find-key"
              value={findKey}
              onChange={(e) => setFindKey(e.target.value)}
              placeholder="tier"
            />
          </div>
          <div className="min-w-[200px] flex-1 space-y-1.5">
            <Label htmlFor="ua-find-value">{t('attrValueLabel')}</Label>
            <Input
              id="ua-find-value"
              value={findValue}
              onChange={(e) => setFindValue(e.target.value)}
              placeholder="vip"
            />
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={findMut.isPending}
            onClick={() => findMut.mutate()}
          >
            {findMut.isPending ? (
              <LoaderIcon className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <UserSearch className="h-4 w-4" aria-hidden />
            )}
            <span>{t('reverseSearch')}</span>
          </Button>
        </div>
        {findResult !== null && (
          <div className="mt-3 space-y-2">
            <div className="text-label text-muted-foreground">{t('hitCount', { count: findResult.length })}</div>
            <div className="flex flex-wrap gap-1.5">
              {findResult.length === 0 ? (
                <span className="text-label text-muted-foreground">{t('noMatch')}</span>
              ) : (
                findResult.map((id) => (
                  <Badge key={id} variant="outline">
                    {id}
                  </Badge>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialogRenderer />
      {attrsQ.isLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/60">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden />
        </div>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠