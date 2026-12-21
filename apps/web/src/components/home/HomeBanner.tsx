// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowRight, BookOpen, ClipboardCheck, MonitorPlay, type LucideIcon } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { Xiaofang } from '@/components/brand/Xiaofang'

interface Slide {
  titleKey: string
  subtitleKey: string
  ctaKey: string
  href: string
  gradient: string
  glow: string
  icon: LucideIcon
}

const SLIDES: Slide[] = [
  {
    titleKey: 'slide1Title',
    subtitleKey: 'slide1Subtitle',
    ctaKey: 'slide1Cta',
    href: '/learn',
    gradient: 'from-slate-950 via-sky-900 to-indigo-900',
    glow: 'bg-sky-400/25',
    icon: BookOpen,
  },
  {
    titleKey: 'slide2Title',
    subtitleKey: 'slide2Subtitle',
    ctaKey: 'slide2Cta',
    href: '/live',
    gradient: 'from-slate-950 via-teal-900 to-emerald-900',
    glow: 'bg-emerald-400/25',
    icon: MonitorPlay,
  },
  {
    titleKey: 'slide3Title',
    subtitleKey: 'slide3Subtitle',
    ctaKey: 'slide3Cta',
    href: '/exam',
    gradient: 'from-slate-950 via-violet-900 to-indigo-900',
    glow: 'bg-violet-400/25',
    icon: ClipboardCheck,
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
    }, 4500)
    return () => clearInterval(timer)
  }, [paused])

  const goTo = (idx: number) => setCurrent(idx)

  return (
    <div
      className="relative flex min-h-[288px] flex-1 flex-col overflow-hidden bg-slate-950"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
    >
      {SLIDES.map((slide, idx) => {
        const Icon = slide.icon
        return (
          <div
            key={slide.href}
            inert={idx !== current}
            className={`absolute inset-0 transition-opacity duration-700 ease-out ${
              idx === current ? 'opacity-100' : 'opacity-0'
            }`}
            aria-hidden={idx !== current}
          >
            <div className={`absolute inset-0 bg-gradient-to-br ${slide.gradient}`} />
            <div
              className={`pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-2xl blur-3xl ${slide.glow}`}
            />
            <div
              className={`pointer-events-none absolute -bottom-24 left-1/4 h-56 w-56 rounded-2xl opacity-70 blur-3xl ${slide.glow}`}
            />
            <div className="relative z-10 flex h-full flex-col justify-center px-6 py-8 pb-12 min-[640px]:px-10 min-[1200px]:pr-44 min-[1536px]:pr-40">
              <div className="mb-4 flex w-fit items-center gap-2 rounded-md bg-white/10 px-2.5 py-1 text-label font-medium text-white/85 backdrop-blur-sm">
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{`0${idx + 1} / 0${SLIDES.length}`}</span>
              </div>
              <h2 className="max-w-[460px] text-display font-bold tracking-tight text-white min-[640px]:text-display-lg">
                {t(slide.titleKey)}
              </h2>
              <p className="mt-3 max-w-[400px] text-body leading-6 text-white/75">
                {t(slide.subtitleKey)}
              </p>
              <Button
                asChild
                size="sm"
                variant="bare"
                className="mt-6 w-fit bg-white px-4 text-xs font-semibold text-slate-900 shadow-elevation-sm hover:bg-white/90"
              >
                <Link href={slide.href}>
                  <span>{t(slide.ctaKey)}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
            {/* 容器够宽时显示轻量图标水印,避免与主文案抢空间 */}
            <div className="pointer-events-none absolute right-5 top-6 hidden text-white/15 min-[560px]:block min-[1200px]:hidden">
              <Icon className="h-24 w-24" strokeWidth={1} aria-hidden="true" />
            </div>
          </div>
        )
      })}
      {/* 品牌吉祥物:窄容器隐藏,避免与标题/CTA 抢空间 */}
      <div className="pointer-events-none absolute right-5 bottom-8 z-10 hidden min-[1200px]:block">
        <Xiaofang variant="full" size={112} alt="" priority />
      </div>
      {/* 轮播指示器:容器 tablist + 子项 tab + aria-selected,读屏可识别 */}
      <div
        className="absolute bottom-4 left-6 z-20 flex items-center gap-1 min-[640px]:left-10"
        role="tablist"
      >
        {SLIDES.map((_, idx) => (
          <button
            key={idx}
            type="button"
            role="tab"
            aria-selected={idx === current}
            onClick={() => goTo(idx)}
            className="flex h-5 items-center px-0.5"
            aria-label={t('switchTo', { index: idx + 1 })}
          >
            <span
              className={`block h-1.5 rounded-md transition-all duration-300 ${
                idx === current ? 'w-7 bg-white' : 'w-3 bg-white/35'
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  )
}
