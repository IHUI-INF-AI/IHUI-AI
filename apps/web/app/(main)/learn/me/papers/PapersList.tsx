// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { FileText, Upload } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Loading, Badge, Card, CardContent } from '@ihui/ui-react'
import { cn } from '@/lib/utils'

import { STATUS_STYLE, statusKey } from './helpers'
import type { Paper } from './types'
import { formatDateOnly } from '@/lib/date-utils'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  list: Paper[]
  isLoading: boolean
  error: Error | null
  delPending: boolean
  onDelete: (paper: Paper) => void
  onRetry?: () => void
}

export function PapersList({ list, isLoading, error, delPending, onDelete, onRetry }: Props) {
  const t = useTranslations('papers')
  const tc = useTranslations('student')
  const tcom = useTranslations('common')

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {tc('loading')}
      </div>
    )
  }
  if (error) {
    return (
      <ErrorState
        message={toUserFriendlyMessage(error) || tcom('loadFailed')}
        onRetry={onRetry}
        retryLabel={tcom('retry')}
      />
    )
  }
  if (list.length === 0) {
    return <Empty icon={FileText} title={t('empty')} />
  }
  return (
    <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
      {list.map((paper) => (
        <Card key={paper.id} className="transition-colors hover:bg-accent">
          <CardContent className="min-[640px]:p-3 space-y-3 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <Badge
                variant="outline"
                className={cn(
                  'h-auto border-transparent hover:bg-transparent',
                  cn(
                    'inline-flex rounded-md px-2 py-0.5 text-label font-medium',
                    STATUS_STYLE[paper.status] ?? STATUS_STYLE[0],
                  ),
                )}
              >
                {t(statusKey(paper.status))}
              </Badge>
            </div>
            <h3 className="font-medium">{paper.paperTitle}</h3>
            <div className="space-y-1.5 text-label text-muted-foreground">
              {paper.paperUrl && (
                <a
                  href={paper.paperUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  <Upload className="h-3 w-3" />
                  {t('paperUrlField')}
                </a>
              )}
              {paper.createdAt && <p>{formatDateOnly(paper.createdAt)}</p>}
            </div>
            <div className="flex justify-end pt-1">
              <RowDeleteButton disabled={delPending} onClick={() => onDelete(paper)}>
                {t('delete')}
              </RowDeleteButton>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
