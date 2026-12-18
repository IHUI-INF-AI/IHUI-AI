// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Trash2, Copy, Power } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { copyText } from './helpers'
import type { ApiApp } from './types'

interface Props {
  apps: ApiApp[]
  isLoading: boolean
  locale: string
  togglePending: boolean
  onToggle: (a: ApiApp) => void
  onDelete: (a: ApiApp) => void
}

export function ApiAppTable({ apps, isLoading, locale, togglePending, onToggle, onDelete }: Props) {
  const t = useTranslations('adminApiApps')
  const columns: Column<(typeof apps)[number]>[] = [
    {
      key: 'c1',
      title: t('colName'),
      render: (a) => <>{a.name}</>,
    },
    {
      key: 'c2',
      title: t('colAppId'),
      render: (a) => (
        <>
          <div className="flex items-center gap-1">
            <span className="font-mono text-label">{a.appId}</span>
            <Button
              size="icon-3xs"
              aria-label="复制"

              onClick={() => copyText(a.appId)}
              variant="icon-muted"
            >
              <Copy />
            </Button>
          </div>
        </>
      ),
    },
    {
      key: 'c3',
      title: t('colPermissions'),
      render: (a) => (
        <>
          <div className="flex flex-wrap gap-1">
            {(a.permissions ?? []).map((p) => (
              <span key={p} className="rounded bg-muted px-1.5 py-0.5 text-label">
                {p}
              </span>
            ))}
          </div>
        </>
      ),
    },
    {
      key: 'c4',
      title: t('colStatus'),
      render: (a) => (
        <>
          {a.status === 1 ? (
            <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-label text-emerald-600">
              {t('statusOn')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
              {t('statusOff')}
            </span>
          )}
        </>
      ),
    },
    {
      key: 'c5',
      title: t('colCreatedAt'),
      render: (a) => <>{new Intl.DateTimeFormat(locale).format(new Date(a.createdAt))}</>,
    },
    {
      key: 'c6',
      title: t('colActions'),
      align: 'right',
      render: (a) => (
        <>
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" onClick={() => onToggle(a)} disabled={togglePending}>
              <Power className="h-3.5 w-3.5" />
              {a.status === 1 ? t('toggleOff') : t('toggleOn')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onDelete(a)}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </>
      ),
    },
  ]

  return (
    <DataTable<(typeof apps)[number]>
      columns={columns}
      data={apps}
      rowKey={(a, index) => String(a.id ?? index)}
      loading={isLoading}
      emptyState={<>{t('noData')}</>}
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
