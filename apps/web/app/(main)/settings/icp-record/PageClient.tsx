// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { ExternalLink } from 'lucide-react'

import { Card, CardContent } from '@ihui/ui-react'
import { PageShell } from '@/components/common'
import { WEBSITE_FILING } from '@ihui/shared/constants/website-filing'

const ICP_ROWS = [
  { labelKey: 'icpRecordNumber', value: WEBSITE_FILING.icpNumber },
  {
    labelKey: 'icpRecordPublicSecurity',
    value: WEBSITE_FILING.publicSecurityNumber,
    href: WEBSITE_FILING.publicSecurityVerifyUrl,
  },
  { labelKey: 'icpRecordEntity', value: WEBSITE_FILING.entity },
  { labelKey: 'icpRecordEntityType', valueKey: 'icpRecordEntityTypeValue' },
  { labelKey: 'icpRecordTime', value: WEBSITE_FILING.icpApprovedAt },
  { labelKey: 'icpRecordUrl', value: WEBSITE_FILING.domain, href: WEBSITE_FILING.icpVerifyUrl },
  { labelKey: 'icpRecordScope', valueKey: 'icpRecordScopeValue' },
] as const

/** ICP 备案页（Web 原生版，2026-12-20 收口）。 */
export default function IcpRecordPageClient() {
  const t = useTranslations('settings')

  return (
    <PageShell backFallbackHref="/settings" className="mx-auto w-full max-w-2xl space-y-5">
      <header className="space-y-1" data-testid="icp-record-hero">
        <p className="text-label font-medium uppercase tracking-wide text-muted-foreground">
          IHUI AI
        </p>
        <h1 className="text-display font-semibold tracking-tight">{t('icpRecordCardTitle')}</h1>
      </header>

      <Card>
        <CardContent className="divide-y divide-line-divider p-4 min-[640px]:p-4">
          {ICP_ROWS.map((row) => {
            const value = 'valueKey' in row ? t(row.valueKey as never) : row.value
            return (
              <div
                key={row.labelKey}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
              >
                <span className="text-body text-muted-foreground">
                  {t(row.labelKey as never)}
                </span>
                {'href' in row && row.href ? (
                  <a
                    href={row.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-body font-medium text-primary hover:underline"
                  >
                    {value}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="text-body font-medium">{value}</span>
                )}
              </div>
            )
          })}
        </CardContent>
      </Card>

      <p className="text-label leading-relaxed text-muted-foreground">{t('icpRecordNotice')}</p>
    </PageShell>
  )
}
