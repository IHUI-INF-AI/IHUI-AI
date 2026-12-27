// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { BarChart3, Clock } from 'lucide-react'

import {
  Loading,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { ErrorState } from '@/components/common/ErrorState'

import { durationFmt, scoreCls, type EvalRun, type EvalRunResult } from './eval-shared'

interface RunDetailDialogProps {
  run: EvalRun | null
  onClose: () => void
}

export function RunDetailDialog({ run, onClose }: RunDetailDialogProps) {
  const t = useTranslations('models')
  // 2026-10-15 登录态门:未登录不发注定 401 的详情查询(与页面级 useQuery 的 enabled: allow 同型)
  const { allow } = useAuthGate()
  const [detail, setDetail] = React.useState<EvalRun | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)

  React.useEffect(() => {
    if (!run || !allow) {
      setDetail(null)
      setLoadError(null)
      setLoading(false)
      return
    }
    let cancelled = false
    const fallback = t('eval.runs.messages.loadFailed')
    setLoading(true)
    setLoadError(null)
    fetchApi<EvalRun>(`/api/v1/ai/eval/runs/${run.id}`)
      .then((res) => {
        if (cancelled) return
        if (res.success && res.data) {
          setDetail(res.data)
          setLoadError(null)
        } else {
          setDetail(null)
          setLoadError(res.error ?? fallback)
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setDetail(null)
        setLoadError(toFriendlyOr(e, fallback))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [run, allow, reloadKey, t])

  return (
    <Dialog
      open={run !== null}
      onOpenChange={(v) => {
        if (!v) onClose()
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            {t('eval.runs.detail.title')}
          </DialogTitle>
        </DialogHeader>
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-body text-muted-foreground">
            <Loading iconOnly size="md" className="h-4 w-4" />
            {t('eval.runs.loading')}
          </div>
        ) : loadError ? (
          <ErrorState
            message={t('eval.runs.messages.loadFailed')}
            hint={loadError}
            onRetry={() => setReloadKey((k) => k + 1)}
            retryLabel="重试"
            dense
          />
        ) : detail ? (
          <div className="space-y-4">
            {/* summary */}
            <div className="rounded-lg bg-muted/30 p-3">
              <h4 className="mb-2 text-label font-medium text-muted-foreground">
                {t('eval.runs.detail.summary')}
              </h4>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-4">
                <div>
                  <p className="text-size-badge text-muted-foreground">
                    {t('eval.runs.detail.avgScore')}
                  </p>
                  <div className="mt-0.5 text-lg font-bold">
                    <Badge
                      variant="outline"
                      className={cn(
                        'h-auto border-transparent px-2 py-0.5 text-label font-medium hover:bg-transparent',
                        scoreCls(detail.avg_score),
                      )}
                    >
                      {(detail.avg_score * 100).toFixed(0)}%
                    </Badge>
                  </div>
                </div>
                <div>
                  <p className="text-size-badge text-muted-foreground">
                    {t('eval.runs.detail.totalDuration')}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-lg font-bold">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    {durationFmt(detail.total_duration_ms)}
                  </p>
                </div>
                <div>
                  <p className="text-size-badge text-muted-foreground">
                    {t('eval.runs.table.model')}
                  </p>
                  <p className="mt-0.5 text-body font-medium">{detail.model}</p>
                </div>
                <div>
                  <p className="text-size-badge text-muted-foreground">
                    {t('eval.runs.table.dataset')}
                  </p>
                  <p className="mt-0.5 text-body font-medium">{detail.dataset_name}</p>
                </div>
              </div>
            </div>

            {/* items */}
            <div>
              <h4 className="mb-2 text-label font-medium text-muted-foreground">
                {t('eval.runs.detail.items')} ({detail.results?.length ?? 0})
              </h4>
              <div className="max-h-80 space-y-2 overflow-y-auto">
                {(detail.results ?? []).length === 0 ? (
                  <p className="py-4 text-center text-label text-muted-foreground">
                    {t('eval.runs.empty')}
                  </p>
                ) : (
                  (detail.results ?? []).map((result: EvalRunResult, i: number) => (
                    <div key={i} className="rounded-lg p-3 text-label">
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="font-medium text-muted-foreground">
                          {t('eval.runs.detail.item', { index: i + 1 })}
                        </span>
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-size-badge font-medium ${scoreCls(result.score)}`}
                          >
                            {(result.score * 100).toFixed(0)}%
                          </span>
                          <span className="text-size-badge text-muted-foreground">
                            {durationFmt(result.duration_ms)}
                          </span>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <p>
                          <span className="text-muted-foreground">
                            {t('eval.runs.detail.input')}:
                          </span>{' '}
                          {result.input}
                        </p>
                        {result.expected_output && (
                          <p>
                            <span className="text-muted-foreground">
                              {t('eval.runs.detail.expectedOutput')}:
                            </span>{' '}
                            {result.expected_output}
                          </p>
                        )}
                        {result.actual_output && (
                          <p>
                            <span className="text-muted-foreground">
                              {t('eval.runs.detail.actualOutput')}:
                            </span>{' '}
                            {result.actual_output}
                          </p>
                        )}
                        {result.error && (
                          <p className="text-destructive">
                            <span className="text-muted-foreground">
                              {t('eval.runs.detail.error')}:
                            </span>{' '}
                            {result.error}
                          </p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="tertiary" size="sm" onClick={onClose}>
            {t('eval.runs.detail.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
