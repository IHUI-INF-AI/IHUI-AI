// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { Xiaofang } from '@/components/brand/Xiaofang'

interface Slide {
  titleKey: string
  subtitleKey: string
  ctaKey: string
  href: string
  gradient: string
}

const SLIDES: Slide[] = [
  {
    titleKey: 'slide1Title',
    subtitleKey: 'slide1Subtitle',
    ctaKey: 'slide1Cta',
    href: '/learn',
    gradient: 'from-primary/80 via-primary/60 to-emerald-400/50',
  },
  {
    titleKey: 'slide2Title',
    subtitleKey: 'slide2Subtitle',
    ctaKey: 'slide2Cta',
    href: '/live',
    gradient: 'from-primary/70 via-emerald-500/50 to-teal-400/40',
  },
  {
    titleKey: 'slide3Title',
    subtitleKey: 'slide3Subtitle',
    ctaKey: 'slide3Cta',
    href: '/exam',
    gradient: 'from-violet-500/70 via-purple-500/50 to-indigo-400/40',
  },
]

export function HomeBanner() {
  const t = useTranslations('home.banner')
  const [current, setCurrent] = React.useState(0)
  const [paused, setPaused] = React.useState(false)

  React.useEffect(() => {
    if (paused) return
    const timer = setInterval(() => {
      setCurrent((c) => (c + 1) % SLIDES.length)
    }, 4000)
    return () => clearInterval(timer)
  }, [paused])

  const goTo = (idx: number) => setCurrent(idx)

  return (
    <div
      className="relative flex min-h-[230px] flex-1 flex-col p-3 min-[768px]:min-h-[350px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative flex-1 overflow-hidden rounded-lg">
        {SLIDES.map((slide, idx) => (
          <div
            key={idx}
            // 2026-11-28:非当前张加 inert(参照 HeroCarousel.tsx:97 同型修法)——
            // 否则 opacity-0 的堆叠层仍接收指针事件,末张 CTA 会劫持前两张的点击跳转。
            inert={idx !== current}
            className={`absolute top-2 bottom-2 left-2 right-2 flex flex-col justify-center bg-gradient-to-br ${slide.gradient} px-5 min-[768px]:px-8 transition-opacity duration-500 ${
              idx === current ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <h2 className="max-w-md text-display font-bold text-white drop-shadow min-[768px]:text-3xl">
              {t(slide.titleKey)}
            </h2>
            <p className="mt-2 max-w-sm text-body text-white/80 min-[768px]:text-base">
              {t(slide.subtitleKey)}
            </p>
            <Link href={slide.href} className="mt-4 inline-block w-fit">
              <Button
                size="sm"
                variant="secondary"
                className="bg-card text-card-foreground hover:bg-card"
              >
                {t(slide.ctaKey)}
              </Button>
            </Link>
          </div>
        ))}
        {/* 品牌吉祥物(2026-11-15):首页 banner 右侧常驻,三张轮播共用同一个"小方"。
            1024px 以下不显示 —— banner 与会员卡同排时可用宽度不足,角色会压到标题/CTA。 */}
        <div className="pointer-events-none absolute right-6 bottom-6 z-10 hidden min-[1024px]:block">
          <Xiaofang variant="full" size={120} alt="" priority />
        </div>
      </div>
      {/* 2026-12-13:轮播指示点是「一排切页签」,不是按钮。
          容器 tablist + 子项 tab + aria-selected,读屏会念「第 N 张,共 M 张」,
          而不是把每个小横条念成按钮。 */}
      <div className="mt-3 flex justify-center gap-1.5" role="tablist">
        {SLIDES.map((_, idx) => (
          <button
            key={idx}
            type="button"
            role="tab"
            aria-selected={idx === current}
            onClick={() => goTo(idx)}
            className={`h-1.5 rounded-md transition-all ${
              idx === current ? 'w-6 bg-primary' : 'w-1.5 bg-muted-foreground/30'
            }`}
            aria-label={t('switchTo', { index: idx + 1 })}
          />
        ))}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
