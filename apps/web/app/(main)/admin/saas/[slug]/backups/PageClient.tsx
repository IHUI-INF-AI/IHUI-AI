// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * P1-2.2b: 备份管理页 - 列表 + 恢复 + 删除
 * 路径: /admin/saas/[slug]/backups
 */
'use client'

import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, Database, Download, History, RefreshCw } from 'lucide-react'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { CenteredText } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { formatBytes } from '@/lib/format'

import { ConfirmActionDialog } from '../../_components/ConfirmActionDialog'
import { useBackupsQuery } from '@/hooks/use-saas-tenants'
import {
  useBackupTenant,
  useDeleteBackup,
  useRestoreTenant,
} from '@/hooks/use-saas-tenant-mutations'
import type { Backup } from '../../types'
import { createDateFormatter } from '@/lib/date-format'

type ConfirmAction = { type: 'create' | 'restore' | 'delete'; backup?: Backup } | null

export default function TenantBackupsPage() {
  const t = useTranslations('admin.saas.backups')
  const locale = useLocale()
  const params = useParams<{ slug: string }>()
  const slug = params?.slug ?? ''

  const { data, isLoading, error } = useBackupsQuery(slug)
  const createMut = useBackupTenant()
  const restoreMut = useRestoreTenant()
  const deleteMut = useDeleteBackup()

  const [pending, setPending] = React.useState<'create' | 'restore' | 'delete' | null>(null)
  const [confirmAction, setConfirmAction] = React.useState<ConfirmAction>(null)

  const dateFmt = createDateFormatter(locale, 'yearMonthDayTimeSeconds')

  const backups = data ?? []
  const totalSizeKb = backups.reduce((sum, b) => sum + b.sizeKb, 0)
  const totalSizeLabel = formatSize(totalSizeKb)
  const latest = backups[0] // 已按时间倒序

  const handleConfirm = () => {
    if (!confirmAction) return
    const { type, backup } = confirmAction
    setPending(type)
    if (type === 'create') {
      createMut.mutate(slug, { onSettled: () => setPending(null) })
    } else if (type === 'restore' && backup) {
      restoreMut.mutate(
        { slug, body: { timestamp: backup.timestamp } },
        { onSettled: () => setPending(null) },
      )
    } else if (type === 'delete' && backup) {
      deleteMut.mutate({ slug, timestamp: backup.timestamp }, { onSettled: () => setPending(null) })
    }
    setConfirmAction(null)
  }

  const dialogProps = React.useMemo(() => {
    if (!confirmAction) return null
    if (confirmAction.type === 'create') {
      return {
        title: t('createTitle', { slug }),
        description: t('createHint', { slug }),
        variant: 'default' as const,
      }
    }
    if (confirmAction.type === 'restore' && confirmAction.backup) {
      return {
        title: t('restoreTitle', { timestamp: confirmAction.backup.timestamp }),
        description: t('restoreHint', { timestamp: confirmAction.backup.timestamp }),
        variant: 'default' as const,
        requireInput: confirmAction.backup.timestamp,
        requireInputHint: t('restoreInputHint', { timestamp: confirmAction.backup.timestamp }),
      }
    }
    if (confirmAction.type === 'delete' && confirmAction.backup) {
      return {
        title: t('deleteTitle', { timestamp: confirmAction.backup.timestamp }),
        description: t('deleteHint', { timestamp: confirmAction.backup.timestamp }),
        variant: 'destructive' as const,
        requireInput: confirmAction.backup.timestamp,
        requireInputHint: t('deleteInputHint', { timestamp: confirmAction.backup.timestamp }),
      }
    }
    return null
  }, [confirmAction, t, slug])

  const columns: Column<Backup>[] = [
    {
      key: 'timestamp',
      title: t('table.timestamp'),
      render: (b) => <span className="font-mono">{b.timestamp}</span>,
    },
    {
      key: 'size',
      title: t('table.size'),
      render: (b) => <span className="text-muted-foreground">{b.size}</span>,
    },
    {
      key: 'fileCount',
      title: t('table.files'),
      render: (b) => <span className="text-muted-foreground">{b.fileCount}</span>,
    },
    {
      key: 'mtime',
      title: t('table.createdAt'),
      render: (b) => (
        <span className="text-muted-foreground">{dateFmt.format(new Date(b.mtime))}</span>
      ),
    },
    {
      key: 'age',
      title: t('table.age'),
      render: (b) => (
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <History className="h-3 w-3" />
          {b.age}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('table.actions'),
      align: 'right',
      render: (b) => (
        <div className="flex items-center justify-end gap-1">
          <Tooltip content={t('restore')}>
            <span className="inline-flex">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfirmAction({ type: 'restore', backup: b })}
                disabled={pending !== null}
                aria-label={t('restore')}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </span>
          </Tooltip>
          <Tooltip content={t('delete')}>
            <span className="inline-flex">
              <RowDeleteButton
                size="sm"
                variant="ghost"
                className="text-rose-500 hover:text-rose-600"
                onClick={() => setConfirmAction({ type: 'delete', backup: b })}
                disabled={pending !== null}
                aria-label={t('delete')}
                tone="default"
                iconClassName="h-4 w-4"
              />
            </span>
          </Tooltip>
          <Tooltip content={t('download')}>
            <Button size="sm" variant="ghost" asChild aria-label={t('download')}>
              <a
                href={`/api/admin-saas/customers/${encodeURIComponent(
                  b.timestamp,
                )}/backups/${encodeURIComponent(b.timestamp)}/download`}
                onClick={(e) => e.preventDefault()}
              >
                <Download className="h-4 w-4" />
              </a>
            </Button>
          </Tooltip>
        </div>
      ),
    },
  ]

  return (
    <>
      <div className="space-y-4">
        <BackBar />

        {/* 顶部标题 + 创建按钮 */}
        <header className="flex flex-wrap items-start justify-between gap-4">
          <AdminPageHeading
            title={
              <>
                <Database className="h-6 w-6 text-primary" />
                <CenteredText>{t('title', { slug })}</CenteredText>
              </>
            }
            subtitle={t('subtitle')}
            subtitleClassName="mt-1 text-label text-muted-foreground"
            titleClassName="flex items-center gap-2"
          />
          <Button
            size="sm"
            onClick={() => setConfirmAction({ type: 'create' })}
            disabled={pending !== null}
          >
            <Database className="h-4 w-4" />
            <CenteredText>{t('createNow')}</CenteredText>
          </Button>
        </header>

        {/* 统计卡片 */}
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-3">
          <StatCard label={t('stats.total')} value={String(backups.length)} />
          <StatCard
            label={t('stats.totalSize')}
            value={totalSizeLabel}
            hint={
              backups.length > 0
                ? t('stats.avg', { size: formatSize(Math.round(totalSizeKb / backups.length)) })
                : undefined
            }
          />
          <StatCard
            label={t('stats.latest')}
            value={latest ? dateFmt.format(new Date(latest.mtime)) : '—'}
            hint={latest ? latest.age : t('stats.empty')}
          />
        </div>

        {/* 备份列表 */}
        <Card>
          <CardHeader>
            <CardTitle>{t('listTitle')}</CardTitle>
          </CardHeader>
          <CardContent>
            <DataTable<Backup>
              columns={columns}
              data={backups}
              rowKey={(b) => b.timestamp}
              loading={isLoading}
              errorState={
                error ? (
                  <span className="block rounded-lg bg-rose-500/10 px-4 py-3">{error.message}</span>
                ) : undefined
              }
              emptyState={t('empty')}
            />
          </CardContent>
        </Card>
      </div>

      {dialogProps ? (
        <ConfirmActionDialog
          open={!!confirmAction}
          onOpenChange={(v: boolean) => !v && setConfirmAction(null)}
          title={dialogProps.title}
          description={dialogProps.description}
          variant={dialogProps.variant}
          requireInput={dialogProps.requireInput}
          requireInputHint={dialogProps.requireInputHint}
          confirmText={
            confirmAction?.type === 'create'
              ? t('createNow')
              : confirmAction?.type === 'restore'
                ? t('restore')
                : t('delete')
          }
          onConfirm={handleConfirm}
          pending={pending !== null}
        />
      ) : null}
    </>
  )
}

function BackBar() {
  const t = useTranslations('admin.saas')
  const params = useParams<{ slug: string }>()
  const slug = params?.slug ?? ''
  return (
    <div>
      {/* back-label-exempt: 箭头位已是矢量 ArrowLeft,文字是标签 until 2026-12-31 */}
      <Button variant="ghost" size="sm" asChild className="-ml-2">
        <Link href={`/admin/saas/${encodeURIComponent(slug)}`}>
          <ArrowLeft className="h-4 w-4" />
          <CenteredText>{t('detail.back')}</CenteredText>
        </Link>
      </Button>
    </div>
  )
}

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-label font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-heading font-semibold">{value}</div>
        {hint ? <p className="mt-1 text-label text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  )
}

function formatSize(kb: number): string {
  if (kb === 0) return '0 KB'
  const digits = kb < 1024 * 1024 ? 1 : 2
  return formatBytes(kb * 1024, { digits })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
