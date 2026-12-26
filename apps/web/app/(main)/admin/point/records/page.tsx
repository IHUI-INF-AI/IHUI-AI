// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { selectClass } from '@/lib/form-styles'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ChevronLeft, History } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data'
import {
  Badge,
  Button,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
interface PointRecord {
  id: string
  memberId: string
  pointId: string | null
  channelId: string | null
  type: number
  point: number
  createdAt: string
}

interface RecordsData {
  list: PointRecord[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

function fetchRecords(params: {
  page: number
  memberId: string
  type: string
}): Promise<RecordsData> {
  const qs = new URLSearchParams({ page: String(params.page), pageSize: String(PAGE_SIZE) })
  if (params.memberId) qs.set('memberId', params.memberId)
  if (params.type) qs.set('type', params.type)
  return apiOrThrow<RecordsData>(`/api/admin/edu-points/records?${qs.toString()}`)
}

export default function AdminPointRecordsPage() {
  const t = useTranslations('admin.point')

  const [memberId, setMemberId] = React.useState('')
  const [debouncedMember, setDebouncedMember] = React.useState('')
  const [type, setType] = React.useState('')
  const [page, setPage] = React.useState(1)

  React.useEffect(() => {
    const tm = setTimeout(() => {
      setDebouncedMember(memberId)
      setPage(1)
    }, 300)
    return () => clearTimeout(tm)
  }, [memberId])

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'point', 'records', debouncedMember, type, page],
    queryFn: () => fetchRecords({ page, memberId: debouncedMember, type }),
  })

  function typeLabel(ty: number) {
    if (ty === 1) return t('enabled')
    return t('disabled')
  }

  function typeBadgeClass(ty: number) {
    if (ty === 1) return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
    return 'bg-muted text-muted-foreground'
  }

  const total = data?.total ?? 0
  const records = data?.list ?? []

  const columns: Column<PointRecord>[] = [
    {
      key: 'memberId',
      title: t('colName'),
      render: (rec) => <span className="font-medium">{rec.memberId}</span>,
    },
    {
      key: 'type',
      title: t('colType'),
      render: (rec) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
              typeBadgeClass(rec.type),
            ),
          )}
        >
          {typeLabel(rec.type)}
        </Badge>
      ),
    },
    { key: 'point', title: t('colPoint'), render: (rec) => rec.point },
    {
      key: 'createdAt',
      title: t('colCreatedAt'),
      render: (rec) => <span className="text-muted-foreground">{rec.createdAt}</span>,
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('recordsTitle')} subtitle={t('recordsSubtitle')} />

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/point">
            <ChevronLeft className="h-4 w-4" />
            {t('backToChannels')}
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={memberId}
          onChange={(e) => setMemberId(e.target.value)}
          placeholder={t('searchPlaceholder')}
          aria-label={t('search')}
          size="lg"
          wrapperClassName="w-full max-w-xs"
        />
        <div className="w-[160px]">
          <Label htmlFor="rec-type" className="sr-only">
            {t('colType')}
          </Label>
          <Select
            value={type || 'all'}
            onValueChange={(v) => {
              setType(v === 'all' ? '' : v)
              setPage(1)
            }}
          >
            <SelectTrigger className={selectClass} id="rec-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('colType')}</SelectItem>
              <SelectItem value="1">{t('enabled')}</SelectItem>
              <SelectItem value="0">{t('disabled')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={error ? [] : records}
        rowKey={(rec) => rec.id}
        loading={isLoading}
        emptyState={
          error ? (
            <div className="text-destructive">{toUserFriendlyMessage(error)}</div>
          ) : (
            <div className="py-3">
              <History className="empty-state-icon" />
              {t('noData')}
            </div>
          )
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
