// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { z } from 'zod'
import { Check, KeyRound, X } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { useZodForm } from '@/hooks/use-zod-form'
import { fetchApi } from '@/lib/api'
import type { MenuPermissionListData, MenuPermissionStatus } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { useDebounce } from '@/hooks/use-debounce'

const filterSchema = z.object({
  name: z.string().max(64, 'maxLength'),
})
type FilterForm = z.infer<typeof filterSchema>

const BADGE: Record<MenuPermissionStatus, string> = {
  draft: 'bg-muted text-muted-foreground',
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  published: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  rejected: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
}
const TYPE_KEY: Record<string, string> = {
  menu: 'type_menu',
  button: 'type_button',
  group: 'type_group',
  api: 'type_api',
}
const MENU_STATUS_KEYS: Record<MenuPermissionStatus, string> = {
  draft: 'status_draft',
  pending: 'status_pending',
  published: 'status_published',
  rejected: 'status_rejected',
}

export default function AdminMenuPermissionPage() {
  const t = useTranslations('admin.menuPermission')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const { form } = useZodForm<FilterForm>({
    schema: filterSchema,
    defaultValues: { name: '' },
  })
  const search = form.watch('name')
  const debouncedSearch = useDebounce(search.trim(), 300)

  React.useEffect(() => {
    setPage(1)
  }, [debouncedSearch])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'menu-permission', debouncedSearch, page],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: '10' })
      if (debouncedSearch) qs.set('name', debouncedSearch)
      const r = await fetchApi<MenuPermissionListData>(`/api/admin/sys-menu/list?${qs}`)
      return unwrapApiResult(r)
    },
  })
  const audit = useMutation({
    mutationFn: ({ id, status }: { id: string; status: MenuPermissionStatus }) =>
      fetchApi(`/api/admin/sys-menu/${id}/audit`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      }),
    onSuccess: (_d, v) => {
      toast.success(v.status === 'published' ? t('approved') : t('rejected'))
      qc.invalidateQueries({ queryKey: ['admin', 'menu-permission'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const list = data?.list ?? []
  const total = data?.total ?? 0
  const columns: Column<MenuPermissionListData['list'][number]>[] = [
    {
      key: 'name',
      title: t('colName'),
      render: (m) => <span className="font-medium">{m.name}</span>,
    },
    {
      key: 'code',
      title: t('colCode'),
      render: (m) => (
        <span className="font-mono text-label text-muted-foreground">{m.code ?? '—'}</span>
      ),
    },
    {
      key: 'path',
      title: t('colPath'),
      render: (m) => (
        <span className="font-mono text-label text-muted-foreground">{m.path ?? '—'}</span>
      ),
    },
    {
      key: 'type',
      title: t('colType'),
      render: (m) => (
        <span className="rounded bg-muted px-2 py-0.5 text-label text-muted-foreground">
          {t(TYPE_KEY[m.type] ?? 'type_unknown')}
        </span>
      ),
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (m) => (
        <span className={`rounded px-2 py-0.5 text-label ${BADGE[m.status]}`}>
          {t(MENU_STATUS_KEYS[m.status]!)}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (m) =>
        m.status === 'pending' ? (
          <div className="flex justify-end gap-1">
            <Button
              size="sm"
              variant="ghost"
              disabled={audit.isPending}
              onClick={() => audit.mutate({ id: m.id, status: 'published' })}
            >
              <Check className="h-4 w-4" />
              {t('approve')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={audit.isPending}
              onClick={() => audit.mutate({ id: m.id, status: 'rejected' })}
            >
              <X className="h-4 w-4" />
              {t('reject')}
            </Button>
          </div>
        ) : null,
    },
  ]
  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AdminPageTitle className="flex min-w-0 items-center gap-2">
          <KeyRound className="h-6 w-6 shrink-0 text-primary" />
          <span className="truncate">{t('title')}</span>
        </AdminPageTitle>
        <form onSubmit={form.handleSubmit(() => undefined)}>
          <SearchInput
            {...form.register('name')}
            placeholder={t('searchPlaceholder')}
            size="lg"
            wrapperClassName="w-full"
            className="shrink-0 sm:w-64"
          />
        </form>
      </div>
      <DataTable
        columns={columns}
        data={list}
        rowKey={(m) => m.id}
        loading={isLoading}
        loadingRows={6}
        emptyState={<span className="text-muted-foreground">{t('noData')}</span>}
        pagination={{ page, pageSize: 10, total }}
        onPageChange={setPage}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠