// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { ExternalLink } from 'lucide-react'

import { Card, CardContent } from '@ihui/ui-react'
import { PageShell } from '@/components/common'

const ICP_NO = '吉ICP备2025027274号-7A'
const ICP_ROWS = [
  { labelKey: 'icpRecordNumber', value: ICP_NO },
  { labelKey: 'icpRecordPublicSecurity', value: '吉公网安备22010502000999号' },
  { labelKey: 'icpRecordEntity', value: '吉林省爱智汇人工智能科技有限公司' },
  { labelKey: 'icpRecordEntityType', value: '企业' },
  { labelKey: 'icpRecordTime', value: '2026-01-15' },
  { labelKey: 'icpRecordUrl', value: 'aizhs.top', href: 'https://beian.miit.gov.cn' },
  { labelKey: 'icpRecordScope', value: '互联网信息服务' },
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
          {ICP_ROWS.map((row) => (
            <div
              key={row.labelKey}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
            >
              <span className="text-body text-muted-foreground">
                {row.labelKey === 'icpRecordPublicSecurity'
                  ? '公安网安备号'
                  : t(row.labelKey as never)}
              </span>
              {'href' in row && row.href ? (
                <a
                  href={row.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-body font-medium text-primary hover:underline"
                >
                  {row.value}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : (
                <span className="text-body font-medium">{row.value}</span>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <p className="text-label leading-relaxed text-muted-foreground">{t('icpRecordNotice')}</p>
    </PageShell>
  )
}