// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Pencil, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { PERIOD_LABEL_KEY } from './helpers'
import { priceCentsToYuanText } from './price-unit'
import type { ApiPackage } from './types'
import { formatNumber } from '@/lib/date-utils'
import { useConfirm } from '@/hooks/use-confirm'

interface Props {
  list: ApiPackage[]
  isLoading: boolean
  onEdit: (p: ApiPackage) => void
  onDelete: (id: string) => void
}

export function ApiPackageTable({ list, isLoading, onEdit, onDelete }: Props) {
  const t = useTranslations('adminApiPackages')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: t('colName'),
      render: (p) => (
        <>
          {p.name}
          {p.description && <div className="text-label text-muted-foreground">{p.description}</div>}
        </>
      ),
    },
    {
      key: 'c2',
      title: t('colPrice'),
      render: (p) => <>{priceCentsToYuanText(p.price)}</>,
    },
    {
      key: 'c3',
      title: t('colQuota'),
      render: (p) => <>{formatNumber(p.quota)}</>,
    },
    {
      key: 'c4',
      title: t('colPeriod'),
      render: (p) => <>{t(PERIOD_LABEL_KEY[p.period])}</>,
    },
    {
      key: 'c5',
      title: t('colStatus'),
      render: (p) => (
        <>
          {p.status === 1 ? (
            <span className="inline-flex rounded bg-emerald-500/10 px-1.5 py-0.5 text-label text-emerald-600">
              {t('statusOn')}
            </span>
          ) : (
            <span className="inline-flex rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
              {t('statusOff')}
            </span>
          )}
        </>
      ),
    },
    {
      key: 'c6',
      title: t('colActions'),
      align: 'right',
      render: (p) => (
        <>
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" onClick={() => onEdit(p)}>
              <Pencil className="h-3.5 w-3.5" />
              {t('edit')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                void confirm({
                  title: t('confirmDelete'),
                  variant: 'destructive',
                }).then((ok) => {
                  if (ok) onDelete(p.id)
                })
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </>
      ),
    },
  ]

  return (
    <>
      <DataTable<(typeof list)[number]>
        columns={columns}
        data={list}
        rowKey={(p, index) => String(p.id ?? index)}
        loading={isLoading}
        emptyState={<>{t('noData')}</>}
        rowClassName="hover:bg-muted/30"
      />
      {ConfirmDialogRenderer}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
