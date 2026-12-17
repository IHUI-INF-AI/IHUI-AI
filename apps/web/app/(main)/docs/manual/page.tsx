// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import {
  BookOpen,
  Rocket,
  MessageCircle,
  Coins,
  Bot,
  Settings,
  HelpCircle,
  ChevronRight,
  ChevronLeft,
  Terminal,
} from 'lucide-react'
import { jsonLdHtml } from '@/lib/seo/json-ld'

const SITE_URL = 'https://www.aizhs.top'

const manualJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'ItemList',
      '@id': 'https://www.aizhs.top/docs/manual#list',
      name: '智汇 AI 使用说明手册目录',
      description:
        '面向终端用户的智汇 AI 使用说明手册,从注册登录到 AI 对话、Agent 使用、知识库、积分订阅、账户设置、常见问题全流程图文教程。',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: '开始使用',
          url: 'https://www.aizhs.top/docs/manual/getting-started',
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'AI 对话',
          url: 'https://www.aizhs.top/docs/manual/ai-chat',
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: '使用 Agent',
          url: 'https://www.aizhs.top/docs/manual/agent',
        },
        {
          '@type': 'ListItem',
          position: 4,
          name: '知识库',
          url: 'https://www.aizhs.top/docs/manual/knowledge-base',
        },
        {
          '@type': 'ListItem',
          position: 5,
          name: '积分与订阅',
          url: 'https://www.aizhs.top/docs/manual/billing',
        },
        {
          '@type': 'ListItem',
          position: 6,
          name: '账户设置',
          url: 'https://www.aizhs.top/docs/manual/account',
        },
        {
          '@type': 'ListItem',
          position: 7,
          name: '常见问题',
          url: 'https://www.aizhs.top/docs/manual/faq',
        },
      ],
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/docs/manual#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '文档', item: 'https://www.aizhs.top/docs' },
        {
          '@type': 'ListItem',
          position: 3,
          name: '使用说明手册',
          item: 'https://www.aizhs.top/docs/manual',
        },
      ],
    },
  ],
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('docs')
  return {
    title: t('meta.manual.title'),
    description: t('meta.manual.description'),
    alternates: {
      canonical: '/docs/manual',
      languages: {
        'x-default': '/docs/manual',
      },
    },
    openGraph: {
      title: t('meta.manual.title'),
      description: t('meta.manual.description'),
      url: `${SITE_URL}/docs/manual`,
      type: 'article',
      images: [
        {
          url: '/images/logo.png?v=20261021',
          width: 1200,
          height: 630,
          alt: '智汇 AI 使用说明手册',
        },
      ],
    },
  }
}

const chapters = [
  {
    num: '01',
    href: '/docs/manual/getting-started',
    titleKey: 'manual.getting-started.title',
    descKey: 'manual.getting-started.desc',

    icon: Rocket,
  },
  {
    num: '02',
    href: '/docs/manual/ai-chat',
    titleKey: 'manual.ai-chat.title',
    descKey: 'manual.ai-chat.desc',

    icon: MessageCircle,
  },
  {
    num: '03',
    href: '/docs/manual/agent',
    titleKey: 'manual.agent.title',
    descKey: 'manual.agent.desc',

    icon: Bot,
  },
  {
    num: '04',
    href: '/docs/manual/knowledge-base',
    titleKey: 'manual.knowledge-base.title',
    descKey: 'manual.knowledge-base.desc',

    icon: BookOpen,
  },
  {
    num: '05',
    href: '/docs/manual/billing',
    titleKey: 'manual.billing.title',
    descKey: 'manual.billing.desc',

    icon: Coins,
  },
  {
    num: '06',
    href: '/docs/manual/account',
    titleKey: 'manual.account.title',
    descKey: 'manual.account.desc',

    icon: Settings,
  },
  {
    num: '07',
    href: '/docs/manual/faq',
    titleKey: 'manual.faq.title',
    descKey: 'manual.faq.desc',

    icon: HelpCircle,
  },
  {
    num: '08',
    href: '/docs/manual/developer-access',
    titleKey: 'manual.developer-access.title',
    descKey: 'manual.developer-access.desc',

    icon: Terminal,
  },
]

export default async function ManualIndexPage() {
  const t = await getTranslations('docs')
  return (
    <main className="px-4 mx-auto w-full max-w-5xl py-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(manualJsonLd) }}
      />

      {/* Hero */}
      <header className="space-y-4 text-center">
        <div className="inline-flex items-center gap-2 rounded border border-stroke-default bg-card px-3 py-1 text-label font-medium text-muted-foreground">
          <BookOpen className="h-3.5 w-3.5" />
          {t('manual.overview.title')}
        </div>
        <h1 className="text-display min-[768px]:text-4xl min-[1024px]:text-5xl font-bold tracking-tight">
          {t('manual.overview.heading')}
        </h1>
        <p className="mx-auto max-w-3xl text-base text-muted-foreground min-[768px]:text-lg">
          {t('meta.manual.description')} {t('manual.overview.description')}
        </p>
      </header>

      {/* 章节列表 */}
      <ol className="mt-12 space-y-3">
        {chapters.map((ch) => (
          <li key={ch.href}>
            <a
              href={ch.href}
              className="group flex items-center gap-4 rounded-lg border border-stroke-default bg-card p-3 transition-colors hover:bg-accent"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cta/10 text-primary min-[768px]:h-14 min-[768px]:w-14">
                {typeof ch.icon === 'string' ? ch.icon : <ch.icon className="h-6 w-6" />}
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-[weight:inherit] text-label font-mono text-muted-foreground">
                    {t('common.chapterBadge', { num: ch.num })}
                  </span>
                </div>
                <h2 className="text-base font-semibold min-[768px]:text-lg">{t(ch.titleKey)}</h2>
                <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground min-[768px]:text-body">
                  {t(ch.descKey)}
                </p>
              </div>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1"
                aria-hidden
              />
            </a>
          </li>
        ))}
      </ol>

      {/* 底部导航 */}
      <div className="mt-12 flex flex-wrap items-center justify-between gap-3">
        <a
          href="/docs"
          className="font-[weight:inherit] inline-flex items-center gap-1 rounded-lg border border-stroke-default bg-card px-4 py-2 text-body hover:bg-accent"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
          <span>{t('common.backToDocs')}</span>
        </a>
        <a
          href="/docs/manual/getting-started"
          className="inline-flex items-center gap-1 rounded-lg bg-cta px-4 py-2 text-body font-medium text-cta-foreground hover:bg-cta/90"
        >
          <span>{t('common.startReading')}</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
        </a>
      </div>
    </main>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
