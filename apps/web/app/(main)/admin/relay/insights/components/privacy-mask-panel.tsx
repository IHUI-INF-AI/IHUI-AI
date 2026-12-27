// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Loader2, ShieldCheck, ShieldOff } from 'lucide-react'
import { Button, Card, CardContent, Textarea } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'

interface PrivacyStatus {
  enabled: boolean
  builtinModel: { enabled: boolean; version: string; featureKinds: string[]; threshold: number }
  externalLocalModel: { configured: boolean; model?: string; urlHost?: string; error?: string }
  policy: {
    defaultAction: string
    actions: Record<string, string>
    customRuleTags: string[]
    neverLiteralCount: number
    neverRegexCount: number
  } | null
  policyError?: string
}

interface PreviewResult {
  masked: string
  hits: number
  distinct: number
  kinds: string[]
  warnings: number
  blocked: boolean
  blockedLabels: string[]
  warnedLabels: string[]
  roundTripOk: boolean
}

const STATUS_KEY = ['admin', 'relay', 'privacy-status'] as const
const STATUS_PATH = '/api/admin/relay/privacy-status'
const PREVIEW_PATH = '/api/admin/relay/privacy-preview'

const ACTION_KEY: Record<string, string> = {
  mask: 'actionMask',
  warn: 'actionWarn',
  block: 'actionBlock',
}

export function PrivacyMaskPanel() {
  const t = useTranslations('admin.relayPrivacyMask')
  const actionLabel = (v: string) => (ACTION_KEY[v] ? t(ACTION_KEY[v]) : v)
  const [sample, setSample] = React.useState(t('sampleDefault'))
  const [preview, setPreview] = React.useState<PreviewResult | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [err, setErr] = React.useState('')

  const q = useQuery({
    queryKey: STATUS_KEY,
    queryFn: async () => {
      const r = await fetchApi<PrivacyStatus>(STATUS_PATH)
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  const runPreview = async () => {
    setBusy(true)
    setErr('')
    try {
      const r = await fetchApi<PreviewResult>(PREVIEW_PATH, {
        method: 'POST',
        body: JSON.stringify({ text: sample }),
      })
      if (!r.success) throw apiFailureToError(r)
      setPreview(r.data)
    } catch (e) {
      setErr(toFriendlyOr(e, t('loadFailed')))
    } finally {
      setBusy(false)
    }
  }

  const s = q.data
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-body font-medium">
            {s?.enabled ? (
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden />
            ) : (
              <ShieldOff className="h-4 w-4 text-muted-foreground" aria-hidden />
            )}
            {t('title')}
            <span
              className={
                s?.enabled
                  ? 'rounded bg-emerald-500/10 px-2 py-0.5 text-label text-emerald-600 dark:text-emerald-400'
                  : 'rounded bg-muted px-2 py-0.5 text-label text-muted-foreground'
              }
            >
              {q.isLoading ? t('loading') : s?.enabled ? t('enabled') : t('disabled')}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void q.refetch()}
            disabled={q.isFetching}
          >
            {t('refreshStatus')}
          </Button>
        </div>

        {q.error ? (
          <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
        ) : s ? (
          <div className="grid gap-2 text-label md:grid-cols-2">
            <div className="rounded-xs bg-muted/40 p-2">
              <div className="font-medium">{t('builtinTitle')}</div>
              <div className="text-muted-foreground">
                {t(s.builtinModel.enabled ? 'enabledState' : 'disabledState')} ·{' '}
                {s.builtinModel.version} · {t('threshold', { threshold: s.builtinModel.threshold })}
              </div>
              <div className="text-muted-foreground">
                {t('coverage', { kinds: s.builtinModel.featureKinds.join(' / ') || '—' })}
              </div>
            </div>
            <div className="rounded-xs bg-muted/40 p-2">
              <div className="font-medium">{t('externalTitle')}</div>
              <div className="text-muted-foreground">
                {s.externalLocalModel.configured
                  ? `${s.externalLocalModel.model ?? t('configuredDefault')} @ ${s.externalLocalModel.urlHost ?? t('unknownHost')}`
                  : t('notConfigured')}
              </div>
              {s.externalLocalModel.error ? (
                <div className="text-destructive">
                  {t('configError', { error: s.externalLocalModel.error })}
                </div>
              ) : null}
            </div>
            <div className="rounded-xs bg-muted/40 p-2 md:col-span-2">
              <div className="font-medium">{t('policyTitle')}</div>
              {s.policy ? (
                <div className="text-muted-foreground">
                  {t('policySummary', {
                    action: actionLabel(s.policy.defaultAction),
                    rules: s.policy.customRuleTags.length,
                    literals: s.policy.neverLiteralCount,
                    regexes: s.policy.neverRegexCount,
                  })}
                  <div className="mt-1 break-all">
                    {t('categoryActions', {
                      actions: Object.entries(s.policy.actions)
                        .map(([k, v]) => `${k}=${actionLabel(v)}`)
                        .join(t('listSep')),
                    })}
                  </div>
                </div>
              ) : (
                <div className="text-destructive">
                  {t('policyLoadFailed', { error: s.policyError ?? t('unknownError') })}
                </div>
              )}
            </div>
          </div>
        ) : null}

        <div className="space-y-2">
          <div className="text-label font-medium">{t('tryTitle')}</div>
          <Textarea
            value={sample}
            onChange={(e) => setSample(e.target.value)}
            rows={3}
            maxLength={20000}
            aria-label={t('sampleAria')}
            className="w-full rounded-md bg-background p-2 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => void runPreview()} disabled={busy || !sample.trim()}>
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
              {t('tryBtn')}
            </Button>
            {err ? <span className="text-label text-destructive">{err}</span> : null}
          </div>
          {preview ? (
            <div className="space-y-1 rounded-md bg-muted/40 p-2 text-label">
              <div className="font-medium">
                {t('resultHead', {
                  hits: preview.hits,
                  distinct: preview.distinct,
                  kinds: preview.kinds.join(t('enumSep')) || t('none'),
                })}
                {preview.blocked
                  ? t('resultBlocked', { labels: preview.blockedLabels.join(t('enumSep')) })
                  : ''}
                {preview.warnings > 0 ? t('resultWarnings', { count: preview.warnings }) : ''}
                {preview.roundTripOk ? t('resultRoundTripOk') : t('resultRoundTripBad')}
              </div>
              <pre className="overflow-auto whitespace-pre-wrap break-all rounded-xs bg-background p-2 text-label">
                {preview.masked || t('emptyMasked')}
              </pre>
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
