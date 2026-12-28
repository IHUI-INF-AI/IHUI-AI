// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { formatDate } from '@/lib/date-utils'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { AlertTriangle, CheckCircle2, Clock3, Rocket } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Badge } from '@ihui/ui-react'

interface DeployWindow {
  runId?: string | null
  phase?: string | null
  result?: string | null
  reason?: string | null
  head?: string | null
  startedAt?: string | null
  heartbeatAt?: string | null
  expectedEndAt?: string | null
  closedAt?: string | null
}

interface DeployPayload {
  generatedAt: string
  bootError: string | null
  deploy: {
    window: DeployWindow | null
    readError: string | null
    active: boolean
    phaseLabel: string | null
    result: string | null
    reason: string | null
    runId: string | null
    head: string | null
    startedAt: string | null
    heartbeatAt: string | null
    expectedEndAt: string | null
    closedAt: string | null
  }
  buildFail: { head?: string; ts?: string } | null
  buildFailError: string | null
  recentDeployEvents: { at: string; text: string; tone: 'ok' | 'warn' | 'bad' }[]
}

function fmtTime(v?: string | null): string {
  if (!v) return '—'
  const t = Date.parse(v)
  if (!Number.isFinite(t)) return v
  return formatDate(new Date(t))
}

function fmtHead(v?: string | null): string {
  return v ? v.slice(0, 8) : '—'
}

export function DeployProgressCard() {
  const t = useTranslations('admin.deployProgressCard')
  const resultText = (v?: string | null): string => {
    if (!v) return t('active')
    if (/done|success|ok|\u5b8c\u6210/i.test(v)) return t('success')
    if (/fail|error|\u5931\u8d25/i.test(v)) return t('failed')
    return v
  }
  const { data, error, isLoading } = useQuery({
    queryKey: ['admin', 'ops-wallboard', 'deploy'],
    queryFn: () => apiOrThrow<DeployPayload>('/api/admin/ops-wallboard/deploy'),
    refetchInterval: 30_000,
    staleTime: 15_000,
  })

  const d = data?.deploy
  const readFailed = !!error || (!!d?.readError && !d?.window)

  return (
    <section className="ui-lift wb-panel relative flex min-h-0 flex-col rounded-lg bg-card">
      <header className="flex shrink-0 items-center gap-2 px-3 pt-2 pb-1">
        {/* 豁免类别:彩色效果光 */}
        <span className="h-3 w-[3px] rounded-xs bg-info shadow-[0_0_8px_color-mix(in_srgb,var(--color-info)_80%,transparent)]" />
        <Rocket className="size-4 text-info-text/70" />
        <h2 className="wb-display text-size-body-sm font-semibold tracking-[0.18em] text-foreground uppercase">
          {t('title')}
        </h2>
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'ml-auto rounded-md px-2 py-0.5 text-label font-medium',
              readFailed
                ? 'bg-destructive/10 text-destructive'
                : d?.active
                  ? 'bg-info/10 text-info-text'
                  : 'bg-muted text-muted-foreground',
            ),
          )}
        >
          {readFailed ? t('unreadable') : d?.active ? t('active') : t('closed')}
        </Badge>
      </header>

      <div className="font-[weight:inherit] min-h-0 flex-1 overflow-auto p-3 pt-1 text-body">
        {isLoading ? (
          <p className="text-muted-foreground">{t('reading')}</p>
        ) : readFailed ? (
          <div className="flex items-start gap-2 text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-medium">{t('unreadableTitle')}</p>
              <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                {toFriendlyOr(error, d?.readError || t('noBackendFile'))}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {d?.active ? (
              <div className="space-y-2">
                <p className="text-base font-semibold text-foreground">
                  {d.phaseLabel || t('deployOngoing')}
                </p>
                <dl className="font-[weight:inherit] grid grid-cols-2 gap-x-4 gap-y-1 text-label">
                  <Row label={t('taskId')} value={d.runId ?? '—'} />
                  <Row label={t('targetCommit')} value={fmtHead(d.head)} />
                  <Row label={t('startTime')} value={fmtTime(d.startedAt)} />
                  <Row label={t('lastHeartbeat')} value={fmtTime(d.heartbeatAt)} />
                  <Row label={t('expectedEnd')} value={fmtTime(d.expectedEndAt)} />
                  <Row label={t('readTime')} value={fmtTime(data?.generatedAt)} />
                </dl>
              </div>
            ) : d?.window ? (
              <div className="flex items-start gap-2">
                {d.result && /fail|error|\u5931\u8d25/i.test(d.result) ? (
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
                ) : (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                )}
                <div className="min-w-0">
                  <p className="font-medium text-foreground">
                    {t('lastDeploy', { result: resultText(d.result) })}
                  </p>
                  <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                    {t('closedLine', {
                      head: fmtHead(d.head),
                      closedAt: fmtTime(d.closedAt),
                      runId: d.runId ?? '—',
                    })}
                  </p>
                  {d.reason ? (
                    <p className="font-[weight:inherit] mt-1 line-clamp-2 text-label text-muted-foreground">
                      {d.reason}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2 text-muted-foreground">
                <Clock3 className="mt-0.5 size-4 shrink-0" />
                <div>
                  <p className="font-medium text-foreground">{t('noWindow')}</p>
                  <p className="font-[weight:inherit] mt-1 text-label">{t('noWindowDesc')}</p>
                </div>
              </div>
            )}

            {data?.buildFail ? (
              <div className="font-[weight:inherit] rounded-md bg-destructive/5 px-2 py-1.5 text-label">
                <p className="font-medium text-destructive">{t('lastBuildFailed')}</p>
                <p className="mt-1 text-muted-foreground">
                  {fmtHead(data.buildFail.head)} · {fmtTime(data.buildFail.ts)}
                </p>
              </div>
            ) : null}

            {data?.recentDeployEvents?.length ? (
              <div>
                <p className="mb-1 text-label font-medium text-muted-foreground">
                  {t('recentEvents')}
                </p>
                <ul className="space-y-1">
                  {data.recentDeployEvents.slice(-8).map((ev, i) => (
                    <li
                      key={`${ev.at}-${i}`}
                      className="font-[weight:inherit] flex gap-2 text-label"
                    >
                      <span
                        className={cn(
                          'mt-1.5 size-1.5 shrink-0 rounded-xs',
                          ev.tone === 'bad'
                            ? 'bg-destructive'
                            : ev.tone === 'warn'
                              ? 'bg-warning'
                              : 'bg-success',
                        )}
                      />
                      <span className="w-[8.5rem] shrink-0 truncate text-muted-foreground">
                        {fmtTime(ev.at)}
                      </span>
                      <span className="min-w-0 break-words text-foreground/90">{ev.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </section>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate text-foreground/90">{value}</dd>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
