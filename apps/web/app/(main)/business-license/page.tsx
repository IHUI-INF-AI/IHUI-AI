// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { ScanLine } from 'lucide-react'
import { Card, CardContent } from '@ihui/ui-react'
import { COMPANY_LICENSE } from '@ihui/shared/constants/company-license'
import { PageShell } from '@/components/common'

/**
 * 营业执照公示页 — 与售卖页底部弹层同一份数据（@ihui/shared COMPANY_LICENSE）。
 *
 * 2026-12-13 改造：原页面只有 4 条模糊描述（公司名/注册地/方向/开源），既无统一社会信用代码，
 * 也无执照扫描件，付费用户点进来查不到可核验信息。现补全工商登记九项 + 经营范围 + 扫描件。
 */

const FIELDS = [
  { key: 'name', value: COMPANY_LICENSE.name },
  { key: 'creditCode', value: COMPANY_LICENSE.creditCode },
  { key: 'type', value: COMPANY_LICENSE.type },
  { key: 'legalRep', value: COMPANY_LICENSE.legalRep },
  { key: 'capital', value: COMPANY_LICENSE.capital },
  { key: 'established', value: COMPANY_LICENSE.establishedText },
  { key: 'address', value: COMPANY_LICENSE.address },
  { key: 'authority', value: COMPANY_LICENSE.authority },
  { key: 'issuedAt', value: COMPANY_LICENSE.issuedAtText },
] as const

export default function BusinessLicensePage() {
  const t = useTranslations('businessLicense')

  return (
    <PageShell backFallbackHref="/settings" className="mx-auto w-full max-w-2xl">
      <h1 className="mb-1 text-lg font-medium">{t('licenseTitle')}</h1>
      <p className="page-subtitle mb-4">{t('licenseSubtitle')}</p>

      <div className="space-y-4">
        <Card>
          <CardContent className="text-label leading-relaxed">
            <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-[8rem_1fr]">
              {FIELDS.map((field) => (
                <div key={field.key} className="contents">
                  <dt className="text-muted-foreground">{t(field.key)}</dt>
                  <dd className="break-words text-foreground">{field.value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-4 space-y-1">
              <p className="text-muted-foreground">{t('scope')}</p>
              <p className="text-foreground">
                <span className="text-muted-foreground">{t('scopeGeneralLabel')}：</span>
                {COMPANY_LICENSE.scopeGeneral}
              </p>
              <p className="text-foreground">
                <span className="text-muted-foreground">{t('scopeLicensedLabel')}：</span>
                {COMPANY_LICENSE.scopeLicensed}
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-2">
          <a
            href={COMPANY_LICENSE.scanPath}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-label text-primary underline-offset-4 transition-colors hover:underline"
          >
            <ScanLine className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
            <span>{t('viewScan')}</span>
          </a>
          <Image
            src={COMPANY_LICENSE.scanPath}
            alt={t('imageAlt')}
            width={COMPANY_LICENSE.scanWidth}
            height={COMPANY_LICENSE.scanHeight}
            sizes="(max-width: 672px) 100vw, 672px"
            className="h-auto w-full rounded-lg border border-stroke-subtle"
          />
        </div>

        <p className="pb-4 text-size-caption leading-relaxed text-muted-foreground">
          {t('officialNote')}
        </p>
      </div>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
