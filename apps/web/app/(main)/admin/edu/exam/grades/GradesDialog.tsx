// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useTranslations } from 'next-intl'
import { Save } from 'lucide-react'
import {
  Loading,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Button,
  Input,
  Label,
} from '@ihui/ui-react'
import { selectClass } from '@/lib/edu'
import { cn } from '@/lib/utils'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { ErrorState } from '@/components/common/ErrorState'
import { formatAnswerText } from './helpers'
import type { AnswerItem, Question } from './types'

interface Props {
  open: boolean
  subjectiveQs: Question[]
  answers: AnswerItem[]
  grades: Record<string, string>
  setGrades: (g: Record<string, string>) => void
  err: string | null
  onClearErr: () => void
  loading: boolean
  error: unknown
  onRetry: () => void
  pending: boolean
  onClose: () => void
  onSubmit: () => void
}

export function GradesDialog({
  open,
  subjectiveQs,
  answers,
  grades,
  setGrades,
  err,
  onClearErr,
  loading,
  error,
  onRetry,
  pending,
  onClose,
  onSubmit,
}: Props) {
  const t = useTranslations('admin.edu.exam.grades')
  const answerMap = new Map(answers.map((a) => [a.questionId, a.answer]))
  const cannotSubmit = pending || loading || !!error || subjectiveQs.length === 0
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o && !pending) onClose()
      }}
    >
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('dialogTitle')}</DialogTitle>
        </DialogHeader>
        {err && <div className="form-error">{err}</div>}
        {loading ? (
          <div role="status" className="flex items-center justify-center gap-2 py-6 text-body text-muted-foreground">
            <Loading iconOnly size="md" className="h-4 w-4" />
            {t('loading')}
          </div>
        ) : error ? (
          <ErrorState
            dense
            message={t('detailLoadFailed')}
            hint={toUserFriendlyMessage(error)}
            onRetry={onRetry}
            retryLabel={t('retry')}
          />
        ) : subjectiveQs.length === 0 ? (
          <div className="py-6 text-center text-body text-muted-foreground">
            {t('noSubjective')}
          </div>
        ) : (
          <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
            {subjectiveQs.map((q, idx) => {
              const answerText = formatAnswerText(answerMap.get(q.id))
              return (
                <div key={q.id} className="rounded-md p-3">
                  <div className="text-label text-muted-foreground">
                    {t('subjectiveInfo', { index: idx + 1, score: Number(q.score) })}
                  </div>
                  <div className="mt-1 text-body font-medium">{q.title}</div>
                  <div className="mt-2 rounded-md bg-muted-soft p-2 text-body">
                    <div className="text-label text-muted-foreground">{t('studentAnswer')}</div>
                    <div className="mt-1 whitespace-pre-wrap break-words">
                      {answerText || t('noAnswer')}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <Label htmlFor={`g-${q.id}`} className="text-label">
                      {t('fieldScore')}
                    </Label>
                    <Input
                      id={`g-${q.id}`}
                      type="number"
                      min="0"
                      max={Number(q.score)}
                      step="0.5"
                      className={cn(selectClass, 'h-8 max-w-[120px]')}
                      value={grades[q.id] ?? ''}
                      onChange={(e) => {
                        onClearErr()
                        setGrades({ ...grades, [q.id]: e.target.value })
                      }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="tertiary" onClick={onClose} disabled={pending}>
            {t('cancel')}
          </Button>
          <Button onClick={onSubmit} disabled={cannotSubmit}>
            {pending && <Loading iconOnly size="md" className="h-4 w-4" />}
            <Save className="h-4 w-4" />
            {t('submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}