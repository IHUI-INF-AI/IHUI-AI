// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowUpRight, Sparkles } from 'lucide-react'
import { Button, Card } from '@ihui/ui-react'
import { useAiPanelStore } from '@/stores/ai-panel'
import { PERSONA_SCENES } from '@/components/marketing/home-capability-atlas'

/**
 * 第 3 屏：按身份选场景（2026-12-21 首页改版）
 *
 * 能力全景回答「平台能做什么」，这一屏回答「像你这样的人最常用什么」：
 * 6 类身份 × 4-6 个高频入口，全部直达真实功能页，5 秒对号入座。
 *
 * 2026-12-21 统一版式：与能力全景/ROI/对比表共用「眉题 + 标题 + 副标题」头部，
 * 卡片接入共享 Card（静息无框、hover 抬升），底部保留目录与 AI 总管出口。
 */
export function HomePersonas() {
  const t = useTranslations('marketing.personas')
  const ta = useTranslations('marketing.atlas')
  const askAi = () => useAiPanelStore.getState().openMaster()

  return (
    <section
      aria-label={t('title')}
      className="relative mx-auto flex w-full max-w-[1200px] flex-col gap-4"
    >
      <div className="text-center">
        <p className="font-edix text-size-badge font-semibold uppercase tracking-[0.25em] text-muted-foreground">
          {t('titleEn')}
        </p>
        <h2 className="page-title mt-1 justify-center min-[640px]:text-3xl">{t('title')}</h2>
        <p className="mx-auto mt-2 max-w-2xl text-label text-muted-foreground min-[768px]:text-body">
          {t('subtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 min-[600px]:grid-cols-2 min-[1024px]:grid-cols-3">
        {PERSONA_SCENES.map((persona, index) => {
          const Icon = persona.icon
          return (
            <Card
              key={persona.id}
              className="group relative flex h-full flex-col overflow-hidden rounded-xl bg-card p-4"
            >
              <span
                className="font-edix pointer-events-none absolute right-4 top-3 select-none text-3xl font-bold leading-none tracking-tight text-foreground/5 transition-colors group-hover:text-foreground/10"
                aria-hidden="true"
              >
                {String(index + 1).padStart(2, '0')}
              </span>

              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-foreground text-background">
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 pr-8">
                  <h3 className="text-body font-semibold leading-snug text-foreground">
                    {persona.name}
                  </h3>
                  <p className="mt-1 text-size-caption leading-relaxed text-muted-foreground">
                    {persona.summary}
                  </p>
                </div>
              </div>

              <div className="my-3 h-px shrink-0 bg-line-divider" />

              <div className="mt-auto grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-2">
                {persona.links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    prefetch={false}
                    className="group/link flex items-center justify-between gap-1 rounded-lg bg-muted/40 px-2.5 py-2 text-size-caption font-medium text-foreground transition-colors hover:bg-foreground hover:text-background"
                  >
                    <span className="truncate">{link.label}</span>
                    <ArrowUpRight
                      className="h-3 w-3 shrink-0 text-muted-foreground transition-colors group-hover/link:text-background"
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </div>
            </Card>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button variant="outline" size="sm" asChild className="rounded-full">
          <Link href="/all" prefetch={false}>
            {ta('browseAll')}
            <ArrowUpRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </Button>
        <Button size="sm" onClick={askAi} className="rounded-full">
          <Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          {ta('askAi')}
        </Button>
      </div>
    </section>
  )
}
