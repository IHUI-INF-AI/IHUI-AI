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
import { useMounted } from '@/hooks/use-mounted'
import { overviewValue, useHomeOverview } from '@/hooks/use-home-overview'
import { DOWNLOADS } from '@/lib/downloads'
import { prefersReducedMotion } from '@/lib/utils'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useChatStore } from '@/stores/chat'
import { useWorkPanelStore } from '@/stores/work-panel'

/**
 * 第 1 页:打字机欢迎语 + 2 CTA
 *
 * 还原自原版 client/src/views/Home.vue 的 first-page 区块。
 * 功能:
 *  - WELCOME IHUI INF . AI 品牌欢迎语(EDIX 字体)
 *  - 打字机效果(typing-text + cursor-blink)轮播 4 句话
 *  - 2 CTA:立即体验 / 了解更多
 *  - prefers-reduced-motion 降级(静态显示首句)
 */

const TYPE_SPEED = 120
const DELETE_SPEED = 60
const FULL_PAUSE = 2000
const SWITCH_PAUSE = 500

function TypewriterHero() {
  const t = useTranslations('marketing.typewriter')
  const tw = useTranslations('marketing.welcome')
  const tb = useTranslations('common')
  const mounted = useMounted()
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
  // 2026-12-12 根治静置高 CPU：右侧内置浏览器面板会整块盖住首页，但下面的打字机
  // 仍在每 40–120ms setState，页面被遮住也持续重渲染（实测单核 31%）。面板打开或
  // 窗口不可见时停表并静态显示首句，关闭/回到前台再恢复。
  const workPanelOpen = useWorkPanelStore((s) => s.open)
  const [docHidden, setDocHidden] = React.useState(false)

  React.useEffect(() => {
    const onVisibility = () => setDocHidden(document.visibilityState === 'hidden')
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // 打字机短语列表(SSR 期间用空数组,挂载后才取真实文案,避免 hydration mismatch)
  const phrases = React.useMemo(() => {
    if (!mounted) return [] as string[]
    return [
      t('content', liveValues),
      t('explore', liveValues),
      t('brand', liveValues),
      t('connect', liveValues),
    ]
  }, [mounted, t, liveValues])

  const [text, setText] = React.useState('')
  const phraseIdxRef = React.useRef(0)
  const charIdxRef = React.useRef(0)
  const deletingRef = React.useRef(false)
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const reduceMotionRef = React.useRef(false)

  const tick = React.useCallback(() => {
    const list = phrases
    if (!list.length) return
    const current = list[phraseIdxRef.current]
    if (!current) {
      phraseIdxRef.current = (phraseIdxRef.current + 1) % list.length
      timerRef.current = setTimeout(tick, SWITCH_PAUSE)
      return
    }
    let speed: number
    if (deletingRef.current) {
      if (charIdxRef.current <= 0) {
        deletingRef.current = false
        phraseIdxRef.current = (phraseIdxRef.current + 1) % list.length
        setText('')
        charIdxRef.current = 0
        speed = SWITCH_PAUSE
      } else {
        charIdxRef.current -= 1
        setText(current.substring(0, charIdxRef.current))
        speed = DELETE_SPEED
      }
    } else {
      setText(current.substring(0, charIdxRef.current + 1))
      charIdxRef.current += 1
      if (charIdxRef.current >= current.length) {
        deletingRef.current = true
        speed = FULL_PAUSE
      } else {
        speed = TYPE_SPEED
      }
    }
    timerRef.current = setTimeout(tick, speed)
  }, [phrases])

  React.useEffect(() => {
    if (!mounted || phrases.length === 0) return
    const reduceMotion = prefersReducedMotion()
    reduceMotionRef.current = reduceMotion
    // 被工作区面板遮住 / 窗口最小化时不再驱动 React 状态机。
    if (reduceMotion || workPanelOpen || docHidden) {
      setText(phrases[0] ?? '')
      return
    }
    timerRef.current = setTimeout(tick, SWITCH_PAUSE)
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [mounted, phrases, tick, workPanelOpen, docHidden])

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
      <p className="mt-4 min-h-[1.75rem] w-full max-w-full break-words text-base text-foreground/80 min-[768px]:mt-6 min-[768px]:text-lg">
        <span>{text}</span>
        {!reduceMotionRef.current && !workPanelOpen && !docHidden && (
          <span
            className="ml-0.5 inline-block w-[2px] animate-pulse bg-foreground align-middle"
            aria-hidden
          >
            &nbsp;
          </span>
        )}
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
      <TypewriterHero />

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
