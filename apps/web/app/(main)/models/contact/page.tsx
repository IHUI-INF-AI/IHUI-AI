// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { ArrowRight, Building2, LifeBuoy, Mail, MessageCircle, Phone, Users } from 'lucide-react'

import { Card, CardContent } from '@ihui/ui-react'
import { PageShell } from '@/components/common'
import { OFFICIAL_CONTACT } from '@/lib/contact-info'

export default async function ContactPage() {
  const t = await getTranslations('models')

  const channels = [
    {
      icon: MessageCircle,
      label: t('contact.channels.qq'),
      value: OFFICIAL_CONTACT.qq,
      desc: t('contact.channels.qqDesc'),
    },
    {
      icon: Users,
      label: t('contact.channels.wechat'),
      value: OFFICIAL_CONTACT.wechat,
      desc: t('contact.channels.wechatDesc'),
    },
    {
      icon: Mail,
      label: t('contact.channels.email'),
      value: OFFICIAL_CONTACT.email,
      desc: t('contact.channels.emailDesc'),
    },
    {
      icon: Phone,
      label: t('contact.channels.phone'),
      value: OFFICIAL_CONTACT.phone,
      desc: t('contact.channels.phoneDesc'),
    },
  ]

  return (
    <PageShell className="space-y-4">
      <header className="space-y-1">
        <h1 className="page-title">{t('contact.title')}</h1>
        <p className="text-label text-muted-foreground">{t('contact.subtitle')}</p>
      </header>

      {/* 联系方式 */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-3">
        {channels.map((c) => {
          const Icon = c.icon
          return (
            <Card key={c.label}>
              <CardContent className="p-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="mt-3 text-label text-muted-foreground">{c.label}</div>
                <div className="mt-0.5 section-title-sm">{c.value}</div>
                <div className="mt-1 text-size-caption text-muted-foreground">{c.desc}</div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* 办理入口 */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-3">
        <Link href="/enterprise/inquiry" className="block">
          <Card className="h-full transition-colors hover:bg-muted/40">
            <CardContent className="flex items-start gap-3 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Building2 className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="section-title-sm">{t('contact.businessTitle')}</div>
                <p className="mt-1 text-label text-muted-foreground">{t('contact.businessDesc')}</p>
                <span className="mt-2 inline-flex items-center gap-1 text-label font-medium text-primary">
                  {t('contact.businessAction')}
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/support" className="block">
          <Card className="h-full transition-colors hover:bg-muted/40">
            <CardContent className="flex items-start gap-3 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <LifeBuoy className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="section-title-sm">{t('contact.supportTitle')}</div>
                <p className="mt-1 text-label text-muted-foreground">{t('contact.supportDesc')}</p>
                <span className="mt-2 inline-flex items-center gap-1 text-label font-medium text-primary">
                  {t('contact.supportAction')}
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* 工作时间 */}
      <Card>
        <CardContent className="p-3">
          <h3 className="section-title-sm">{t('contact.hours.title')}</h3>
          <div className="mt-2 space-y-1 text-label text-muted-foreground">
            <div className="flex justify-between">
              <span>{t('contact.hours.weekday')}</span>
              <span className="font-mono text-foreground">09:00 - 22:00</span>
            </div>
            <div className="flex justify-between">
              <span>{t('contact.hours.weekend')}</span>
              <span className="font-mono text-foreground">10:00 - 18:00</span>
            </div>
            <div className="flex justify-between">
              <span>{t('contact.hours.holiday')}</span>
              <span className="font-mono text-foreground">{t('contact.hours.closed')}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
