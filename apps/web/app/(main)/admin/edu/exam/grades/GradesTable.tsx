// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import { ClipboardList, CheckCircle2 } from 'lucide-react'
import { formatDateTime } from '@/lib/format'
import { Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { ErrorState } from '@/components/common/ErrorState'
import type { MarkRecord } from './types'

interface Props {
  records: MarkRecord[]
  isLoading: boolean
  error: unknown
  onGrade: (id: string) => void
  onRetry: () => void
}

export function GradesTable({ records, isLoading, error, onGrade, onRetry }: Props) {
  const t = useTranslations('admin.edu.exam.grades')
  const columns: Column<(typeof records)[number]>[] = [
    {
      key: 'c1',
      title: t('colUser'),
      render: (r) => <>{r.nickname ?? r.userId.slice(0, 8)}</>,
    },
    {
      key: 'c2',
      title: t('colPaper'),
      render: (r) => <>{r.paperTitle ?? r.paperId.slice(0, 8)}</>,
    },
    {
      key: 'c3',
      title: t('colScore'),
      render: (r) => <>{Number(r.score)}</>,
    },
    {
      key: 'c4',
      title: t('colSubmittedAt'),
      render: (r) => <>{formatDateTime(r.submittedAt) || '-'}</>,
    },
    {
      key: 'c5',
      title: t('colActions'),
      align: 'right',
      render: (r) => (
        <>
          <Tooltip content={t('grade')}>
            <Button variant="ghost" size="sm" onClick={() => onGrade(r.id)}>
              <CheckCircle2 className="h-4 w-4" />
              {t('grade')}
            </Button>
          </Tooltip>
        </>
      ),
    },
  ]

  return (
    <DataTable<(typeof records)[number]>
      columns={columns}
      data={records}
      rowKey={(r, index) => String(r.id ?? index)}
      loading={isLoading}
      emptyState={
        error ? (
          <ErrorState
            dense
            message={t('loadFailed')}
            hint={toUserFriendlyMessage(error)}
            onRetry={onRetry}
            retryLabel={t('retry')}
          />
        ) : records.length === 0 ? (
          <>
            <ClipboardList className="empty-state-icon" />
            {t('noData')}
          </>
        ) : null
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}