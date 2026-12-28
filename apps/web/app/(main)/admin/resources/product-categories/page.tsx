// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ChevronLeft, ChevronRight, Package } from 'lucide-react'
import { Loading, Badge, Button } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ErrorState } from '@/components/common/ErrorState'

// 2026-07-25 P2 治理:resource_products.pid 自引用列 + GET /api/admin/resources/products/tree
// 该页面为产品树形分类只读视图(完整 CRUD 在 /admin/resources/products)
interface ProductTreeNode {
  id: string
  name: string
  price: string
  resourceId: string
  pid: string | null
  sort: number
  status: number
  isPublished: boolean
  children: ProductTreeNode[]
}

interface TreeData {
  tree: ProductTreeNode[]
  total: number
}

async function fetchTree(): Promise<TreeData> {
  const r = await fetchApi<TreeData>('/api/admin/resources/products/tree')
  return unwrapApiResult(r)
}

function TreeRow({ node, depth }: { node: ProductTreeNode; depth: number }) {
  const t = useTranslations('admin.resources')
  const [open, setOpen] = React.useState(true)
  const hasChildren = node.children.length > 0
  return (
    <>
      <div
        className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-muted/40"
        style={{ paddingLeft: `${12 + depth * 20}px` }}
      >
        {hasChildren ? (
          <Button
            variant="bare"
            size="icon-3xs"
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="text-muted-foreground hover:bg-muted"
            aria-label={open ? 'collapse' : 'expand'}
          >
            {open ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </Button>
        ) : (
          <span className="inline-block h-5 w-5" />
        )}
        <Package className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="flex-1 truncate text-body font-medium">{node.name}</span>
        <span className="text-body tabular-nums text-muted-foreground">¥{Number(node.price)}</span>
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
              node.isPublished
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                : 'bg-muted text-muted-foreground',
            ),
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              node.isPublished ? 'bg-emerald-500' : 'bg-muted-foreground',
            )}
          />
          {node.isPublished ? t('published') : t('unpublished')}
        </Badge>
        <span className="w-8 text-right text-label tabular-nums text-muted-foreground">
          {node.sort}
        </span>
      </div>
      {hasChildren &&
        open &&
        node.children.map((child) => <TreeRow key={child.id} node={child} depth={depth + 1} />)}
    </>
  )
}

export default function AdminProductCategoriesPage() {
  const t = useTranslations('admin.resources')
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'resources', 'products', 'tree'],
    queryFn: fetchTree,
  })

  const tree = data?.tree ?? []
  const total = data?.total ?? 0

  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AdminPageHeading title={t('categoryTreeTitle')} subtitle={t('categoryTreeSubtitle')} />
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/resources">
            <ChevronLeft className="h-4 w-4" />
            {t('backToResources')}
          </Link>
        </Button>
      </div>

      <div className="rounded-lg bg-card px-4 py-2.5 text-body text-muted-foreground">
        {t('total', { total })}
      </div>

      <div className="rounded-lg bg-card">
        {isLoading ? (
          <div className="empty-state">
            <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
            {t('loading')}
          </div>
        ) : error ? (
          <ErrorState
            dense
            message={t('categoryTreeLoadFailed')}
            hint={toUserFriendlyMessage(error)}
            onRetry={() => void refetch()}
          />
        ) : tree.length === 0 ? (
          <div className="empty-state">
            <Package className="empty-state-icon" />
            {t('noData')}
          </div>
        ) : (
          <div className="space-y-0.5 p-2">
            {tree.map((node) => (
              <TreeRow key={node.id} node={node} depth={0} />
            ))}
          </div>
        )}
      </div>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
