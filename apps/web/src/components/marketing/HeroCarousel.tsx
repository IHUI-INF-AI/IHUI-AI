// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowRight, Sparkles } from 'lucide-react'
import { Button } from '@ihui/ui-react'

interface Slide {
  /** i18n key 后缀(自动拼接到 namespace) */
  titleKey: string
  subtitleKey: string
  ctaKey: string
  href: string
  gradient: string
}

/**
 * 默认 slides 配置 - 营销首页用 marketing.hero 命名空间
 * 5 张:企业服务 / 课程 / 直播 / 智能体 / 资讯
 */
const DEFAULT_SLIDES: Slide[] = [
  {
    titleKey: 'slide1Title',
    subtitleKey: 'slide1Subtitle',
    ctaKey: 'slide1Cta',
    href: '/enterprise',
    gradient: 'from-primary/85 via-primary/65 to-emerald-400/50',
  },
  {
    titleKey: 'slide2Title',
    subtitleKey: 'slide2Subtitle',
    ctaKey: 'slide2Cta',
    href: '/learn',
    gradient: 'from-violet-600/80 via-purple-500/60 to-indigo-400/45',
  },
  {
    titleKey: 'slide3Title',
    subtitleKey: 'slide3Subtitle',
    ctaKey: 'slide3Cta',
    href: '/live',
    gradient: 'from-sky-600/80 via-blue-500/60 to-cyan-400/45',
  },
  {
    titleKey: 'slide4Title',
    subtitleKey: 'slide4Subtitle',
    ctaKey: 'slide4Cta',
    href: '/agents',
    gradient: 'from-rose-600/80 via-pink-500/60 to-orange-400/45',
  },
  {
    titleKey: 'slide5Title',
    subtitleKey: 'slide5Subtitle',
    ctaKey: 'slide5Cta',
    href: '/news',
    gradient: 'from-emerald-600/80 via-teal-500/60 to-green-400/45',
  },
]

interface HeroCarouselProps {
  /** 自定义 slides,默认用营销首页 5 张配置 */
  slides?: Slide[]
  /** i18n 命名空间,默认 'marketing.hero' */
  namespace?: string
}

export function HeroCarousel({
  slides = DEFAULT_SLIDES,
  namespace = 'marketing.hero',
}: HeroCarouselProps) {
  const t = useTranslations(namespace)
  const [current, setCurrent] = React.useState(0)
  const [paused, setPaused] = React.useState(false)

  React.useEffect(() => {
    if (paused) return
    const timer = setInterval(() => {
      setCurrent((c) => (c + 1) % slides.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [paused, slides.length])

  return (
    <div
      className="relative flex min-h-[420px] overflow-hidden ui-card rounded-lg border bg-card shadow-elevation-sm min-[768px]:min-h-[480px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* 幻灯片 */}
      {slides.map((slide, idx) => (
        <div
          key={idx}
          inert={idx !== current}
          className={`absolute top-4 bottom-4 left-4 right-4 flex flex-col justify-center bg-gradient-to-br ${slide.gradient} px-6 transition-opacity duration-700 min-[768px]:px-16 ${
            idx === current ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <h2 className="line-clamp-2 max-w-2xl text-display font-bold text-white drop-shadow-lg min-[768px]:text-3xl min-[1024px]:text-5xl">
            {t(slide.titleKey)}
          </h2>
          <p className="mt-3 line-clamp-2 max-w-xl text-body text-white/85 min-[768px]:text-lg">
            {t(slide.subtitleKey)}
          </p>
          <Link href={slide.href} className="mt-6 inline-block w-fit">
            <Button
              size="lg"
              variant="secondary"
              className="bg-card/95 text-card-foreground hover:bg-card"
            >
              {t(slide.ctaKey)}
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </Link>
        </div>
      ))}

      {/* 品牌标识 */}
      <div className="absolute left-6 top-5 z-10 flex items-center gap-2 text-white/90">
        <Sparkles className="h-5 w-5" />
        <span className="whitespace-nowrap text-body font-medium tracking-wide">
          {t('brandLabel')}
        </span>
      </div>

      {/* 右侧 5 个分页指示器 */}
      <div className="absolute right-5 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-2.5">
        {slides.map((_, idx) => (
          <button
            key={idx}
            onClick={() => setCurrent(idx)}
            aria-label={t('switchTo', { index: idx + 1 })}
            className={`group relative flex items-center transition-all ${
              idx === current ? 'h-10 w-2.5' : 'h-2.5 w-2.5'
            }`}
          >
            <span
              className={`block h-full w-full rounded-md transition-all ${
                idx === current ? 'bg-card' : 'bg-card/40 hover:bg-card/70'
              }`}
            />
          </button>
        ))}
      </div>

      {/* 底部进度条：底轨不画静态细线，只保留进度填充 */}
      <div className="absolute bottom-0 left-0 h-1 w-full">
        <div
          key={current}
          className={`h-full bg-card/85 ${paused ? '' : 'animate-hero-progress'}`}
        />
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
