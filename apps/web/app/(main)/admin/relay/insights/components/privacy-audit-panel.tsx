'use client'

import { useQuery } from '@tanstack/react-query'
import { ScrollText } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'

interface PrivacyAuditData {
  generatedAt: string
  windowDays: number
  summary: {
    maskedCalls: number
    totalHits: number
    totalDistinct: number
    warnedCalls: number
    blockedCalls: number
  }
  kinds: Array<{ kind: string; calls: number }>
  recent: Array<{
    id: string
    createdAt: string
    model: string
    providerCode: string | null
    status: string
    httpStatus: number | null
    protocol: string | null
    hits: number
    distinct: number
    kinds: string[]
    warned: boolean
    blocked: boolean
  }>
}

const AUDIT_KEY = ['admin', 'relay', 'privacy-audit'] as const
const AUDIT_PATH = '/api/admin/relay/privacy-audit?days=30&limit=20'
const TIME_FMT = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

function formatTime(value: string): string {
  const t = new Date(value)
  return Number.isNaN(t.getTime()) ? value : TIME_FMT.format(t)
}

export function PrivacyAuditPanel() {
  const t = useTranslations('admin.privacyAuditPanel')
  const q = useQuery({
    queryKey: AUDIT_KEY,
    queryFn: async () => {
      const r = await fetchApi<PrivacyAuditData>(AUDIT_PATH)
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  const d = q.data
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-body font-medium">
            <ScrollText className="h-4 w-4 text-muted-foreground" aria-hidden />
            {t('title')}
            <span className="rounded bg-muted px-2 py-0.5 text-label text-muted-foreground">
              {q.isLoading ? t('loading') : t('windowDays', { days: d?.windowDays ?? 30 })}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void q.refetch()}
            disabled={q.isFetching}
          >
            {t('refresh')}
          </Button>
        </div>

        {q.error ? (
          <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
        ) : null}
        {d ? (
          <>
            <div className="grid gap-2 text-label sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-xs bg-muted-soft p-2">
                <div className="text-muted-foreground">{t('maskedCalls')}</div>
                <div className="text-body font-medium">{d.summary.maskedCalls}</div>
              </div>
              <div className="rounded-xs bg-muted-soft p-2">
                <div className="text-muted-foreground">{t('totalHits')}</div>
                <div className="text-body font-medium">{d.summary.totalHits}</div>
              </div>
              <div className="rounded-xs bg-muted-soft p-2">
                <div className="text-muted-foreground">{t('placeholders')}</div>
                <div className="text-body font-medium">{d.summary.totalDistinct}</div>
              </div>
              <div className="rounded-xs bg-muted-soft p-2">
                <div className="text-muted-foreground">{t('warnedCalls')}</div>
                <div className="text-body font-medium">{d.summary.warnedCalls}</div>
              </div>
              <div className="rounded-xs bg-muted-soft p-2">
                <div className="text-muted-foreground">{t('blockedCalls')}</div>
                <div className="text-body font-medium">{d.summary.blockedCalls}</div>
              </div>
            </div>

            {d.kinds.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 text-label">
                {d.kinds.map((k) => (
                  <span key={k.kind} className="rounded bg-muted px-2 py-0.5 text-muted-foreground">
                    {k.kind} · {k.calls}
                  </span>
                ))}
              </div>
            ) : null}

            {d.recent.length === 0 ? (
              <p className="text-label text-muted-foreground">
                {t('empty', { days: d.windowDays })}
              </p>
            ) : (
              <div className="space-y-1.5">
                <div className="text-label font-medium">{t('recentTitle')}</div>
                <div className="space-y-1.5">
                  {d.recent.map((row) => (
                    <div
                      key={row.id}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xs bg-muted-soft px-2 py-1.5 text-label"
                    >
                      <span className="text-muted-foreground">{formatTime(row.createdAt)}</span>
                      <span className="font-medium">{row.model || t('unknownModel')}</span>
                      {row.providerCode ? <span>{row.providerCode}</span> : null}
                      {row.protocol ? (
                        <span className="text-muted-foreground">{row.protocol}</span>
                      ) : null}
                      <span>
                        {t('hitSummary', { hits: row.hits, distinct: row.distinct })}
                      </span>
                      <span className="text-muted-foreground">{row.kinds.join(' / ') || '—'}</span>
                      {row.warned ? (
                        <span className="text-amber-600 dark:text-amber-400">{t('warned')}</span>
                      ) : null}
                      {row.blocked ? <span className="text-destructive">{t('blocked')}</span> : null}
                      <span className="text-muted-foreground">
                        {row.status}
                        {row.httpStatus ? ` · HTTP ${row.httpStatus}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}