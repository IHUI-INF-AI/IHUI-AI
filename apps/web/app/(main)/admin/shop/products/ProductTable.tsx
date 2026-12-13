// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Image from 'next/image'
import { Pencil, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { HasPermi } from '@/components/auth/HasPermi'
import { Tooltip } from '@/components/feedback'
import { DataTable, type Column } from '@/components/data'
import { toArrayImages } from './helpers'
import type { Product } from './types'

interface Props {
  list: Product[]
  isLoading: boolean
  togglePending: boolean
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onToggle: (p: Product) => void
  onEdit: (p: Product) => void
  onDelete: (p: Product) => void
}

export function ProductTable({
  list,
  isLoading,
  togglePending,
  page,
  pageSize,
  total,
  onPageChange,
  onToggle,
  onEdit,
  onDelete,
}: Props) {
  const t = useTranslations('admin.shop')

  const columns: Column<Product>[] = [
    {
      key: 'name',
      title: t('products.table.product'),
      render: (p) => <span className="font-medium">{p.name}</span>,
    },
    {
      key: 'category',
      title: t('products.table.category'),
      render: (p) => (
        <span className="rounded bg-muted px-1.5 py-0.5 text-label">{p.category || '-'}</span>
      ),
    },
    {
      key: 'price',
      title: t('products.table.price'),
      render: (p) => `¥${(p.price / 100).toFixed(2)}`,
    },
    { key: 'stock', title: t('products.table.stock'), render: (p) => p.stock },
    {
      key: 'sales',
      title: t('products.table.sales'),
      render: (p) => p.sales ?? 0,
    },
    {
      key: 'type',
      title: t('products.table.type'),
      render: (p) => p.type || '-',
    },
    {
      key: 'denomination',
      title: t('products.table.denomination'),
      render: (p) => p.denomination || '-',
    },
    {
      key: 'denominationVip',
      title: t('products.table.denominationVip'),
      render: (p) => p.denominationVip || '-',
    },
    {
      key: 'denominationOperate',
      title: t('products.table.denominationOperate'),
      render: (p) => p.denominationOperate || '-',
    },
    {
      key: 'images',
      title: t('products.table.images'),
      render: (p) => {
        const imgs = toArrayImages(p.images)
        if (imgs.length === 0) {
          return <span className="text-label text-muted-foreground">-</span>
        }
        return (
          <div className="flex gap-1">
            {imgs.slice(0, 3).map((src, i) => (
              <Image
                key={i}
                src={src}
                alt=""
                width={32}
                height={32}
                className="h-8 w-8 rounded object-cover"
                onError={(e) => {
                  ;(e.currentTarget as HTMLImageElement).style.display = 'none'
                }}
              />
            ))}
            {imgs.length > 3 && (
              <span className="text-label text-muted-foreground">+{imgs.length - 3}</span>
            )}
          </div>
        )
      },
    },
    {
      key: 'status',
      title: t('products.table.status'),
      render: (p) => (
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label',
            p.status === 'online'
              ? 'bg-emerald-500/10 text-emerald-600'
              : 'bg-muted text-muted-foreground',
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              p.status === 'online' ? 'bg-emerald-500' : 'bg-muted-foreground',
            )}
          />
          {p.status === 'online' ? t('products.status.online') : t('products.status.offline')}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('products.table.action'),
      align: 'right',
      render: (p) => (
        <div className="flex flex-nowrap justify-end gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onToggle(p)}
            disabled={togglePending}
            className="shrink-0 whitespace-nowrap"
          >
            {p.status === 'online' ? t('products.toggleOffline') : t('products.toggleOnline')}
          </Button>
          <HasPermi code="ai:zhs_product:edit">
            <Tooltip content={t('products.editTooltip')}>
              <Button size="sm" variant="ghost" onClick={() => onEdit(p)} className="shrink-0">
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            </Tooltip>
          </HasPermi>
          <HasPermi code="ai:zhs_product:remove">
            <Tooltip content={t('products.deleteTooltip')}>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onDelete(p)}
                className="shrink-0 text-destructive hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </Tooltip>
          </HasPermi>
        </div>
      ),
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={list}
      rowKey={(p) => p.id}
      loading={isLoading}
      emptyState={<div className="py-3">{t('products.noData')}</div>}
      pagination={{ page, pageSize, total }}
      onPageChange={onPageChange}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
