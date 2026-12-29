// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管评测效能卡（2026-12-30 立，数据源 GET /api/master/eval/summary）。
 *
 * 展示最近一次 100 条真服务回归的通过率、通过数、平均耗时与跑完时间；
 * 还没跑过写「还没跑过评测」，读不到写读不到，不拿 0 冒充。解析与换算复用
 * `@ihui/shared/master/eval-summary`，与 RN 共享屏同一口径。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Gauge } from 'lucide-react'

import { fetchApi } from '@ihui/api-client'
import {
  formatMasterEvalPercent,
  formatMasterEvalSeconds,
  parseMasterEvalSummaryPayload,
  type MasterEvalSummaryPayload,
} from '@ihui/shared/master/eval-summary'
import { cn } from '@/lib/utils'

type EvalState =
  | { phase: 'loading' }
  | { phase: 'unavailable' }
  | { phase: 'ready'; payload: MasterEvalSummaryPayload }

function formatEndedAt(iso: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function MasterEvalSummaryCard({ className }: { className?: string }) {
  const t = useTranslations('masterEval')
  const [state, setState] = React.useState<EvalState>({ phase: 'loading' })

  React.useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const body = await fetchApi<unknown>('/api/master/eval/summary?limit=5', {
          credentials: 'include',
          timeoutMs: 15_000,
        })
        if (!alive) return
        const payload = body.success ? parseMasterEvalSummaryPayload(body.data) : null
        setState(payload ? { phase: 'ready', payload } : { phase: 'unavailable' })
      } catch {
        if (alive) setState({ phase: 'unavailable' })
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  const latest = state.phase === 'ready' ? state.payload.latest : null
  const seconds = latest ? formatMasterEvalSeconds(latest.avgDurationMs) : ''
  const endedAt = latest ? formatEndedAt(latest.endedAt) : ''

  return (
    <section
      className={cn('mx-3 mb-2 shrink-0 rounded-lg bg-master-soft px-3 py-2', className)}
      data-testid="master-eval-summary-card"
      aria-label={t('title')}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-size-caption text-master-ink-muted">
          <Gauge className="h-3 w-3" aria-hidden />
          {t('title')}
        </span>
        {latest ? (
          <span className="text-size-caption font-medium tabular-nums text-master-ink">
            {t('passRate', { rate: formatMasterEvalPercent(latest.passRate) })}
          </span>
        ) : null}
      </div>
      {state.phase === 'loading' ? (
        <p className="mt-1 text-size-badge text-master-ink-subtle">{t('loading')}</p>
      ) : null}
      {state.phase === 'unavailable' ? (
        <p className="mt-1 text-size-badge text-master-ink-subtle">{t('unavailable')}</p>
      ) : null}
      {state.phase === 'ready' && !latest ? (
        <p className="mt-1 text-size-badge text-master-ink-subtle">{t('empty')}</p>
      ) : null}
      {latest ? (
        <div className="mt-1 space-y-0.5">
          <p className="text-size-badge tabular-nums text-master-ink-muted">
            {t('score', { passed: latest.passed, total: latest.total })}
            {seconds ? ` · ${t('avgDuration', { seconds })}` : ''}
          </p>
          <p className="text-size-badge text-master-ink-faint">
            {endedAt ? t('endedAt', { time: endedAt }) : ''}
            {latest.infraErrors
              ? `${endedAt ? ' · ' : ''}${t('infraErrors', { count: latest.infraErrors })}`
              : ''}
          </p>
        </div>
      ) : null}
    </section>
  )
}
