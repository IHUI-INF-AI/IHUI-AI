// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ScrollText } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { AdminTablePage } from '@/components/common/AdminTablePage'
import { LogPager } from '@/components/common/log-pager'
import { ApiLogFilter } from './ApiLogFilter'
import { ApiLogTable } from './ApiLogTable'
import type { ApiLog } from './types'

interface ApiLogRaw {
  id: string
  method: string
  path: string
  statusCode: number
  duration: number
  createdAt: string
}

interface ApiLogsData {
  list: ApiLogRaw[]
  total: number
}

export default function ApiLogsPage() {
  const t = useTranslations('adminTools')

  const [statusFilter, setStatusFilter] = React.useState<'all' | string>('all')
  const [endpointFilter, setEndpointFilter] = React.useState('')
  const [page, setPage] = React.useState(1)
  const pageSize = 15

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'api-logs', page, statusFilter, endpointFilter],
    queryFn: async () => {
      const params = new URLSearchParams()
      params.set('page', String(page))
      params.set('pageSize', String(pageSize))
      if (statusFilter !== 'all') params.set('status', statusFilter)
      if (endpointFilter) params.set('endpoint', endpointFilter)
      const r = await fetchApi<ApiLogsData>(`/api/admin/api-logs?${params.toString()}`)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const paged: ApiLog[] = (data?.list ?? []).map((r) => ({
    id: r.id,
    method: r.method,
    endpoint: r.path,
    statusCode: r.statusCode,
    latency: r.duration,
    time: r.createdAt,
    ip: '-',
    user: '-',
  }))
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const curPage = Math.min(page, totalPages)

  React.useEffect(() => {
    setPage(1)
  }, [statusFilter, endpointFilter])

  return (
    <AdminTablePage
      icon={ScrollText}
      title={t('apiLogs.title')}
      subtitle={t('apiLogs.subtitle')}
      toolbar={
        <ApiLogFilter
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          endpointFilter={endpointFilter}
          setEndpointFilter={setEndpointFilter}
        />
      }
      footer={
        total > 0 ? (
          <LogPager
            summary={t('apiLogs.total', { count: total })}
            page={curPage}
            totalPages={totalPages}
            pageLabel={`${curPage}/${totalPages}`}
            onPrev={() => setPage(curPage - 1)}
            onNext={() => setPage(curPage + 1)}
          />
        ) : null
      }
    >
      <ApiLogTable paged={paged} isLoading={isLoading} />
    </AdminTablePage>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
