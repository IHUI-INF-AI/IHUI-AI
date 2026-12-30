// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 顶部标签栏 Xiaofang 启动钮(平台独占:Windows 桌面端)。
 *
 * 顶部标签栏小方启动器的交互约定(第一百二十六批):
 *  - 图标放在顶部标签栏最左侧(搜索按钮前面第一个),不占侧栏底部头像行;
 *  - 默认态是精修雾紫灰方块,沿用顶栏 36×36 圆角基线,不发光、不画黑圆盘;
 *  - 鼠标悬停停留约 0.14 秒后,由桌面壳把真实协作条 HUD 从方块位置自然展开到顶部目标位置(单一真相源);
 *    指针可继续移入操作 HUD,移出后收起;快速扫过不触发;HUD 已显示或工作中不重复唤出;
 *  - 收起态点击直接复用 desktop_hud_action('wake') 唤醒小方并自动开麦,把后续操作交给 AI;
 *    电脑控制未开启时先打开本机桌面操控设置,不绕过安全开关;
 *  - 可见态点击收起协作条;工作中点击急停;悬停提示带当前快捷键。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Square } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { TOPBAR_BTN_BASE } from '@/lib/nav-styles'
import {
  buildXiaofangPeekAction,
  getDesktopXiaofangLauncherState,
  runDesktopHudAction,
  toggleDesktopXiaofangLauncher,
  type DesktopXiaofangLauncherState,
} from '@/lib/desktop-hud-voice'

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
  const [state, setState] = React.useState<DesktopXiaofangLauncherState>(INITIAL_STATE)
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
    const button = buttonRef.current
    if (!button) return
    const rect = button.getBoundingClientRect()
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    peekStartedRef.current = true
    void runDesktopHudAction(
      buildXiaofangPeekAction(rect, {
        screenX: window.screenX ?? 0,
        screenY: window.screenY ?? 0,
        devicePixelRatio: window.devicePixelRatio || 1,
        instant: reduceMotion,
      }),
    )
  }, [])

  const cancelPeekIfNeeded = React.useCallback(() => {
    if (!peekStartedRef.current) return
    peekStartedRef.current = false
    void runDesktopHudAction('peek-cancel')
  }, [])

  const handlePointerEnter = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'touch') return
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
  }, [refresh, clearHoverTimer])

  const handleClick = async () => {
    hoveringRef.current = false
    clearHoverTimer()
    cancelPeekIfNeeded()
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

  const label = state.working
    ? t('desktopXiaofangLauncherStop')
    : state.visible
      ? t('desktopXiaofangHide')
      : state.computerEnabled
        ? t('desktopXiaofangOpen')
        : t('desktopXiaofangSettings')
  const hint =
    state.working || state.visible || state.computerEnabled ? `${label} · ${state.shortcut}` : label

  return (
    <Tooltip content={hint} side="bottom">
      <Button
        ref={buttonRef}
        variant="bare"
        size="icon-lg"
        type="button"
        aria-label={hint}
        aria-expanded={state.working ? undefined : state.visible}
        data-testid="topbar-xiaofang-launcher"
        data-topbar-lead=""
        data-state={state.working ? 'working' : state.visible ? 'visible' : 'closed'}
        data-auto-ready={state.computerEnabled ? 'true' : 'false'}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerLeave}
        onClick={() => void handleClick()}
        className={cn(
          TOPBAR_BTN_BASE,
          'xiaofang-entry relative overflow-visible rounded-md p-0 motion-reduce:transition-none',
          state.working && 'xiaofang-entry--working',
        )}
      >
        {state.working ? (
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
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
