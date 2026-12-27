// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用量账本 › 汇总卡片（请求数 / Token / 网关经过 / 直读+上报）。
 */
import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Loader2 } from 'lucide-react'
import type { UsageSummary } from './magpie-usage-types'
import { fmtUsageTokens } from './magpie-usage-format'

type TFn = (key: string, values?: Record<string, string | number>) => string
interface Props {
  summary?: UsageSummary
  loading: boolean
  error: unknown
}

export function MagpieUsageSummaryCards({ summary, loading, error }: Props) {
  const t = useTranslations('admin.magpieUsageSummary') as unknown as TFn
  if (error) {
    return (
      <p className="text-label text-destructive">{t('loadFailed', { reason: toUserFriendlyMessage(error) })}</p>
    )
  }
  if (!summary) {
    return loading ? (
      <div className="flex items-center gap-2 text-label text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        {t('loading')}
      </div>
    ) : null
  }
  const cards = [
    {
      key: 'requests',
      title: t('requests'),
      value: summary.total.requests,
      sub: t('failedSessions', { failed: summary.total.failed, sessions: summary.sessionCount }),
    },
    {
      key: 'tokens',
      title: t('tokenTotal'),
      value: fmtUsageTokens(summary.total.tokens),
      sub: t('io', { in: fmtUsageTokens(summary.total.in), out: fmtUsageTokens(summary.total.out) }),
    },
    {
      key: 'gateway',
      title: t('gateway'),
      value: summary.through.requests,
      sub: t('tokenValue', { tokens: fmtUsageTokens(summary.through.tokens) }),
    },
    {
      key: 'direct',
      title: t('direct'),
      value: summary.direct.requests,
      sub: t('tokenValue', { tokens: fmtUsageTokens(summary.direct.tokens) }),
    },
  ]
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
      {cards.map((card) => (
        <div key={card.key} className="rounded-md bg-muted/40 p-2">
          <div className="text-label text-muted-foreground">{card.title}</div>
          <div className="text-body font-medium tabular-nums">{card.value}</div>
          <div className="text-label text-muted-foreground tabular-nums">{card.sub}</div>
        </div>
      ))}
    </div>
  )
}