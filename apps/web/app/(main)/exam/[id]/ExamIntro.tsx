// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowLeft, Clock, FileText, Play, Trophy } from 'lucide-react'

import { Button, Card, CardContent } from '@ihui/ui-react'
import { PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import type { PaperDetail } from './types'

interface Props {
  paper: PaperDetail
  isPending: boolean
  isError: boolean
  error: unknown
  onStart: () => void
}

/** 试卷介绍（Web 原生版，2026-12-20 收口）。 */
export function ExamIntro({ paper, isPending, isError, error, onStart }: Props) {
  const t = useTranslations('exam')
  const router = useRouter()

  return (
    <PageShell backFallbackHref="/exam" className="mx-auto w-full max-w-3xl space-y-5">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/exam">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t('back')}
          </Link>
        </Button>
      </div>

      <header className="space-y-1">
        <p className="text-label font-medium uppercase tracking-wide text-muted-foreground">
          {t('title')}
        </p>
        <h1 className="text-display font-semibold tracking-tight">{paper.title}</h1>
      </header>

      <Card>
        <CardContent className="grid gap-3 p-4 min-[640px]:grid-cols-3 min-[640px]:p-5">
          <div className="flex items-center gap-3 rounded-xl bg-muted-soft p-3">
            <FileText className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            <div>
              <p className="text-label text-muted-foreground">{t('questionCountLabel')}</p>
              <p className="text-title font-semibold">{paper.questions.length}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-muted-soft p-3">
            <Trophy className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            <div>
              <p className="text-label text-muted-foreground">
                {t('totalScore', { score: paper.totalScore })}
              </p>
              <p className="text-title font-semibold">{paper.totalScore}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-muted-soft p-3">
            <Clock className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            <div>
              <p className="text-label text-muted-foreground">
                {t('duration', { minutes: paper.duration })}
              </p>
              <p className="text-title font-semibold">{paper.duration}m</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {isError ? (
        <ErrorState message={toUserFriendlyMessage(error) ?? ''} onRetry={onStart} />
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button disabled={isPending} onClick={onStart}>
          <Play className="h-4 w-4" aria-hidden="true" />
          {t('startExam')}
        </Button>
        <Button variant="outline" onClick={() => router.push('/exam')}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('back')}
        </Button>
      </div>
    </PageShell>
  )
}