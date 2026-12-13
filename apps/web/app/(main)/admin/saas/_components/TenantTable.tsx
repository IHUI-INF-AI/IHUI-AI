// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * P1-2.2: 租户表格
 */
import { useTranslations, useLocale } from 'next-intl'
import Link from 'next/link'
import { Database, Eye, Pause, Play, Trash2 } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'

import { StateBadge } from './StateBadge'
import { ContainerStatusCell } from './ContainerStatusCell'
import type { Tenant } from '../types'
import { AdminTable } from '@/components/common'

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

  if (tenants.length === 0) {
    return (
      <div className="rounded-lg border border-dashed py-8 text-center text-body text-muted-foreground">
        {t('empty')}
      </div>
    )
  }

  return (
    <div className="table-shell">
      <AdminTable className="w-full text-body" dir={isRtl ? 'rtl' : 'ltr'}>
        <thead className="bg-muted/40 text-label uppercase text-muted-foreground">
          <tr>
            <th className="px-4 py-2.5 font-medium">{t('table.slug')}</th>
            <th className="px-4 py-2.5 font-medium">{t('table.domain')}</th>
            <th className="px-4 py-2.5 font-medium">{t('table.state')}</th>
            <th className="px-4 py-2.5 font-medium">{t('table.containers')}</th>
            <th className="px-4 py-2.5 font-medium">{t('table.memory')}</th>
            <th className="px-4 py-2.5 font-medium">{t('table.cpu')}</th>
            <th className="px-4 py-2.5 font-medium">{t('table.stateChangedAt')}</th>
            <th className="px-4 py-2.5 text-right font-medium">{t('table.actions')}</th>
          </tr>
        </thead>
        <tbody>
          {tenants.map((tn) => {
            const p = pending[tn.slug] ?? null
            return (
              <tr key={tn.slug} className="hover:bg-muted/20">
                <td className="px-4 py-2.5 font-mono font-medium">{tn.slug}</td>
                <td className="px-4 py-2.5 text-muted-foreground">
                  {tn.domain === '-' ? '—' : tn.domain}
                </td>
                <td className="px-4 py-2.5">
                  <StateBadge state={tn.state} />
                </td>
                <td className="px-4 py-2.5">
                  <ContainerStatusCell running={tn.containersRunning} total={tn.containersTotal} />
                </td>
                <td className="px-4 py-2.5 text-muted-foreground">{tn.memory}</td>
                <td className="px-4 py-2.5 text-muted-foreground">{tn.cpu}</td>
                <td className="px-4 py-2.5 text-muted-foreground">
                  {tn.stateChangedAt ? dateFmt.format(new Date(tn.stateChangedAt)) : '—'}
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center justify-end gap-1">
                    <Tooltip content={t('action.detail')}>
                      <Button size="icon" variant="ghost" asChild aria-label={t('action.detail')}>
                        <Link href={`/admin/saas/${encodeURIComponent(tn.slug)}`}>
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
                        <Link href={`/admin/saas/${encodeURIComponent(tn.slug)}/backups`}>
                          <Database className="h-4 w-4" />
                        </Link>
                      </Button>
                    </Tooltip>
                    <Tooltip content={t('action.destroy')}>
                      <span className="inline-flex">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={t('action.destroy')}
                          disabled={p !== null}
                          onClick={() => onDelete(tn)}
                          className="text-rose-500 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </span>
                    </Tooltip>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </AdminTable>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
