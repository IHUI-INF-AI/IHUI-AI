// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { FileText } from 'lucide-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { ErrorState } from '@/components/common/ErrorState'
import { useTranslations } from 'next-intl'
import {
  Loading,
  Button,
  Label,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  Card,
  CardContent,
} from '@ihui/ui-react'
import { selectClass } from '@/lib/edu'
import type { Paper, Question } from './types'

interface Props {
  papers: Paper[]
  paperId: string
  setPaperId: (v: string) => void
  paper: Paper | undefined
  questions: Question[]
  startPending: boolean
  onStart: () => void
  error?: Error | null
  onRetry?: () => void
}

export function PaperSelectCard({
  papers,
  paperId,
  setPaperId,
  paper,
  questions,
  startPending,
  onStart,
  error,
  onRetry,
}: Props) {
  const t = useTranslations('admin.edu.answer.online')
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-4 p-3">
        <div className="space-y-2">
          <Label htmlFor="o-paper">{t('selectPaper')}</Label>
          <Select value={paperId} onValueChange={setPaperId}>
            <SelectTrigger className={selectClass} id="o-paper">
              <SelectValue placeholder={t('selectPublishedPaperPlaceholder')} />
            </SelectTrigger>
            <SelectContent>
              {papers.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {t('paperWithDuration', { title: p.title, duration: p.duration })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {error ? (
          <ErrorState
            dense
            message={t('loadFailed')}
            hint={toUserFriendlyMessage(error)}
            onRetry={onRetry}
            retryLabel={t('retry')}
          />
        ) : null}
        {paper && (
          <div className="grid grid-cols-2 min-[640px]:grid-cols-3 gap-3 rounded-md bg-muted-soft px-4 py-3 text-body">
            <div>
              <span className="text-muted-foreground">{t('totalScoreLabel')}</span>
              <b>{Number(paper.totalScore)}</b>
            </div>
            <div>
              <span className="text-muted-foreground">{t('durationLabel')}</span>
              <b>{t('minutesCount', { count: paper.duration })}</b>
            </div>
            <div>
              <span className="text-muted-foreground">{t('questionCountLabel')}</span>
              <b>{questions.length}</b>
            </div>
          </div>
        )}
        <Button onClick={onStart} disabled={!paperId || startPending || !!error || questions.length === 0}>
          {startPending ? (
            <Loading iconOnly size="md" className="h-4 w-4" />
          ) : (
            <FileText className="h-4 w-4" />
          )}
          {t('startAnswer')}
        </Button>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
