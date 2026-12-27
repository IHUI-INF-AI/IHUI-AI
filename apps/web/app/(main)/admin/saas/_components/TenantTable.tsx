// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * P1-2.2: 租户表格
 */
import { Eye } from '@/components/icons/lucide-safe'
import { useTranslations, useLocale } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import Link from 'next/link'
import { Database, Pause, Play } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'

import { StateBadge } from './StateBadge'
import { ContainerStatusCell } from './ContainerStatusCell'
import type { Tenant } from '../types'
import { DataTable, type Column } from '@/components/data/DataTable'

type PendingMap = { [slug: string]: 'pause' | 'resume' | 'backup' | 'delete' | null }

interface TenantTableProps {
  tenants: Tenant[]
  dateFmt: Intl.DateTimeFormat
  pending: PendingMap
  onPause: (t: Tenant) => void
  onResume: (t: Tenant) => void
  onDelete: (t: Tenant) => void
}

export function TenantTable({
  tenants,
  dateFmt,
  pending,
  onPause,
  onResume,
  onDelete,
}: TenantTableProps) {
  const t = useTranslations('admin.saas')
  const locale = useLocale()
  const isRtl = locale === 'ar' || locale === 'he'

  const columns: Column<Tenant>[] = [
    {
      key: 'slug',
      title: t('table.slug'),
      render: (tn) => <span className="font-mono font-medium">{tn.slug}</span>,
    },
    {
      key: 'domain',
      title: t('table.domain'),
      render: (tn) => (
        <span className="text-muted-foreground">{tn.domain === '-' ? '—' : tn.domain}</span>
      ),
    },
    { key: 'state', title: t('table.state'), render: (tn) => <StateBadge state={tn.state} /> },
    {
      key: 'containers',
      title: t('table.containers'),
      render: (tn) => (
        <ContainerStatusCell running={tn.containersRunning} total={tn.containersTotal} />
      ),
    },
    {
      key: 'memory',
      title: t('table.memory'),
      render: (tn) => <span className="text-muted-foreground">{tn.memory}</span>,
    },
    {
      key: 'cpu',
      title: t('table.cpu'),
      render: (tn) => <span className="text-muted-foreground">{tn.cpu}</span>,
    },
    {
      key: 'stateChangedAt',
      title: t('table.stateChangedAt'),
      render: (tn) => (
        <span className="text-muted-foreground">
          {tn.stateChangedAt ? dateFmt.format(new Date(tn.stateChangedAt)) : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('table.actions'),
      align: 'right',
      render: (tn) => {
        const p = pending[tn.slug] ?? null
        return (
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('action.detail')}>
              <Button size="icon" variant="ghost" asChild aria-label={t('action.detail')}>
                <Link href={'/admin/saas/' + encodeURIComponent(tn.slug)}>
                  <Eye className="h-4 w-4" />
                </Link>
              </Button>
            </Tooltip>
            {tn.state === 'paused' ? (
              <Tooltip content={t('action.resume')}>
                <span className="inline-flex">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={t('action.resume')}
                    disabled={p !== null}
                    onClick={() => onResume(tn)}
                  >
                    <Play className="h-4 w-4" />
                  </Button>
                </span>
              </Tooltip>
            ) : (
              <Tooltip content={t('action.pause')}>
                <span className="inline-flex">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={t('action.pause')}
                    disabled={p !== null || !tn.exists}
                    onClick={() => onPause(tn)}
                  >
                    <Pause className="h-4 w-4" />
                  </Button>
                </span>
              </Tooltip>
            )}
            <Tooltip content={t('action.backup')}>
              <Button size="icon" variant="ghost" asChild aria-label={t('action.backup')}>
                <Link href={'/admin/saas/' + encodeURIComponent(tn.slug) + '/backups'}>
                  <Database className="h-4 w-4" />
                </Link>
              </Button>
            </Tooltip>
            <Tooltip content={t('action.destroy')}>
              <span className="inline-flex">
                <RowDeleteButton
                  size="icon"
                  variant="ghost"
                  aria-label={t('action.destroy')}
                  disabled={p !== null}
                  onClick={() => onDelete(tn)}
                  className="text-rose-500 hover:text-rose-600"
                  tone="default"
                  iconClassName="h-4 w-4"
                />
              </span>
            </Tooltip>
          </div>
        )
      },
    },
  ]

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'}>
      <DataTable
        columns={columns}
        data={tenants}
        rowKey={(tn) => tn.slug}
        emptyState={t('empty')}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
