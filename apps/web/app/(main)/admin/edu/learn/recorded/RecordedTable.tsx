// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Image from 'next/image'
import { Edit, Trash2, FileStack } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button, Checkbox } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { HasPermi } from '@/components/auth/HasPermi'
import { Tooltip } from '@/components/feedback'
import { PERM, badgeCls, LEVEL_KEY, AUDIT_KEY } from './helpers'
import type { Video } from './types'

const COLSPAN = 14

interface Props {
  rows: Video[]
  isLoading: boolean
  error: Error | null
  ids: string[]
  allChecked: boolean
  onToggleAll: () => void
  onToggleOne: (id: string) => void
  onEdit: (r: Video) => void
  onDelete: (r: Video) => void
  deletePending: boolean
}

export function RecordedTable({
  rows,
  isLoading,
  error,
  ids,
  allChecked,
  onToggleAll,
  onToggleOne,
  onEdit,
  onDelete,
  deletePending,
}: Props) {
  const t = useTranslations('admin.edu.learn.recorded')
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: '<Checkbox checked={allChecked} onCheckedChange={onToggleAll} />',
      render: (r) => (
        <>
          <Checkbox checked={ids.includes(r.id)} onCheckedChange={() => onToggleOne(r.id)} />
        </>
      ),
    },
    {
      key: 'c2',
      title: t('colId'),
      render: (r) => <>{r.id}</>,
    },
    {
      key: 'c3',
      title: t('colCourseId'),
      render: (r) => <>{r.courseId ?? '-'}</>,
    },
    {
      key: 'c4',
      title: t('colCover'),
      render: (r) => (
        <>
          {r.binding ? (
            <Image
              src={r.binding}
              alt=""
              width={40}
              height={40}
              className="h-10 w-10 rounded object-cover"
            />
          ) : (
            '-'
          )}
        </>
      ),
    },
    {
      key: 'c5',
      title: t('colTitle'),
      render: (r) => <>{r.title}</>,
    },
    {
      key: 'c6',
      title: t('colLecturer'),
      render: (r) => <>{r.lecturer ?? '-'}</>,
    },
    {
      key: 'c7',
      title: t('colDuration'),
      render: (r) => <>{r.duration ?? '-'}</>,
    },
    {
      key: 'c8',
      title: t('colPay'),
      render: (r) => (
        <>
          <span className={badgeCls(r.isPay === 1)}>
            {r.isPay === 1 ? t('payPaid') : t('payFree')}
          </span>
        </>
      ),
    },
    {
      key: 'c9',
      title: t('colAmount'),
      render: (r) => <>{r.amount ?? '-'}</>,
    },
    {
      key: 'c10',
      title: t('colLabel'),
      render: (r) => <>{r.label ?? '-'}</>,
    },
    {
      key: 'c11',
      title: t('colLevel'),
      render: (r) => (
        <>
          <span className={badgeCls(r.status === 2)}>
            {t(LEVEL_KEY[r.status ?? 0] ?? 'level.unknown')}
          </span>
        </>
      ),
    },
    {
      key: 'c12',
      title: t('colAudit'),
      render: (r) => (
        <>
          <span className={badgeCls(r.auditStatus === 4)}>
            {t(AUDIT_KEY[r.auditStatus ?? 0] ?? 'audit.unknown')}
          </span>
        </>
      ),
    },
    {
      key: 'c13',
      title: t('colCreator'),
      render: (r) => <>{r.nickname ?? r.creator ?? '-'}</>,
    },
    {
      key: 'c14',
      title: t('colActions'),
      align: 'right',
      render: (r) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <HasPermi code={`${PERM}edit`}>
              <Tooltip content={t('edit')}>
                <Button variant="ghost" size="sm" onClick={() => onEdit(r)}>
                  <Edit className="h-4 w-4" />
                </Button>
              </Tooltip>
            </HasPermi>
            <HasPermi code={`${PERM}remove`}>
              <Tooltip content={t('delete')}>
                <span className="inline-flex">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(r)}
                    className="text-destructive hover:text-destructive"
                    disabled={deletePending}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </span>
              </Tooltip>
            </HasPermi>
          </div>
        </>
      ),
    },
  ]

  return (
    <DataTable<(typeof rows)[number]>
      columns={columns}
      data={rows}
      rowKey={(r, index) => String(r.id ?? index)}
      loading={isLoading}
      errorState={error ? error.message : undefined}
      emptyState={
        <>
          <FileStack className="empty-state-icon" />
          {t('noData')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
