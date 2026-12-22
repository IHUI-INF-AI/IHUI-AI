// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'

import { PageShell } from '@/components/common'
import { NewsDeskActions, NewsDeskNav } from './NewsDeskNav'
import { NewsHashScroll } from './ai-news/NewsHashScroll'
import { NewsFeed } from './ai-world/NewsFeed'
import { ApiRelaysSection } from './ai-news/components/ApiRelaysSection'
import { LiveChannelsBlock } from './ai-news/components/LiveChannelsBlock'
import { FundingSection } from './ai-news/components/FundingSection'
import { CtaSection } from './ai-news/components/CtaSection'

type Props = {
  homeTitle: string
  channels: React.ComponentProps<typeof LiveChannelsBlock>['channels']
  funding: React.ComponentProps<typeof FundingSection>['items']
}

/**
 * 情报台默认首页分支。
 * 性能:从 server page 的静态导入树里拆出,由 NewsDeskViews 按访问路由动态加载,
 * 避免「热门/日报/模型榜/订阅」等其它子频道把本页全部客户端组件打进同一入口包。
 */
export function NewsHomeDesk({ homeTitle, channels, funding }: Props) {
  return (
    <PageShell
      back={false}
      padded={false}
      className="mx-auto w-full max-w-[1180px] space-y-4 px-4 py-4 sm:px-6"
    >
      <div className="flex items-center justify-between gap-2">
        <h1 className="sr-only">{homeTitle}</h1>
        <NewsDeskActions />
      </div>
      <NewsDeskNav />
      <NewsHashScroll />
      <NewsFeed />
      <section id="api-relays" className="scroll-mt-4">
        <ApiRelaysSection />
      </section>
      <section id="live" className="scroll-mt-4">
        <LiveChannelsBlock channels={channels} />
      </section>
      <section id="funding" className="scroll-mt-4">
        <FundingSection items={funding} />
      </section>
      <CtaSection />
    </PageShell>
  )
}
