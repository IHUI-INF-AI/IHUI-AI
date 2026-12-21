// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Gift } from 'lucide-react'
import { ArrowUpRight } from '@/components/icons/lucide-safe'
import { PageShell } from '@/components/common'
import { FreeTokenRadar } from '../../free-ai/FreeTokenRadar'
import { NewsDeskNav, NewsDeskActions } from '../NewsDeskNav'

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
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 text-violet-500">
            <Gift className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-title font-semibold tracking-tight text-foreground">
              {t('newsDeskNav.freeTokens')}
            </h1>
            <p className="mt-0.5 line-clamp-1 text-caption text-muted-foreground">
              {tf('radarSub')}
            </p>
          </div>
        </div>
        <NewsDeskActions />
      </div>
      <NewsDeskNav />

      <FreeTokenRadar embedded />

      <div className="flex justify-center">
        <Link
          href="/free-ai"
          className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-caption font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          {tf('heroTitle')}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    </PageShell>
  )
}