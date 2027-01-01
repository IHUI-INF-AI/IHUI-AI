// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import Link from 'next/link'
import { buttonVariants } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { useTranslations } from 'next-intl'
import { Gift } from 'lucide-react'
import { ArrowUpRight } from '@/components/icons/lucide-safe'
import { PageShell } from '@/components/common'
import { FreeTokenCards } from '../../free-ai/FreeTokenCards'
import { FreeTokenRadar } from '../../free-ai/FreeTokenRadar'
import { NewsDeskTop } from './NewsDeskTop'

/**
 * 资讯子台 · Token 羊毛：复用免费额度雷达唯一实现，不再复制第二套领取/提报逻辑。
 * 由 next.config rewrite `/news/free-tokens` → `/news/ai-news?desk=free-tokens` 承载。
 */
export function NewsFreeTokensDesk() {
  const t = useTranslations('aiNews')
  const tf = useTranslations('freeAi')

  return (
    <PageShell
      back={false}
      padded={false}
      className="news-desk mx-auto w-full max-w-[1120px] space-y-4 px-4 py-4 sm:px-6"
    >
      <NewsDeskTop
        icon={<Gift className="h-4 w-4" aria-hidden />}
        iconClassName="bg-muted-soft text-violet-500"
        title={t('newsDeskNav.freeTokens')}
        subtitle={tf('radarSub')}
      />

      <FreeTokenRadar embedded />
      <FreeTokenCards />

      <div className="flex justify-center">
        <Link
          href="/free-ai"
          className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'gap-1 rounded-lg text-caption text-muted-foreground')}
        >
          {tf('heroTitle')}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    </PageShell>
  )
}