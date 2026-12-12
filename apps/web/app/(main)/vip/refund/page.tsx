// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { Receipt, RotateCcw } from 'lucide-react'
import { Card, CardContent } from '@ihui/ui-react'
import { BackButton } from '@/components/common'

/**
 * 退款与发票说明。数字商品最容易起纠纷的两件事，在这里一次讲清：
 * 什么情况能退、按什么口径折算、发票怎么开、找谁问。
 * 内容为公开承诺，改动须与订单服务实际口径一致。
 * 多语言：refund 命名空间；非中文态页首显示「以简体中文原文为准」声明。
 */
export default function VipRefundPage() {
  const t = useTranslations('refund')
  const locale = useLocale()
  const isZh = locale.startsWith('zh')

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 p-4">
      <BackButton />

      {!isZh && (
        <div className="rounded-md border bg-muted/40 p-3 text-label text-muted-foreground">
          {t('disclaimer')}
        </div>
      )}

      <Card>
        <CardContent className="space-y-2 py-6">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5 text-brand" />
            <span className="text-lg font-semibold">{t('title')}</span>
          </div>
          <div className="font-[weight:inherit] text-body text-text-secondary">{t('intro')}</div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 py-6">
          <div className="text-body font-semibold">{t('sec1')}</div>
          <ul className="font-[weight:inherit] space-y-2 text-body text-text-secondary">
            <li>· {t('s1b1')}</li>
            <li>· {t('s1b2')}</li>
            <li>· {t('s1b3')}</li>
            <li>· {t('s1b4')}</li>
          </ul>

          <div className="text-body font-semibold">{t('sec2')}</div>
          <ul className="font-[weight:inherit] space-y-2 text-body text-text-secondary">
            <li>· {t('s2b1')}</li>
            <li>· {t('s2b2')}</li>
            <li>· {t('s2b3')}</li>
          </ul>

          <div className="text-body font-semibold">{t('sec3')}</div>
          <ul className="font-[weight:inherit] space-y-2 text-body text-text-secondary">
            <li>· {t('s3b1')}</li>
            <li>· {t('s3b2')}</li>
          </ul>

          <div className="text-body font-semibold">{t('sec4')}</div>
          <ul className="font-[weight:inherit] space-y-2 text-body text-text-secondary">
            <li>· {t('s4b1')}</li>
            <li>· {t('s4b2')}</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 py-6">
          <div className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-brand" />
            <span className="text-body font-semibold">{t('invoice')}</span>
          </div>
          <ul className="font-[weight:inherit] space-y-2 text-body text-text-secondary">
            <li>· {t('invB1')}</li>
            <li>· {t('invB2')}</li>
            <li>· {t('invB3')}</li>
            <li>· {t('invB4')}</li>
          </ul>
          <div className="font-[weight:inherit] text-body text-text-secondary">
            {t('contactBefore')}{' '}
            <a
              className="text-brand underline-offset-2 hover:underline"
              href="mailto:502319984@qq.com"
            >
              502319984@qq.com
            </a>
            {t('contactAfter')}
          </div>
        </CardContent>
      </Card>

      <div className="font-[weight:inherit] text-label text-text-medium">
        {t('footerBefore')}{' '}
        <Link className="text-brand hover:underline" href="/agreement?type=user">
          {t('agreementLink')}
        </Link>
        {t('footerAfter')}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
