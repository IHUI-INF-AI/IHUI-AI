// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Loader2, Lock, Copy, Check } from 'lucide-react'
import { useTranslations, useLocale } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { DataTable } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import type { Permission } from './types'

interface Props {
  grouped: [string, Permission[]][]
  isLoading: boolean
  isError: boolean
  copiedId: string | null
  onCopy: (p: Permission) => void
}

export function PermissionsList({ grouped, isLoading, isError, copiedId, onCopy }: Props) {
  const t = useTranslations('admin.permissions')
  const locale = useLocale()
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })

  if (isError) {
    return (
      <div className="rounded-lg border border-stroke-danger-soft bg-destructive/5 p-3 text-body text-destructive">
        {t('noData')}
      </div>
    )
  }
  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t('loading')}
      </div>
    )
  }
  if (grouped.length === 0) {
    return (
      <div className="rounded-lg border border-stroke-default border-dashed py-8 text-center text-body text-muted-foreground">
        <Lock className="empty-state-icon" />
        {t('noData')}
      </div>
    )
  }
  return (
    <div className="space-y-4">
      {grouped.map(([resource, list]) => (
        <section key={resource} className="overflow-hidden rounded-lg border border-stroke-default">
          <header className="flex items-center gap-2 bg-muted/40 px-4 py-2">
            <Lock className="h-4 w-4 text-muted-foreground" />
            <span className="section-title-sm">{resource}</span>
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
              {t('count', { count: list.length })}
            </span>
          </header>
          <DataTable<Permission>
            columns={[
              {
                key: 'c1',
                title: t('name'),
                render: (p) => <span className="font-medium">{p.displayName}</span>,
              },
              {
                key: 'c2',
                title: t('code'),
                render: (p) => (
                  <Tooltip content={t('copyCode')}>
                    <Button
                      variant="bare"
                      type="button"
                      onClick={() => onCopy(p)}
                      className="h-auto group inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 font-mono text-label transition-colors hover:bg-muted/70"
                    >
                      <code>{p.name}</code>
                      {copiedId === p.id ? (
                        <Check className="h-3 w-3 text-emerald-500" />
                      ) : (
                        <Copy className="h-3 w-3 text-muted-foreground group-hover:text-foreground" />
                      )}
                    </Button>
                  </Tooltip>
                ),
              },
              {
                key: 'c3',
                title: t('action'),
                render: (p) => (
                  <span className="inline-flex rounded bg-primary/10 px-1.5 py-0.5 text-label font-medium text-primary">
                    {p.action}
                  </span>
                ),
              },
              {
                key: 'c4',
                title: t('description'),
                render: (p) => <>{p.description || '-'}</>,
              },
              {
                key: 'c5',
                title: t('createdAt'),
                render: (p) => <>{dateFmt.format(new Date(p.createdAt))}</>,
              },
            ]}
            data={list}
            rowKey={(p) => p.id}
            rowClassName="hover:bg-muted/20"
          />
        </section>
      ))}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
