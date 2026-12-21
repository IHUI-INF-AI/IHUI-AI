// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { MessageSquare, GraduationCap, Terminal } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { BrandSlogan } from '@/components/brand/BrandSlogan'
import { overviewValue, useHomeOverview } from '@/hooks/use-home-overview'
import { DOWNLOADS } from '@/lib/downloads'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useChatStore } from '@/stores/chat'

/**
 * 第 1 页:品牌主标 + 副标 + 3 个 CTA
 *
 * 2026-12-21 首页瘦身:去掉原来的 4 句轮播打字机(带动画光标)。
 * 轮播短语与副标信息重复,还让首屏多出一行常驻重渲染(被遮罩时也要停表防 CPU 空转),
 * 首屏只保留「专业 AI 总管」一句硬信息,让访客把注意力留给下方 10 大能力领域速览。
 */

function HeroHeadline() {
  const tw = useTranslations('marketing.welcome')
  const tb = useTranslations('common')
  const overview = useHomeOverview()
  const liveValues = React.useMemo(
    () => ({
      platforms: DOWNLOADS.length,
      models: overviewValue(overview?.models),
      apis: overviewValue(overview?.apis),
      agents: overviewValue(overview?.agents),
    }),
    [overview],
  )
  return (
    <div className="flex w-full min-w-0 max-w-full flex-col items-center justify-center text-center">
      <h1 className="max-w-full break-words font-edix text-lg font-bold tracking-tight text-primary min-[480px]:text-display min-[768px]:text-3xl min-[1024px]:text-4xl">
        WELCOME IHUI INF . AI
      </h1>
      {/* 平台口号(2026-12-01 立):紧贴 WELCOME 主标做字标,先立品牌再做副标信息,
          取 common 同一条词条,避免首页与 AI 面板各写一份文案。 */}
      <BrandSlogan text={tb('brandSlogan')} size="hero" className="mt-3 min-[768px]:mt-4" />
      <p className="mt-3 w-full max-w-full break-words section-title-sm tracking-tight text-foreground/90 min-[768px]:mt-4 min-[768px]:text-base">
        {tw('brandSubtitle', liveValues)}
      </p>
    </div>
  )
}

export function TypewriterHeroSection() {
  const t = useTranslations('marketing')
  const router = useRouter()
  const openPanel = useAiPanelStore((s) => s.openPanel)

  // 2026-09-08 改:不再跳转 /ask(问答社区),改为拉起 AI 侧边面板 + 预填「你是什么模型？」
  // 并自动发送(draftInput + draftAutoSend 由 MessageInput 消费),直接发起对话
  const handleOpenChat = () => {
    useChatStore.setState({ draftInput: '你是什么模型？', draftAutoSend: true })
    openPanel()
  }
  const handleLearnMore = () => router.push('/learn')

  return (
    // 2026-07-20 改:去掉 py-8 min-[768px]:py-12(父容器已用 pt-8 min-[768px]:pt-12 留顶间距,
    // 内部再叠加 48px 顶部 padding 会导致内容"悬空居中",hero 视觉不主导)
    <div className="flex w-full flex-col items-center gap-6">
      <HeroHeadline />

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button size="lg" onClick={handleOpenChat} aria-label={t('typewriter.ctaPrimary')}>
          <MessageSquare className="mr-1.5 h-4 w-4" />
          {t('typewriter.ctaPrimary')}
        </Button>
        <Button
          size="lg"
          variant="outline"
          onClick={handleLearnMore}
          aria-label={t('typewriter.ctaSecondary')}
        >
          <GraduationCap className="mr-1.5 h-4 w-4" />
          {t('typewriter.ctaSecondary')}
        </Button>
        {/* 2026-12-06 新增:首页直挂「开发者接入」。
           注:目标手册页在并发合并中已补入 HEAD，旧判"死链"作废，恢复原指向。 */}
        <Button
          size="lg"
          variant="outline"
          onClick={() => router.push('/docs/manual/developer-access')}
          aria-label="开发者接入"
        >
          <Terminal className="mr-1.5 h-4 w-4" />
          开发者接入
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
