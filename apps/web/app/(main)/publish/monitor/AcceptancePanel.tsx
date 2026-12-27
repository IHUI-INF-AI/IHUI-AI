// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 发布能力验收矩阵 — 把"有适配器 / 登录有效 / 真实发过"分开显示。
 * 数据源: GET /api/publish/acceptance(ai-service 只读矩阵)。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { RefreshCw, ShieldCheck, ShieldAlert, KeyRound, ScanLine } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { Loading, Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'

interface AcceptanceItem {
  platform: string
  platformName: string
  status: string
  publishReadiness: string
  nextAction: string
  adapter: {
    missingFields: string[]
    needsBrowser: boolean
    webFallback?: boolean
    webProbeError?: string | null
    lastFailure?: string | null
  }
  accounts: { active: number; verifyMessage: string | null }
  publishEvidence: {
    everPublished: boolean
    publishedUrl: string | null
    publicVerified?: boolean
    publicDetail?: string | null
  }
}

interface AcceptanceData {
  summary: Record<string, number>
  platforms: AcceptanceItem[]
}

const STATUS_META: Record<string, { labelKey: string; className: string }> = {
  verified: { labelKey: 'verified', className: 'text-emerald-700 bg-emerald-50' },
  ready_unverified: { labelKey: 'readyUnverified', className: 'text-sky-700 bg-sky-50' },
  browser_likely: { labelKey: 'browserLikely', className: 'text-sky-700 bg-sky-50' },
  login_only: {
    labelKey: 'loginOnly',
    className: 'text-amber-700 bg-amber-50',
  },
  reauth_required: {
    labelKey: 'reauthRequired',
    className: 'text-rose-700 bg-rose-50 border-line-danger',
  },
  untested: {
    labelKey: 'untested',
    className: 'text-muted-foreground bg-muted border-line-container',
  },
  disabled: {
    labelKey: 'disabled',
    className: 'text-muted-foreground bg-muted border-line-container',
  },
  no_account: {
    labelKey: 'noAccount',
    className: 'text-muted-foreground bg-muted border-line-container',
  },
  no_adapter: {
    labelKey: 'noAdapter',
    className: 'text-muted-foreground bg-muted border-line-container',
  },
}

function Chip({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string
  value: number
  icon: typeof ShieldCheck
  tone: string
}) {
  return (
    <span
      className={`font-[weight:inherit] inline-flex items-center gap-1.5 rounded-md border border-line-container px-2 py-1 text-label ${tone}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label} <strong className="tabular-nums">{value}</strong>
    </span>
  )
}

export function AcceptancePanel() {
  const t = useTranslations('publishAcceptance')
  const toast = useToast()
  const [data, setData] = React.useState<AcceptanceData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [showAll, setShowAll] = React.useState(false)

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      setData(await apiOrThrow<AcceptanceData>('/api/publish/acceptance'))
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    } finally {
      setLoading(false)
    }
  }, [toast])

  React.useEffect(() => {
    void load()
  }, [load])

  const summary = data?.summary ?? {}
  const rows = (data?.platforms ?? []).filter(
    (x) => showAll || !['no_account', 'no_adapter'].includes(x.status),
  )

  return (
    <section className="rounded-xl bg-card p-3 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-body font-medium">{t('title')}</span>
          <Chip
            label={t('chipVerified')}
            value={summary.verified ?? 0}
            icon={ShieldCheck}
            tone="text-emerald-700 bg-emerald-50"
          />
          <Chip
            label={t('chipReady')}
            value={(summary.readyUnverified ?? 0) + (summary.browserLikely ?? 0)}
            icon={ShieldAlert}
            tone="text-sky-700 bg-sky-50"
          />
          <Chip
            label={t('chipLoginOnly')}
            value={summary.loginOnly ?? 0}
            icon={KeyRound}
            tone="text-amber-700 bg-amber-50"
          />
          <Chip
            label={t('chipReauth')}
            value={summary.reauthRequired ?? 0}
            icon={ScanLine}
            tone="text-rose-700 bg-rose-50 border-line-danger"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setShowAll((v) => !v)}>
            {showAll
              ? t('onlyWithAccounts')
              : t('showAll', { count: summary.totalPlatforms ?? 37 })}
          </Button>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            {loading ? (
              <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {t('refresh')}
          </Button>
        </div>
      </div>

      {loading && !data ? (
        <div className="flex justify-center py-6">
          <Loading iconOnly size="md" className="h-4 w-4 text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-1.5">
          {rows.map((x) => {
            const meta = STATUS_META[x.status] ?? STATUS_META.untested!
            return (
              <div
                key={x.platform}
                className="font-[weight:inherit] flex flex-wrap items-center gap-2 rounded-md px-2.5 py-1.5 text-label"
              >
                <span
                  className={`rounded border border-line-container px-1.5 py-0.5 ${meta.className}`}
                >
                  {t(meta.labelKey)}
                </span>
                <strong className="min-w-24">{x.platformName}</strong>
                <span className="text-muted-foreground">{x.nextAction}</span>
                {x.adapter.webFallback && <span className="text-sky-700">{t('webFallback')}</span>}
                {x.adapter.lastFailure && (
                  <span className="text-rose-700">
                    {t('lastFailure', { error: x.adapter.lastFailure })}
                  </span>
                )}
                {x.adapter.webProbeError && (
                  <span className="text-rose-700">
                    {t('webProbeFailed', {
                      error: x.adapter.webProbeError.replace('[WEB_PROBE]', '').trim(),
                    })}
                  </span>
                )}
                {x.adapter.missingFields.length > 0 && (
                  <span className="text-amber-700">
                    {t('missingFields', { fields: x.adapter.missingFields.join(' / ') })}
                  </span>
                )}
                {x.publishEvidence.publishedUrl && (
                  <a
                    className="text-sky-700 underline"
                    href={x.publishEvidence.publishedUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t('publishedLink')}
                  </a>
                )}
                {x.publishEvidence.publicVerified ? (
                  <Tooltip content={x.publishEvidence.publicDetail ?? undefined}>
                    <span className="text-emerald-700">{t('publicVerified')}</span>
                  </Tooltip>
                ) : x.status === 'verified' ? (
                  <Tooltip content={x.publishEvidence.publicDetail ?? t('platformOnlyHint')}>
                    <span className="text-amber-700">{t('platformOnly')}</span>
                  </Tooltip>
                ) : null}
                {x.accounts.verifyMessage && (
                  <Tooltip content={x.accounts.verifyMessage}>
                    <span className="w-full truncate text-muted-foreground/80">
                      {x.accounts.verifyMessage}
                    </span>
                  </Tooltip>
                )}
              </div>
            )
          })}
          {rows.length === 0 && (
            <p className="font-[weight:inherit] py-4 text-center text-label text-muted-foreground">
              {t('noPlatforms')}
            </p>
          )}
        </div>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠