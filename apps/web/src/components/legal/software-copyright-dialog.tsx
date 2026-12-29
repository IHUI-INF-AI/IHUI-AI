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
import { SOFTWARE_COPYRIGHT } from '@ihui/shared/constants/software-copyright'

/**
 * SoftwareCopyrightDialog — 计算机软件著作权登记证书公示弹层
 *
 * 2026-12-21 新建：按机主确认“分级亮证”公开国家版权局软著登记证书：
 * - 页脚与售卖页只展示登记号 + 可点查看入口；
 * - 弹层展示证面登记字段、中国版权保护中心公开核验入口与带防冒用水印的官网亮证图；
 * - 不公开无水印高清原件、申请材料；登记数据单一真相源在 @ihui/shared/constants/software-copyright。
 */

// 字段 → 展示值（i18n 标签走 softwareCopyright.<key>；日期用证照中文写法）
const FIELDS = [
  { key: 'softwareName', value: SOFTWARE_COPYRIGHT.softwareName },
  { key: 'shortName', value: SOFTWARE_COPYRIGHT.shortName },
  { key: 'version', value: SOFTWARE_COPYRIGHT.version },
  { key: 'registrationNumber', value: SOFTWARE_COPYRIGHT.registrationNumber },
  { key: 'certificateNumber', value: SOFTWARE_COPYRIGHT.certificateNumber },
  { key: 'owner', value: SOFTWARE_COPYRIGHT.owner },
  { key: 'acquisition', value: SOFTWARE_COPYRIGHT.acquisition },
  { key: 'rightsScope', value: SOFTWARE_COPYRIGHT.rightsScope },
  { key: 'registrationDate', value: SOFTWARE_COPYRIGHT.registrationDateText },
  { key: 'authority', value: SOFTWARE_COPYRIGHT.authority },
] as const

function SoftwareCopyrightDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('softwareCopyright')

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
              href={SOFTWARE_COPYRIGHT.verifyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-primary underline-offset-4 transition-colors hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
              <span>{t('verifyAction')}</span>
            </a>
            <a
              href={SOFTWARE_COPYRIGHT.scanPath}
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
              src={SOFTWARE_COPYRIGHT.scanPath}
              alt={t('imageAlt')}
              loading="eager"
              className="w-full"
              imageClassName="aspect-[1200/1624]"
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
 * SoftwareCopyrightLink — 文字链入口，点开即弹层（自管 open 状态）
 * 供 SiteFooter 与 CommerceDisclosure 复用。
 */
export function SoftwareCopyrightLink({
  className,
  label,
}: {
  className?: string
  label?: string
}) {
  const t = useTranslations('softwareCopyright')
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
      <SoftwareCopyrightDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
