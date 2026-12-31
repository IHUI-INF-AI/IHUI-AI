// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 顶部标签栏 Xiaofang 启动钮(全端显示:Windows 桌面壳走协作条 HUD;浏览器端走同源实时语音胶囊)。
 *
 * 顶部标签栏小方启动器的交互约定(第一百二十六批;2027-01-01 浏览器端接入):
 *  - 图标放在顶部标签栏最左侧(搜索按钮前面第一个),不占侧栏底部头像行;
 *  - 默认态是精修雾紫灰方块,沿用顶栏 36×36 圆角基线,不发光、不画黑圆盘;
 *  - 鼠标悬停停留约 0.14 秒后,由桌面壳把真实协作条 HUD 从方块位置自然展开到顶部目标位置(单一真相源);
 *    指针可继续移入操作 HUD,移出后收起;快速扫过不触发;HUD 已显示或工作中不重复唤出;
 *  - 收起态点击直接复用 desktop_hud_action('wake') 唤醒小方并自动开麦,把后续操作交给 AI;
 *    电脑控制未开启时先打开本机桌面操控设置,不绕过安全开关;
 *  - 可见态点击收起协作条;工作中点击急停;悬停提示带当前快捷键;
 *  - 浏览器端(无桌面壳):按钮照常显示,点击开关同一枚实时语音胶囊(复用 RealtimeVoiceDialog,
 *    与手机端语音按钮同源,锚定在顶栏小方按钮下方展开、左缘对齐入口,隐藏桌面专属「后台看屏」开关),
 *    展开即自动开麦(对齐桌面收起点一下直接开说的用法,免去再点一次麦克风的中间步);
 *    悬停不向桌面壳发 peek、不轮询桌面状态、不显示桌面专属快捷键。
 */
import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { Square } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { useTauriIpcReady } from '@/hooks/use-desktop'
import { cn } from '@/lib/utils'
import { TOPBAR_BTN_BASE } from '@/lib/nav-styles'
import {
  buildXiaofangPeekAction,
  getDesktopXiaofangLauncherState,
  runDesktopHudAction,
  toggleDesktopXiaofangLauncher,
  type DesktopXiaofangLauncherState,
} from '@/lib/desktop-hud-voice'

// 与 MobileVoiceFab 同口径:点开才加载实时语音整套代码,不把语音栈塞进首屏。
const RealtimeVoiceDialog = dynamic(
  () => import('@/components/chat/realtime-voice-dialog').then((m) => m.RealtimeVoiceDialog),
  { ssr: false },
)

const INITIAL_STATE: DesktopXiaofangLauncherState = {
  visible: false,
  working: false,
  shortcut: 'Ctrl+Alt+H',
  computerEnabled: true,
}

/** 悬停意图停留时长:约 0.14 秒,避免鼠标快速扫过顶栏时误唤出协作条。 */
const HOVER_PEEK_DELAY_MS = 140

export function XiaofangLauncher() {
  const t = useTranslations('nav')
  /** 是否桌面壳(Tauri)已就绪:是 → 走既有 desktop_hud_action 状态机;否(浏览器)→ 走本地胶囊开关。 */
  const isDesktop = useTauriIpcReady()
  const [state, setState] = React.useState<DesktopXiaofangLauncherState>(INITIAL_STATE)
  /** 浏览器端(无桌面壳)点击开关的实时语音胶囊:与桌面协作条同源,复用 RealtimeVoiceDialog。 */
  const [capsuleOpen, setCapsuleOpen] = React.useState(false)
  /** 首次点开后才挂载语音组件(避免未用时加载语音栈);关闭时保持挂载到收回动画播完再卸载。 */
  const [capsuleMounted, setCapsuleMounted] = React.useState(false)
  const aliveRef = React.useRef(true)
  const stateRef = React.useRef(state)
  const buttonRef = React.useRef<HTMLButtonElement | null>(null)
  const hoverTimerRef = React.useRef<number | null>(null)
  const hoveringRef = React.useRef(false)
  const peekStartedRef = React.useRef(false)

  stateRef.current = state

  const refresh = React.useCallback(async () => {
    const next = await getDesktopXiaofangLauncherState()
    if (aliveRef.current && next) setState(next)
  }, [])

  const clearHoverTimer = React.useCallback(() => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
  }, [])

  const requestPeek = React.useCallback(() => {
    if (!isDesktop) return
    const button = buttonRef.current
    if (!button) return
    const rect = button.getBoundingClientRect()
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light'
    peekStartedRef.current = true
    void runDesktopHudAction(buildXiaofangPeekAction(rect, { instant: reduceMotion, theme }))
  }, [isDesktop])

  const cancelPeekIfNeeded = React.useCallback(() => {
    if (!peekStartedRef.current) return
    peekStartedRef.current = false
    void runDesktopHudAction('peek-cancel')
  }, [])

  const handlePointerEnter = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'touch') return
    // 浏览器端没有桌面 HUD 协作条可悬停唤出:不挂 peek 计时器,只保留 Tooltip 提示。
    if (!isDesktop) return
    hoveringRef.current = true
    const current = stateRef.current
    if (current.working || current.visible || !current.computerEnabled) return
    clearHoverTimer()
    hoverTimerRef.current = window.setTimeout(() => {
      hoverTimerRef.current = null
      if (!hoveringRef.current) return
      const latest = stateRef.current
      if (latest.working || latest.visible || !latest.computerEnabled) return
      requestPeek()
    }, HOVER_PEEK_DELAY_MS)
  }

  const handlePointerLeave = () => {
    hoveringRef.current = false
    clearHoverTimer()
    cancelPeekIfNeeded()
  }

  React.useEffect(() => {
    aliveRef.current = true
    // 浏览器端没有桌面壳可问:不轮询 launcher-status,按钮状态由本地 capsuleOpen 派生。
    if (!isDesktop) {
      return () => {
        aliveRef.current = false
      }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), 2000)
    return () => {
      aliveRef.current = false
      window.clearInterval(timer)
      clearHoverTimer()
      if (peekStartedRef.current) {
        peekStartedRef.current = false
        void runDesktopHudAction('peek-cancel')
      }
    }
  }, [isDesktop, refresh, clearHoverTimer])

  // 浏览器端弹层体验:胶囊展开后点击页面其它区域自动收回(点小方按钮本身仍走 toggle,不在这里关)。
  React.useEffect(() => {
    if (isDesktop || !capsuleOpen) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (buttonRef.current?.contains(target)) return
      if (target.closest('[data-testid="realtime-voice-root"]')) return
      setCapsuleOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [isDesktop, capsuleOpen])

  const handleClick = async () => {
    hoveringRef.current = false
    clearHoverTimer()
    cancelPeekIfNeeded()
    // 浏览器端:点一下打开实时语音胶囊,再点收起(与桌面「点一下开协作条、再点收起」同语义)。
    if (!isDesktop) {
      setCapsuleMounted(true)
      setCapsuleOpen((prev) => !prev)
      return
    }
    if (state.working) {
      await runDesktopHudAction('stop')
      const next = await getDesktopXiaofangLauncherState()
      if (aliveRef.current && next) setState(next)
      return
    }
    if (!state.visible && !state.computerEnabled) {
      await runDesktopHudAction('settings')
      return
    }
    if (!state.visible) {
      const woke = await runDesktopHudAction('wake')
      if (woke) {
        if (aliveRef.current) setState((prev) => ({ ...prev, visible: true }))
        return
      }
    }
    const next = await toggleDesktopXiaofangLauncher()
    if (aliveRef.current && next) setState(next)
  }

  // 展示态口径统一:桌面取桌面壳状态;浏览器取本地胶囊开关,不显示桌面专属快捷键。
  const visible = isDesktop ? state.visible : capsuleOpen
  const working = isDesktop ? state.working : false
  const computerEnabled = isDesktop ? state.computerEnabled : true
  const shortcut = isDesktop ? state.shortcut : ''
  const label = working
    ? t('desktopXiaofangLauncherStop')
    : visible
      ? t('desktopXiaofangHide')
      : computerEnabled
        ? t('desktopXiaofangOpen')
        : t('desktopXiaofangSettings')
  const hint =
    working || visible || computerEnabled ? (shortcut ? `${label} · ${shortcut}` : label) : label

  return (
    <>
      <Tooltip content={hint} side="bottom">
        <Button
          ref={buttonRef}
          variant="icon-muted"
          size="icon-lg"
          type="button"
          aria-label={hint}
          aria-expanded={working ? undefined : visible}
          data-testid="topbar-xiaofang-launcher"
          data-topbar-lead=""
          data-state={working ? 'working' : visible ? 'visible' : 'closed'}
          data-auto-ready={computerEnabled ? 'true' : 'false'}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
          onPointerCancel={handlePointerLeave}
          onClick={() => void handleClick()}
          className={cn("relative", TOPBAR_BTN_BASE, working && 'xiaofang-entry--working')}
        >
          {working ? (
            <Square className="relative z-[1] h-3.5 w-3.5 fill-current" />
          ) : (
            <span className="xiaofang-entry-bars" aria-hidden="true">
              <span className="xiaofang-entry-bar" />
              <span className="xiaofang-entry-bar" />
              <span className="xiaofang-entry-bar" />
              <span className="xiaofang-entry-bar" />
            </span>
          )}
        </Button>
      </Tooltip>
      {/* 浏览器端:小方协作条在网页里的同源载体 = 既有实时语音胶囊(与 MobileVoiceFab 同一组件)。
          锚定顶栏小方按钮、向下展开(anchorPlacement="below"):固定在屏幕底部中间会压住页面内容;
          首次点开才挂载并自动开麦(与桌面点击小方直接开说同语义),关闭时等收回动画播完(onExitComplete)再卸载;隐藏桌面专属「后台看屏」开关。 */}
      {!isDesktop && capsuleMounted && (
        <RealtimeVoiceDialog
          open={capsuleOpen}
          autoStart
          anchorRef={buttonRef}
          anchorPlacement="below"
          showBackgroundWatch={false}
          onClose={() => setCapsuleOpen(false)}
          onExitComplete={() => setCapsuleMounted(false)}
        />
      )}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
