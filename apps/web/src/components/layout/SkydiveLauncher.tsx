// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 顶部标签栏 Skydive 启动钮(平台独占:Windows 桌面端)。
 *
 * 对齐官方 Codex 的 NativeCompanionFooterActions:
 *  - 图标放在顶部标签栏最左侧(搜索按钮前面第一个),不占侧栏底部头像行;
 *  - 三态提示与动作:打开 Skydive / 隐藏 Skydive / 停止 Skydive;
 *  - 悬停提示带当前快捷键;点击只打开协作条输入器,真正开麦由 HUD 里的麦克风按钮触发。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { AudioLines, Square } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { TOPBAR_BTN_BASE } from '@/lib/nav-styles'
import {
  getDesktopSkydiveLauncherState,
  runDesktopHudAction,
  toggleDesktopSkydiveLauncher,
  type DesktopSkydiveLauncherState,
} from '@/lib/desktop-hud-voice'

const INITIAL_STATE: DesktopSkydiveLauncherState = {
  visible: false,
  working: false,
  shortcut: 'Ctrl+Alt+H',
}

export function SkydiveLauncher() {
  const t = useTranslations('nav')
  const [state, setState] = React.useState<DesktopSkydiveLauncherState>(INITIAL_STATE)
  const aliveRef = React.useRef(true)

  const refresh = React.useCallback(async () => {
    const next = await getDesktopSkydiveLauncherState()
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
      const next = await getDesktopSkydiveLauncherState()
      if (aliveRef.current && next) setState(next)
      return
    }
    const next = await toggleDesktopSkydiveLauncher()
    if (aliveRef.current && next) setState(next)
  }

  const label = state.working
    ? t('desktopSkydiveLauncherStop')
    : state.visible
      ? t('desktopSkydiveHide')
      : t('desktopSkydiveOpen')
  const hint = `${label} · ${state.shortcut}`

  return (
    <Tooltip content={hint} side="bottom">
      <Button
        variant="bare"
        size="icon-lg"
        type="button"
        aria-label={hint}
        aria-expanded={state.working ? undefined : state.visible}
        data-testid="topbar-skydive-launcher"
        data-topbar-lead=""
        data-state={state.working ? 'working' : state.visible ? 'visible' : 'closed'}
        onClick={() => void handleClick()}
        className={cn(
          TOPBAR_BTN_BASE,
          state.visible || state.working ? 'bg-accent text-foreground' : 'dark:bg-shell-panel',
        )}
      >
        {state.working ? (
          <Square className="h-3.5 w-3.5 fill-current" />
        ) : (
          <AudioLines className="h-4 w-4" />
        )}
      </Button>
    </Tooltip>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
