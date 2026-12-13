// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Fragment, useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { BadgeCheck, ScanLine } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  TapTarget,
} from '@ihui/ui-react'
import { COMPANY_LICENSE } from '@ihui/shared/constants/company-license'

/**
 * BusinessLicenseDialog — 营业执照公示弹层（《电子商务法》第十五条）
 *
 * 2026-12-13 新建：售卖页与全站页脚此前只公示公司名 + ICP，缺统一社会信用代码与注册地址。
 * 2026-12-13 二改：法定字段全部改读 @ihui/shared 的 COMPANY_LICENSE（与 RN/小程序同一份），
 * 本文件只负责渲染与 i18n 标签，禁止在此再抄任何数值。
 */

/** 对外文本公示的最小字段集（页脚/售卖页直接引用） */
export const BUSINESS_LICENSE_PUBLIC = {
  name: COMPANY_LICENSE.name,
  creditCode: COMPANY_LICENSE.creditCode,
  address: COMPANY_LICENSE.address,
} as const

// 字段 → 展示值（i18n 标签走 businessLicense.<key>；日期用执照中文写法）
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

export function BusinessLicenseDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('businessLicense')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[86vh] w-[94vw] max-w-[880px] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BadgeCheck className="h-5 w-5 flex-shrink-0 text-primary" aria-hidden="true" />
            {t('licenseTitle')}
          </DialogTitle>
          <DialogDescription>{t('licenseSubtitle')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-label leading-relaxed sm:grid-cols-[8rem_1fr]">
            {FIELDS.map((field) => (
              <Fragment key={field.key}>
                <dt className="text-muted-foreground">{t(field.key)}</dt>
                <dd className="break-words text-foreground">{field.value}</dd>
              </Fragment>
            ))}
          </dl>

          <div className="space-y-1 text-label leading-relaxed">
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
              sizes="(max-width: 880px) 94vw, 880px"
              className="h-auto w-full rounded-lg border border-stroke-subtle"
            />
          </div>

          <p className="text-size-caption leading-relaxed text-muted-foreground">
            {t('officialNote')}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/**
 * BusinessLicenseLink — 文字链入口，点开即弹层（自管 open 状态）
 * 供 SiteFooter 与 CommerceDisclosure 复用，避免各自维护弹层状态。
 */
export function BusinessLicenseLink({
  className,
  label,
}: {
  className?: string
  label?: string
}) {
  const t = useTranslations('businessLicense')
  const [open, setOpen] = useState(false)

  return (
    <>
      <TapTarget
        type="button"
        onClick={() => setOpen(true)}
        className={className}
        aria-label={t('linkHint')}
      >
        {label ?? t('link')}
      </TapTarget>
      <BusinessLicenseDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
