// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Fragment, useState } from 'react'
import { useTranslations } from 'next-intl'
import { BadgeCheck, ScanLine } from 'lucide-react'
import { ExternalLink } from '@/components/icons/lucide-safe'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DocumentImage,
  TapTarget,
} from '@ihui/ui-react'
import { TELECOM_LICENSE } from '@ihui/shared/constants/telecom-license'

/**
 * TelecomLicenseDialog — 增值电信业务经营许可证公示弹层
 *
 * 2026-12-20 新建：按机主确认公开《增值电信业务经营许可证》：
 * - 页脚与售卖页只展示许可证编号 + 可点查看入口；
 * - 弹层展示证照载明的许可字段、工信部公开核验入口与带防冒用水印的官网亮证图；
 * - 证照数据单一真相源在 @ihui/shared/constants/telecom-license。
 */

// 字段 → 展示值（i18n 标签走 telecomLicense.<key>；日期用证照中文写法）
const FIELDS = [
  { key: 'number', value: TELECOM_LICENSE.number },
  { key: 'name', value: TELECOM_LICENSE.name },
  { key: 'legalRep', value: TELECOM_LICENSE.legalRep },
  { key: 'serviceScope', value: TELECOM_LICENSE.serviceScope },
  { key: 'authority', value: TELECOM_LICENSE.authority },
  { key: 'issuedAt', value: TELECOM_LICENSE.issuedAtText },
  { key: 'validUntil', value: TELECOM_LICENSE.validUntilText },
] as const

function TelecomLicenseDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('telecomLicense')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[86vh] w-[min(880px,calc(100%-2rem))] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BadgeCheck className="h-5 w-5 flex-shrink-0 text-primary" aria-hidden="true" />
            {t('licenseTitle')}
          </DialogTitle>
          <DialogDescription>{t('licenseSubtitle')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-label leading-relaxed sm:grid-cols-[11rem_1fr]">
            {FIELDS.map((field) => (
              <Fragment key={field.key}>
                <dt className="text-muted-foreground">{t(field.key)}</dt>
                <dd className="break-words text-foreground">{field.value}</dd>
              </Fragment>
            ))}
          </dl>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-label">
            <a
              href={TELECOM_LICENSE.verifyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-primary underline-offset-4 transition-colors hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
              <span>{t('verifyAction')}</span>
            </a>
            <a
              href={TELECOM_LICENSE.scanPath}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-primary underline-offset-4 transition-colors hover:underline"
            >
              <ScanLine className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
              <span>{t('viewScan')}</span>
            </a>
          </div>

          <div className="space-y-2">
            <DocumentImage
              src={TELECOM_LICENSE.scanPath}
              alt={t('imageAlt')}
              loading="eager"
              className="w-full"
              imageClassName="aspect-[1200/1652]"
            />
            <p className="text-size-caption leading-relaxed text-muted-foreground">
              {t('imageNotice')}
            </p>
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
 * TelecomLicenseLink — 文字链入口，点开即弹层（自管 open 状态）
 * 供 SiteFooter 与 CommerceDisclosure 复用。
 */
export function TelecomLicenseLink({ className, label }: { className?: string; label?: string }) {
  const t = useTranslations('telecomLicense')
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
      <TelecomLicenseDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
