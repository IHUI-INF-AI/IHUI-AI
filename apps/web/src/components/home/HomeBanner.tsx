// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowRight, BookOpen, ClipboardCheck, MonitorPlay, type LucideIcon } from 'lucide-react'
import { Button } from '@ihui/ui-react'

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
      className="relative flex min-h-[184px] flex-1 flex-col overflow-hidden bg-slate-950 min-[640px]:min-h-[192px]"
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
              className="pointer-events-none absolute inset-0 opacity-35"
              style={{
                backgroundImage: 'radial-gradient(rgba(255,255,255,0.18) 1px, transparent 1px)',
                backgroundSize: '16px 16px',
              }}
              aria-hidden="true"
            />
            <div
              className={`pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-2xl blur-3xl ${slide.glow}`}
              aria-hidden="true"
            />
            <div
              className={`pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-2xl opacity-70 blur-3xl ${slide.glow}`}
              aria-hidden="true"
            />
            <div className="relative z-10 flex h-full items-center gap-4 px-5 py-4 min-[640px]:gap-8 min-[640px]:px-8 min-[640px]:py-5">
              <div className="min-w-0 flex-1">
                <div className="flex w-fit items-center gap-2 rounded-md bg-white/10 px-2 py-1 text-label font-medium leading-none text-white/85 backdrop-blur-sm">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{`0${idx + 1} / 0${SLIDES.length}`}</span>
                </div>
                <h2 className="mt-2 max-w-[460px] text-heading font-bold leading-tight tracking-tight text-white min-[640px]:text-display">
                  {t(slide.titleKey)}
                </h2>
                <p className="mt-1 line-clamp-1 max-w-[420px] text-body-sm text-white/75 min-[640px]:text-body">
                  {t(slide.subtitleKey)}
                </p>
                <Button
                  asChild
                  size="sm"
                  variant="bare"
                  className="mt-3 w-fit bg-white px-3.5 text-label font-semibold text-slate-900 shadow-elevation-sm hover:bg-white/90"
                >
                  <Link href={slide.href}>
                    <span>{t(slide.ctaKey)}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
              <div
                className="relative hidden h-28 w-28 shrink-0 items-center justify-center min-[420px]:flex min-[640px]:h-32 min-[640px]:w-40"
                aria-hidden="true"
              >
                <span className="absolute right-1 top-1/2 h-24 w-24 -translate-y-1/2 rotate-12 rounded-2xl border border-line-inverse bg-white/[0.04] min-[640px]:right-4 min-[640px]:h-28 min-[640px]:w-28" />
                <span className="absolute right-4 top-1/2 h-20 w-20 -translate-y-1/2 -rotate-6 rounded-2xl border border-line-inverse bg-white/[0.06] shadow-elevation-sm backdrop-blur-sm min-[640px]:right-9 min-[640px]:h-24 min-[640px]:w-24" />
                <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-white shadow-elevation-sm backdrop-blur-md min-[640px]:h-14 min-[640px]:w-14">
                  <Icon className="h-6 w-6 min-[640px]:h-7 min-[640px]:w-7" aria-hidden="true" />
                </span>
                <span className="absolute right-0 top-3 h-2 w-2 rotate-45 rounded-md bg-white/40" />
                <span className="absolute bottom-4 left-1 h-1.5 w-6 -rotate-12 rounded-md bg-white/20" />
              </div>
            </div>
          </div>
        )
      })}
      {/* 轮播指示器:容器 tablist + 子项 tab + aria-selected,读屏可识别 */}
      <div className="absolute bottom-3 right-4 z-20 flex items-center gap-0.5" role="tablist">
        {SLIDES.map((_, idx) => (
          <Button
            variant="bare"
            size="auto"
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
                idx === current ? 'w-6 bg-white' : 'w-2.5 bg-white/35'
              }`}
            />
          </Button>
        ))}
      </div>
    </div>
  )
}
