// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Sparkles, ArrowDown, Send } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { BrandSlogan } from '@/components/brand/BrandSlogan'
import { TELEGRAM_COMMUNITY_URL } from '@/components/marketing/footer-data'
import { overviewValue, useHomeOverview } from '@/hooks/use-home-overview'
import { DOWNLOADS } from '@/lib/downloads'
import { useAiPanelStore } from '@/stores/ai-panel'

/**
 * 第 1 页：品牌主标 + 副标 + 一句价值句 + 主 CTA / 官方飞机群入口 / 能力探索
 *
 * 2026-12-21 首屏瘦身（李总批准的最优组合）：
 *  - 原打字机 4 句轮播改为一句静态价值句（explore 词条去掉与第 4 屏 ROI 重复的「省 ¥18 万/年」），
 *    同时消掉每 40–120ms 一次的 setState 定时器
 *  - 「开发者接入」按钮下沉到第 2 屏能力全景「开发者平台」领域卡
 */

function TypewriterHero() {
  const t = useTranslations('marketing.typewriter')
  const tw = useTranslations('marketing.welcome')
  const tb = useTranslations('common')
  const overview = useHomeOverview()
  const liveValues = React.useMemo(
    () => ({
      platforms: DOWNLOADS.length,
      models: overviewValue(overview?.models),
      apis: overviewValue(overview?.apis),
    }),
    [overview],
  )

  return (
    <div className="flex w-full min-w-0 max-w-full flex-1 flex-col items-center justify-center text-center">
      <h1 className="max-w-full break-words font-edix text-lg font-bold tracking-tight text-primary min-[480px]:text-display min-[768px]:text-3xl min-[1024px]:text-4xl">
        WELCOME IHUI INF . AI
      </h1>
      {/* 平台口号(2026-12-01 立):紧贴 WELCOME 主标做字标,先立品牌再做副标信息,
          取 common 同一条词条,避免首页与 AI 面板各写一份文案。 */}
      <BrandSlogan text={tb('brandSlogan')} size="hero" className="mt-3 min-[768px]:mt-4" />
      <p className="mt-3 w-full max-w-full break-words section-title-sm tracking-tight text-foreground/90 min-[768px]:mt-4 min-[768px]:text-base">
        {tw('brandSubtitle', liveValues)}
      </p>
      <p className="mt-4 w-full max-w-full break-words text-base text-foreground/80 min-[768px]:mt-6 min-[768px]:text-lg">
        {t('explore', liveValues)}
      </p>
    </div>
  )
}

export function TypewriterHeroSection() {
  const t = useTranslations('marketing')
  const openMaster = useAiPanelStore((s) => s.openMaster)

  // 2026-12-21 首屏 CTA 重做：不再发「你是什么模型？」这种无意义问题，
  // 主按钮直接唤起 AI 总管并把焦点送到输入框，用户开口就能派活。
  const handleStart = () => {
    openMaster()
    if (typeof window === 'undefined') return
    let tries = 0
    const focusInput = () => {
      const inputs = Array.from(
        document.querySelectorAll<HTMLTextAreaElement>('[data-testid="master-assistant-panel"] textarea')
      )
      const input = inputs.find((el) => el.offsetWidth > 0 || el.offsetHeight > 0) ?? inputs[0]
      if (input) {
        input.focus()
        return
      }
      if (tries++ < 80) window.setTimeout(focusInput, 50)
    }
    window.setTimeout(focusInput, 0)
  }
  // 次按钮不再跳去在线学习页，而是直达第 2 屏「能力全景」，
  // 让第一次来的人先看清 10 大领域 96 项能力再决定用哪个。
  // 注：内置 WebView 里 smooth 滚动会被 scroll-snap 吃掉，这里用即时定位保证必达。
  const handleExplore = () => {
    document.getElementById('home-page-2')?.scrollIntoView({ block: 'start' })
  }

  return (
    // 2026-07-20 改:去掉 py-8 min-[768px]:py-12(父容器已用 pt-8 min-[768px]:pt-12 留顶间距,
    // 内部再叠加 48px 顶部 padding 会导致内容"悬空居中",hero 视觉不主导)
    <div className="flex w-full flex-col items-center gap-10 min-[768px]:gap-12">
      <TypewriterHero />

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button size="lg" onClick={handleStart} aria-label={t('typewriter.ctaPrimary')}>
          <Sparkles className="mr-1.5 h-4 w-4" />
          {t('typewriter.ctaPrimary')}
        </Button>
        <Button size="lg" variant="secondary" asChild>
          <a
            href={TELEGRAM_COMMUNITY_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('typewriter.ctaTelegram')}
            data-testid="hero-telegram-community"
          >
            <Send className="mr-1.5 h-4 w-4" />
            {t('typewriter.ctaTelegram')}
          </a>
        </Button>
        <Button
          size="lg"
          variant="outline"
          onClick={handleExplore}
          aria-label={t('typewriter.ctaSecondary')}
        >
          <ArrowDown className="mr-1.5 h-4 w-4" />
          {t('typewriter.ctaSecondary')}
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
