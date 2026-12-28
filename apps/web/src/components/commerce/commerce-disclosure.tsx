// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 售卖页经营主体与备案公示（《电子商务法》第十五条：收费页面须持续公示经营者与备案信息）。
// 2026-12-13：/pricing 与 /vip/* 此前无主体信息、备案号、协议入口，付费页信任要素缺失，统一收敛到本组件。
// 2026-12-13 二改：补统一社会信用代码与注册地址（执照 91220100MAE51LM0XE），并把营业执照做成可点弹层，
// 登记字段单一真相源在 components/legal/business-license-dialog.tsx，此处只取现成常量。

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  BUSINESS_LICENSE_PUBLIC,
  BusinessLicenseLink,
} from '@/components/legal/business-license-dialog'
import { TelecomLicenseLink } from '@/components/legal/telecom-license-dialog'
import { SoftwareCopyrightLink } from '@/components/legal/software-copyright-dialog'
import { TELECOM_LICENSE } from '@ihui/shared/constants/telecom-license'
import { SOFTWARE_COPYRIGHT } from '@ihui/shared/constants/software-copyright'
import { WEBSITE_FILING } from '@ihui/shared/constants/website-filing'

const LINK_CLASS = 'whitespace-nowrap transition-colors hover:text-primary'
const SEP = <span className="text-line-container">·</span>

export function CommerceDisclosure() {
  const t = useTranslations('footer')
  const tv = useTranslations('vip')
  const tbl = useTranslations('businessLicense')

  return (
    <section className="mx-auto mt-10 w-full max-w-4xl px-4 pb-8 text-center text-label leading-relaxed text-muted-foreground">
      <p className="font-medium text-foreground/80">{t('companyName')}</p>
      <p className="mt-1">
        {tbl('creditCode')} {BUSINESS_LICENSE_PUBLIC.creditCode}
      </p>
      <p className="mt-1">
        {t('telecomLicense')} {TELECOM_LICENSE.number}
      </p>
      <p className="mt-1">
        {t('softwareCopyright')} {SOFTWARE_COPYRIGHT.registrationNumber}
      </p>
      <p className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
        <a
          href={WEBSITE_FILING.icpVerifyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={LINK_CLASS}
        >
          {t('icp')}
          {WEBSITE_FILING.icpSuffix}
        </a>
        {SEP}
        <a
          href={WEBSITE_FILING.publicSecurityVerifyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={LINK_CLASS}
        >
          {WEBSITE_FILING.publicSecurityNumber}
        </a>
        {SEP}
        <BusinessLicenseLink className={LINK_CLASS} />
        {SEP}
        <TelecomLicenseLink className={LINK_CLASS} />
        {SEP}
        <SoftwareCopyrightLink className={LINK_CLASS} />
        {SEP}
        <Link href="/agreement/user-agreement" className={LINK_CLASS}>
          {tv('termsUserDoc')}
        </Link>
        {SEP}
        <Link href="/agreement/privacy-policy" className={LINK_CLASS}>
          {t('privacyPolicy')}
        </Link>
        {SEP}
        <Link href="/vip/refund" className={LINK_CLASS}>
          {tv('termsRefundDoc')}
        </Link>
      </p>
    </section>
  )
}
