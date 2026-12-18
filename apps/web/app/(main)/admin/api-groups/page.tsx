// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { FolderTree, Loader2 } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { TruncatedText, AdminPageContainer, AdminPageTitle, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data/DataTable'

interface ApiGroup {
  id: string
  name: string
  description: string
  apiCount: number
  createdAt: string
}

export default function ApiGroupsPage() {
  const t = useTranslations('adminTools')
  const tc = useTranslations('common')

  const columns: Column<ApiGroup>[] = [
    {
      key: 'name',
      title: t('apiGroups.colName'),
      render: (g) => <span className="font-medium">{g.name}</span>,
    },
    {
      key: 'description',
      title: t('apiGroups.colDescription'),
      render: (g) => (
        <span className="text-muted-foreground">
          <TruncatedText value={g.description} className="max-w-[280px]" />
        </span>
      ),
    },
    {
      key: 'apiCount',
      title: t('apiGroups.colApiCount'),
      render: (g) => (
        <span className="inline-flex rounded-md bg-primary/10 px-2 py-0.5 text-label font-medium text-primary">
          {g.apiCount}
        </span>
      ),
    },
    {
      key: 'createdAt',
      title: t('apiGroups.colCreatedAt'),
      render: (g) => <span className="text-muted-foreground">{g.createdAt}</span>,
    },
  ]

  const { data: list, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'api-groups'],
    queryFn: async () => {
      const d = await apiOrThrow<{ list?: ApiGroup[] } | ApiGroup[]>('/api/admin/api-groups')
      const arr = Array.isArray(d) ? d : (d.list ?? [])
      return arr
    },
  })

  return (
    <AdminPageContainer>
      <div>
        <AdminPageTitle className="flex items-center gap-2">
          <FolderTree className="h-6 w-6 text-primary" />
          {t('apiGroups.title')}
        </AdminPageTitle>
        <p className="page-subtitle">{t('apiGroups.subtitle')}</p>
      </div>

      <div className="rounded-lg bg-muted/30 px-4 py-2.5 text-body text-muted-foreground">
        API分组由API Key名称自动聚合生成,如需管理请前往API Key管理页面
      </div>

      {error ? (
        <ErrorState
          message="API 分组加载失败"
          hint={(error as Error).message}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {tc('loading')}
        </div>
      ) : !list?.length ? (
        <Empty title={t('apiGroups.noData')} variant="dense" />
      ) : (
        <DataTable columns={columns} data={list} rowKey={(g) => g.id} />
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
