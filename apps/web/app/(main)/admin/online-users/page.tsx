// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { LogOut, Monitor, Smartphone, Users } from 'lucide-react'
import { toast } from '@/components/common/Toaster'

import { apiOrThrow } from '@/lib/api'
import { Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { DataTable, type Column, Badge } from '@/components/data'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { useConfirm } from '@/hooks/use-confirm'
import { useDebounce } from '@/hooks/use-debounce'
import { createDateFormatter } from '@/lib/date-format'

interface OnlineUser {
  id: string
  username: string
  ip: string
  loginAt: string
  lastActiveAt: string
  device: string
  location?: string | null
  [key: string]: unknown
}

interface OnlineUsersData {
  list: OnlineUser[]
  total: number
}

const PAGE_SIZE = 20

function DeviceIcon({ device }: { device: string }) {
  const isMobile = /mobile|android|iphone|ipad/i.test(device)
  const Icon = isMobile ? Smartphone : Monitor
  return <Icon className="h-3.5 w-3.5 text-muted-foreground" />
}

export default function OnlineUsersPage() {
  const t = useTranslations('admin.onlineUsersPage')
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)
  const debouncedSearch = useDebounce(search.trim(), 300)

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'online-users', debouncedSearch, page],
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
        keyword: debouncedSearch,
      })
      const res = await apiOrThrow<OnlineUsersData | OnlineUser[]>(`/api/admin/online-users?${qs}`)
      const list = Array.isArray(res) ? res : (res.list ?? [])
      const total = Array.isArray(res) ? res.length : (res.total ?? 0)
      return { list, total }
    },
  })

  const forceLogoutMut = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow(`/api/admin/online-users/${id}/force-logout`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'online-users'] })
      toast.success(t('kicked'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const dateFmt = createDateFormatter('zh-CN', 'yearMonthDayTime')

  const columns: Column<OnlineUser>[] = [
    {
      key: 'username',
      title: t('username'),
      render: (u) => <span className="font-medium">{u.username}</span>,
    },
    {
      key: 'ip',
      title: t('ip'),
      render: (u) => <code className="font-mono text-label text-muted-foreground">{u.ip}</code>,
    },
    {
      key: 'loginAt',
      title: t('loginAt'),
      render: (u) => (
        <span className="text-muted-foreground">{dateFmt.format(new Date(u.loginAt))}</span>
      ),
    },
    {
      key: 'lastActiveAt',
      title: t('lastActive'),
      render: (u) => (
        <span className="text-muted-foreground">{dateFmt.format(new Date(u.lastActiveAt))}</span>
      ),
    },
    {
      key: 'device',
      title: t('device'),
      render: (u) => (
        <div className="flex items-center gap-1.5">
          <DeviceIcon device={u.device} />
          <span className="text-label text-muted-foreground">{u.device}</span>
        </div>
      ),
    },
    {
      key: 'location',
      title: t('location'),
      render: (u) => <span className="text-label text-muted-foreground">{u.location ?? '-'}</span>,
    },
    {
      key: 'actions',
      title: t('actions'),
      align: 'right',
      render: (u) => (
        <Button
          size="sm"
          variant="ghost"
          className="text-destructive hover:text-destructive"
          disabled={forceLogoutMut.isPending}
          onClick={() => {
            void confirm({ title: t('confirmKick', { username: u.username }) }).then((ok) => {
              if (ok) forceLogoutMut.mutate(u.id)
            })
          }}
        >
          <LogOut className="h-4 w-4" />
          {t('forceLogout')}
        </Button>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <AdminPageHeading
          icon={Users}
          titleClassName="flex items-center gap-2"
          title={t('title')}
          subtitle={t('subtitle')}
        />
        <Badge variant="success">
          <Users className="h-3 w-3" />
          {t('onlineCount', { count: total })}
        </Badge>
      </div>

      <SearchInput
        placeholder={t('searchPlaceholder')}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value)
          setPage(1)
        }}
        wrapperClassName="max-w-sm"
      />

      <DataTable
        columns={columns}
        data={list}
        rowKey={(u) => u.id}
        loading={isLoading}
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />

      <ConfirmDialogRenderer />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠