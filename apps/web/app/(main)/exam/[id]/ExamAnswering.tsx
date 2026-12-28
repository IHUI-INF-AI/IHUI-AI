// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import { Clock } from 'lucide-react'

import { Loading, Button, Card, CardContent, CardHeader, CardTitle, Textarea } from '@ihui/ui-react'
import { cn } from '@/lib/utils'

import { mmss } from './helpers'
import type { PaperDetail } from './types'

interface Props {
  paper: PaperDetail
  answers: Record<string, string | string[]>
  leftSec: number
  isPending: boolean
  isError: boolean
  error: unknown
  onAnswer: (qid: string, val: string | string[]) => void
  onToggleMulti: (qid: string, key: string) => void
  onSubmit: () => void
}

export function ExamAnswering({
  paper,
  answers,
  leftSec,
  isPending,
  isError,
  error,
  onAnswer,
  onToggleMulti,
  onSubmit,
}: Props) {
  const t = useTranslations('exam')

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-3xl space-y-4">
      <div className="sticky top-0 z-sticky flex items-center justify-between rounded-md bg-background px-4 py-2">
        <span className="text-body font-medium">{paper.title}</span>
        <span
          className={cn(
            'flex items-center gap-1 section-title-sm',
            leftSec < 60 ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          <Clock className="h-4 w-4" />
          {mmss(Math.max(0, leftSec))}
        </span>
      </div>

      {paper.questions.map((q, i) => (
        <Card key={q.id}>
          <CardHeader className="p-3 pb-2">
            <CardTitle className="flex items-start justify-between gap-2 text-body font-medium">
              <span className="min-w-0 break-words">
                <span className="text-muted-foreground">{i + 1}.</span> {q.title}
              </span>
              <span className="ml-2 shrink-0 whitespace-nowrap text-label font-normal text-muted-foreground tabular-nums">
                ({q.score})
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="min-[640px]:p-3 space-y-2 p-3 pt-0 text-body">
            {q.type === 'multiple' ? (
              (q.options ?? []).map((o) => (
                <label
                  key={o.key}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-accent"
                >
                  <input
                    type="checkbox"
                    checked={((answers[q.id] as string[]) ?? []).includes(o.key)}
                    onChange={() => onToggleMulti(q.id, o.key)}
                    className="h-4 w-4"
                  />
                  <span>
                    {o.key}. {o.text}
                  </span>
                </label>
              ))
            ) : q.type === 'subjective' || q.type === 'fill' ? (
              <Textarea
                value={(answers[q.id] as string) ?? ''}
                onChange={(e) => onAnswer(q.id, e.target.value)}
                rows={3}
                className="flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              />
            ) : (
              (q.options ?? []).map((o) => (
                <label
                  key={o.key}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-accent"
                >
                  <input
                    type="radio"
                    name={q.id}
                    checked={answers[q.id] === o.key}
                    onChange={() => onAnswer(q.id, o.key)}
                    className="h-4 w-4"
                  />
                  <span>
                    {o.key}. {o.text}
                  </span>
                </label>
              ))
            )}
          </CardContent>
        </Card>
      ))}

      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={onSubmit} disabled={isPending}>
          {isPending && <Loading iconOnly size="md" className="h-4 w-4" />}
          {t('submit')}
        </Button>
        {leftSec === 0 && <span className="text-label text-destructive">{t('timeUp')}</span>}
        {isError && (
          <span className="text-label text-destructive">{toUserFriendlyMessage(error)}</span>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
