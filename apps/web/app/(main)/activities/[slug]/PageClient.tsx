// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { formatDateTimeYmdHm } from '@/lib/format'

import { useParams, useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { ArrowLeft, Calendar, Users, Check, X, Sparkles } from 'lucide-react'
import Image from 'next/image'

import { apiOrThrow } from '@/lib/api'
import { Loading, Button, StatusPill } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'

type Status = 'upcoming' | 'active' | 'ended'

interface Activity {
  id: string
  slug: string
  title: string
  description: string
  banner?: string
  startAt: string
  endAt: string
  status: string
  joined?: boolean
  rules?: Record<string, unknown>
  participantCount?: number
}

function computeStatus(status: string, startAt: string, endAt: string): Status {
  if (status === 'ended') return 'ended'
  const now = Date.now()
  const start = new Date(startAt).getTime()
  const end = new Date(endAt).getTime()
  if (now < start) return 'upcoming'
  if (now > end) return 'ended'
  return 'active'
}

const STATUS_STYLE: Record<Status, string> = {
  upcoming: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  active: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  ended: 'bg-muted text-muted-foreground',
}

/** i18n 静态映射表 — 用于消除 `t(`status.${var}`)` 动态拼接 */
const STATUS_KEY: Record<Status, string> = {
  upcoming: 'status.upcoming',
  active: 'status.active',
  ended: 'status.ended',
}

export default function ActivityDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const router = useRouter()
  const t = useTranslations('activities')
  const tc = useTranslations('common')
  const tGate = useTranslations('chatHistory')
  const locale = useLocale()
  const qc = useQueryClient()
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['activities', slug],
    queryFn: () =>
      apiOrThrow<{ activity: Activity }>(`/api/activities/${slug}`).then((d) => d.activity),
  })

  const joinMut = useMutation({
    // 报名端点是 POST /activities/:id/join(promotions.ts:277);
    // 原实现 POST /activities/:id 落到的只有 GET/PATCH/DELETE ⇒ 必 404,"立即报名"永远失败。
    mutationFn: (id: string) => apiOrThrow(`/api/activities/${id}/join`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['activities', slug] }),
  })
  const leaveMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`/api/activities/${id}/join`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['activities', slug] }),
  })

  const fmt = (v?: string) => formatDateTimeYmdHm(v, locale)

  if (isLoading)
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )

  if (error || !data)
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 px-4">
        <Button
          variant="bare"
          size="auto"
          type="button"
          onClick={() => router.push('/activities')}
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </Button>
        <ErrorState
          message={error ? tc('loadFailed') : t('notFound')}
          hint={toFriendlyOr(error, '')}
          onRetry={error ? () => void refetch() : undefined}
          retryLabel={tc('retry')}
        />
      </div>
    )

  const a = data
  const computedStatus = computeStatus(a.status, a.startAt, a.endAt)
  const ended = computedStatus === 'ended'
  const mut = a.joined ? leaveMut : joinMut

  return (
    <div className="py-4 mx-auto w-full max-w-4xl space-y-4 px-4">
      <Button
        variant="bare"
        size="auto"
        type="button"
        onClick={() => router.push('/activities')}
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Button>

      <div className="overflow-hidden rounded-lg bg-card">
        {a.banner ? (
          <div className="relative h-48 w-full min-[640px]:h-64">
            <Image src={a.banner} alt={a.title} fill className="object-cover" />
          </div>
        ) : (
          <div className="flex h-48 w-full items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5 min-[640px]:h-64">
            <Sparkles className="h-12 w-12 text-primary/40" />
          </div>
        )}
      </div>

      <div className="space-y-4 rounded-lg bg-card p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title">{a.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-body text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {fmt(a.startAt)} - {fmt(a.endAt)}
              </span>
              {typeof a.participantCount === 'number' && (
                <span className="inline-flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  {t('participants', { count: a.participantCount })}
                </span>
              )}
            </div>
          </div>
          <StatusPill
            className={cn(
              'shrink-0 rounded-md px-2.5 py-0.5 text-label font-medium',
              STATUS_STYLE[computedStatus],
            )}
          >
            {t(STATUS_KEY[computedStatus] ?? 'status.unknown')}
          </StatusPill>
        </div>

        {a.description && (
          <div>
            <h2 className="mb-1.5 section-title-sm text-muted-foreground">
              {t('descriptionLabel')}
            </h2>
            <p className="whitespace-pre-line text-body leading-relaxed">{a.description}</p>
          </div>
        )}

        {a.rules && Object.keys(a.rules).length > 0 && (
          <div>
            <h2 className="mb-1.5 section-title-sm text-muted-foreground">{t('rulesLabel')}</h2>
            <pre className="overflow-x-auto rounded-md border border-line-container bg-muted/30 p-3 text-label leading-relaxed">
              {JSON.stringify(a.rules, null, 2)}
            </pre>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!ready ? (
          <div className="empty-state-center">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {tc('loading')}
          </div>
        ) : !allow ? (
          <AuthGatePrompt message={tGate('loginRequired')} />
        ) : (
          <Button
            variant={a.joined ? 'outline' : 'default'}
            onClick={() => mut.mutate(a.id)}
            disabled={mut.isPending || ended}
          >
            {mut.isPending ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : a.joined ? (
              <X className="h-4 w-4" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            {a.joined ? t('leave') : t('join')}
          </Button>
        )}
        {ended && <span className="text-label text-muted-foreground">{t('endedHint')}</span>}
      </div>

      {(joinMut.isError || leaveMut.isError) && (
        <div className="text-label text-destructive">{t('actionFailed')}</div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
