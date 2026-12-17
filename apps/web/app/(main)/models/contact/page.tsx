// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { ArrowRight, Building2, LifeBuoy, Mail } from 'lucide-react'

import { Card, CardContent } from '@ihui/ui-react'
import { PageShell } from '@/components/common'

export default async function ContactPage() {
  const t = await getTranslations('models')

  const items = [
    {
      icon: Mail,
      title: t('contact.emailTitle'),
      desc: t('contact.emailDesc'),
      value: 'lizong@aizhs.top',
      href: 'mailto:lizong@aizhs.top',
      action: '',
    },
    {
      icon: Building2,
      title: t('contact.businessTitle'),
      desc: t('contact.businessDesc'),
      value: '',
      href: '/enterprise/inquiry',
      action: t('contact.businessAction'),
    },
    {
      icon: LifeBuoy,
      title: t('contact.supportTitle'),
      desc: t('contact.supportDesc'),
      value: '',
      href: '/support?source=contact',
      action: t('contact.supportAction'),
    },
  ]

  return (
    <PageShell className="mx-auto w-full max-w-4xl space-y-4">
      <header className="space-y-1">
        <h1 className="page-title">{t('contact.title')}</h1>
        <p className="text-label text-muted-foreground">{t('contact.subtitle')}</p>
      </header>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-3">
        {items.map((item) => {
          const Icon = item.icon
          const isExternal = item.href.startsWith('mailto:')
          const content = (
            <Card className="h-full transition-colors hover:border-stroke-selected hover:bg-accent">
              <CardContent className="flex h-full flex-col gap-3 p-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="space-y-1">
                  <div className="section-title-sm">{item.title}</div>
                  <p className="text-label text-muted-foreground">{item.desc}</p>
                  {item.value && <div className="text-body font-medium">{item.value}</div>}
                </div>
                {item.action && (
                  <span className="mt-auto inline-flex items-center gap-1 text-label font-medium text-primary">
                    {item.action}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                )}
              </CardContent>
            </Card>
          )
          return isExternal ? (
            <a key={item.title} href={item.href} className="group block">
              {content}
            </a>
          ) : (
            <Link key={item.title} href={item.href} className="group block">
              {content}
            </Link>
          )
        })}
      </div>
    </PageShell>
  )
}

