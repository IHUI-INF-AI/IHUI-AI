// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import Link from 'next/link'
import Image from 'next/image'
import { Edit, Trash2, BookOpen, Video, CreditCard } from 'lucide-react'
import { HasPermi } from '@/components/auth/HasPermi'
import { Button, Checkbox } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { TruncatedText } from '@/components/common'
import { useTranslations } from 'next-intl'
import { PERM, badgeCls, STAGE_KEY, AUDIT_KEY } from './helpers'
import type { Course } from './types'

interface Props {
  rows: Course[]
  isLoading: boolean
  error: Error | null
  ids: string[]
  allChecked: boolean
  onToggleAll: () => void
  onToggleOne: (id: string) => void
  onEdit: (r: Course) => void
  onDelete: (r: Course) => void
  deletePending: boolean
}

export function CourseTable({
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
  const t = useTranslations('admin.edu.course.index')
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: <Checkbox checked={allChecked} onCheckedChange={onToggleAll} />,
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
      title: t('colTitle'),
      render: (r) => <>{r.title}</>,
    },
    {
      key: 'c4',
      title: t('colSubtitle'),
      render: (r) => <>{r.subtitle ?? '-'}</>,
    },
    {
      key: 'c5',
      title: t('colContent'),
      render: (r) => (
        <>
          <TruncatedText
            value={r.content ?? '-'}
            className="max-w-[120px] text-label text-muted-foreground"
          />
        </>
      ),
    },
    {
      key: 'c6',
      title: t('colRemark'),
      render: (r) => (
        <>
          <TruncatedText
            value={r.remark ?? '-'}
            className="max-w-[120px] text-label text-muted-foreground"
          />
        </>
      ),
    },
    {
      key: 'c7',
      title: t('colRemarkFile'),
      render: (r) => <>{r.remarkFile ?? '-'}</>,
    },
    {
      key: 'c8',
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
      key: 'c9',
      title: t('colStage'),
      render: (r) => (
        <>
          <span className={badgeCls(r.stage === 2)}>
            {t(STAGE_KEY[r.stage ?? 0] ?? 'stage.unknown')}
          </span>
        </>
      ),
    },
    {
      key: 'c10',
      title: t('colLabel'),
      render: (r) => <>{r.label ?? '-'}</>,
    },
    {
      key: 'c11',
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
      key: 'c12',
      title: t('colCreator'),
      render: (r) => <>{r.nickname ?? r.creator ?? '-'}</>,
    },
    {
      key: 'c13',
      title: t('colActions'),
      align: 'right',
      render: (r) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <HasPermi code={`${PERM}edit`}>
              <Tooltip content={t('editTitle')}>
                <Button variant="ghost" size="sm" onClick={() => onEdit(r)}>
                  <Edit className="h-4 w-4" />
                </Button>
              </Tooltip>
            </HasPermi>
            <HasPermi code={`${PERM}remove`}>
              <Tooltip content={t('deleteTitle')}>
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
            <Tooltip content={t('videoManageTitle')}>
              <Button asChild variant="ghost" size="sm">
                <Link
                  href={`/admin/edu/learn/recorded?courseId=${r.id}`}
                  aria-label={t('videoManageTitle')}
                >
                  <Video className="h-4 w-4" />
                </Link>
              </Button>
            </Tooltip>
            <Tooltip content={t('priceManageTitle')}>
              <Button asChild variant="ghost" size="sm">
                <Link
                  href={`/admin/edu/course/pay?courseId=${r.id}`}
                  aria-label={t('priceManageTitle')}
                >
                  <CreditCard className="h-4 w-4" />
                </Link>
              </Button>
            </Tooltip>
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
          <BookOpen className="empty-state-icon" />
          {t('emptyCourses')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
