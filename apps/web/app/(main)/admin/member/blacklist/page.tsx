// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Ban, RotateCcw, Trash2 } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import {
  Button,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'
import { SearchInput } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/date-utils'
import { fingerprintVerdict } from '@/lib/fingerprint-verdict'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { useConfirm } from '@/hooks/use-confirm'

interface BlacklistItem {
  id: string
  user: string
  identifier: string
  type: 'user' | 'ip' | 'device'
  reason: string
  status: 'active' | 'removed'
  expiresAt: string | null
  createdAt: string
  // 设备指纹区分度闸的结论(admin-auth-edu-routes.ts 的 enriched 段逐项外发)。
  // 可选而非必填:同一类型也可能被不含该闸的列表复用,缺席时按"没收到结论"处理(见 fingerprint-verdict)。
  discriminating?: boolean
  matchedUserCount?: number
  withheldUserCount?: number
  nonDiscriminationNote?: string | null
}

const selectClass =
  'h-8 rounded-md border border-stroke-default bg-transparent px-2 py-1 text-xs shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'
const TYPE_LABEL: Record<BlacklistItem['type'], string> = { user: '用户', ip: 'IP', device: '设备' }

export default function AdminMemberBlacklistPage() {
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [search, setSearch] = React.useState('')
  const [type, setType] = React.useState('all')

  const { data: list = [], isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'member', 'blacklist', search, type],
    queryFn: () => {
      const qs = new URLSearchParams()
      if (search) qs.set('search', search)
      if (type !== 'all') qs.set('type', type)
      return apiOrThrow<{ list: BlacklistItem[] }>(
        `/api/admin/member/blacklist?${qs.toString()}`,
      ).then((d) => d.list ?? [])
    },
  })

  const removeMut = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow(`/api/admin/member/blacklist/${id}/remove`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'member', 'blacklist'] }),
  })

  const delMut = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow(`/api/admin/member/blacklist/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'member', 'blacklist'] }),
  })

  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: '类型',
      render: (b) => (
        <>
          <span className="inline-flex rounded bg-muted px-1.5 py-0.5 text-label">
            {TYPE_LABEL[b.type]}
          </span>
        </>
      ),
    },
    {
      key: 'c2',
      title: '标识',
      render: (b) => (
        <>
          {b.identifier}
          {fingerprintVerdict(b).label ? (
            <div className="mt-1 max-w-[260px] font-sans">
              <span className="inline-flex items-center rounded-md bg-amber-500/10 px-1.5 py-0.5 text-size-badge font-medium text-amber-700">
                {fingerprintVerdict(b).label}
              </span>
              {fingerprintVerdict(b).note ? (
                <p className="mt-0.5 text-size-badge leading-4 text-muted-foreground">
                  {fingerprintVerdict(b).note}
                </p>
              ) : null}
            </div>
          ) : null}
        </>
      ),
    },
    {
      key: 'c3',
      title: '用户',
      render: (b) => <>{b.user || '-'}</>,
    },
    {
      key: 'c4',
      title: '原因',
      render: (b) => <>{b.reason}</>,
    },
    {
      key: 'c5',
      title: '状态',
      render: (b) => (
        <>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label',
              b.status === 'active'
                ? 'bg-red-500/10 text-red-600'
                : 'bg-muted text-muted-foreground',
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                b.status === 'active' ? 'bg-red-500' : 'bg-muted-foreground',
              )}
            />
            {b.status === 'active' ? '封禁中' : '已解除'}
          </span>
        </>
      ),
    },
    {
      key: 'c6',
      title: '封禁时间',
      render: (b) => <>{formatDate(b.createdAt)}</>,
    },
    {
      key: 'c7',
      title: '到期',
      render: (b) => <>{b.expiresAt ? formatDate(b.expiresAt) : '永久'}</>,
    },
    {
      key: 'c8',
      title: '操作',
      align: 'right',
      render: (b) => (
        <>
          {b.status === 'active' && (
            <Button
              size="sm"
              variant="ghost"
              disabled={removeMut.isPending}
              onClick={() => removeMut.mutate(b.id)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              解除
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              void confirm({
                title: '确认删除记录？',
                variant: 'destructive',
              }).then((ok) => {
                if (ok) delMut.mutate(b.id)
              })
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div>
        <AdminPageTitle className="flex items-center gap-2">
          <Ban className="h-6 w-6 text-primary" />
          会员黑名单
        </AdminPageTitle>
        <p className="page-subtitle">管理被封禁的用户/IP/设备</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索用户/标识"
          size="lg"
          wrapperClassName="w-full max-w-xs"
        />
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className={selectClass} aria-label="类型">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部类型</SelectItem>
            <SelectItem value="user">用户</SelectItem>
            <SelectItem value="ip">IP</SelectItem>
            <SelectItem value="device">设备</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable<(typeof list)[number]>
        columns={columns}
        data={list}
        rowKey={(b, index) => String(b.id ?? index)}
        loading={isLoading}
        errorState={
          error ? (
            <ErrorState
              dense
              message="黑名单加载失败"
              hint={(error as Error).message}
              onRetry={() => void refetch()}
            />
          ) : undefined
        }
        emptyState={<>暂无黑名单记录</>}
        rowClassName="hover:bg-muted/30"
      />

      <ConfirmDialogRenderer />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
