// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowUpRight } from 'lucide-react'
import { RevealOnView } from '@/components/common/RevealOnView'
import { PERSONA_SCENES } from '@/components/marketing/home-capability-atlas'

/**
 * 第 3 屏：按身份选场景（2026-12-21 首页改版新增）
 *
 * 能力全景回答「平台能做什么」，这一屏回答「像你这样的人最常用什么」：
 * 6 类身份 × 4-6 个高频入口，全部直达真实功能页，5 秒对号入座。
 */
export function HomePersonas() {
  const t = useTranslations('marketing.personas')
  return (
    <section aria-label={t('title')} className="relative mx-auto w-full max-w-[1200px] space-y-4">
      <RevealOnView as="div" className="text-center">
        <p className="font-edix text-size-badge uppercase tracking-[0.25em] text-primary/70">
          {t('titleEn')}
        </p>
        <h2 className="page-title mt-1 min-[640px]:text-3xl">{t('title')}</h2>
        <p className="mx-auto mt-2 max-w-2xl text-label text-muted-foreground min-[768px]:text-body">
          {t('subtitle')}
        </p>
      </RevealOnView>

      <div className="grid grid-cols-1 gap-2.5 min-[600px]:grid-cols-2 min-[1024px]:grid-cols-3">
        {PERSONA_SCENES.map((persona, i) => {
          const Icon = persona.icon
          return (
            <RevealOnView
              key={persona.id}
              delay={Math.min(i * 0.05, 0.25)}
              className="flex flex-col gap-2.5 rounded-xl bg-card p-4 shadow-sm"
            >
              <div className="flex items-start gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-body font-semibold text-foreground">{persona.name}</h3>
                  <p className="mt-0.5 text-size-caption text-muted-foreground">
                    {persona.summary}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {persona.links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="inline-flex items-center gap-0.5 rounded-md border border-line-container px-2 py-1 text-size-caption text-foreground transition-colors hover:border-line-container-strong hover:bg-primary/5"
                  >
                    {link.label}
                    <ArrowUpRight className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </RevealOnView>
          )
        })}
      </div>
    </section>
  )
}