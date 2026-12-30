// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 顶部标签栏 Xiaofang 启动钮(平台独占:Windows 桌面端)。
 *
 * 顶部标签栏小方启动器的交互约定:
 *  - 图标放在顶部标签栏最左侧(搜索按钮前面第一个),不占侧栏底部头像行;
 *  - 收起态做成主色核心 + 旋转光环 + 呼吸脉冲 + 声波条律动,在一排图标里一眼可辨;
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

export function XiaofangLauncher() {
  const t = useTranslations('nav')
  const [state, setState] = React.useState<DesktopXiaofangLauncherState>(INITIAL_STATE)
  const aliveRef = React.useRef(true)

  const refresh = React.useCallback(async () => {
    const next = await getDesktopXiaofangLauncherState()
    if (aliveRef.current && next) setState(next)
  }, [])

  React.useEffect(() => {
    aliveRef.current = true
    void refresh()
    const timer = window.setInterval(() => void refresh(), 2000)
    return () => {
      aliveRef.current = false
      window.clearInterval(timer)
    }
  }, [refresh])

  const handleClick = async () => {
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
        variant="bare"
        size="icon-lg"
        type="button"
        aria-label={hint}
        aria-expanded={state.working ? undefined : state.visible}
        data-testid="topbar-xiaofang-launcher"
        data-topbar-lead=""
        data-state={state.working ? 'working' : state.visible ? 'visible' : 'closed'}
        data-auto-ready={state.computerEnabled ? 'true' : 'false'}
        onClick={() => void handleClick()}
        className={cn(
          TOPBAR_BTN_BASE,
          'xiaofang-launcher relative isolate overflow-visible rounded-full border-0 bg-primary p-0 text-primary-foreground shadow-none transition-transform duration-200 hover:scale-105 hover:bg-primary/90 active:scale-95 motion-reduce:transition-none motion-reduce:hover:scale-100',
          state.working && 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        )}
      >
        <span aria-hidden="true" className="xiaofang-launcher-halo" />
        <span aria-hidden="true" className="xiaofang-launcher-ping" />
        <span
          aria-hidden="true"
          className="xiaofang-launcher-ping xiaofang-launcher-ping-delayed"
        />
        {state.working ? (
          <Square className="relative z-[1] h-3.5 w-3.5 fill-current" />
        ) : (
          <span className="xiaofang-bars" aria-hidden="true">
            <span className="xiaofang-bar" />
            <span className="xiaofang-bar" />
            <span className="xiaofang-bar" />
            <span className="xiaofang-bar" />
          </span>
        )}
      </Button>
    </Tooltip>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
