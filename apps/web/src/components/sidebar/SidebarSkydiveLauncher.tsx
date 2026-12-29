// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 侧栏 Skydive 启动钮(平台独占:Windows 桌面端)。
 *
 * 对齐官方 Codex 的 NativeCompanionFooterActions:
 *  - 图标放在侧栏底部头像旁(不是顶部快捷区的大按钮);
 *  - 三态提示与动作:打开 Skydive / 隐藏 Skydive / 停止 Skydive;
 *  - 悬停提示带当前快捷键;点击只打开协作条输入器,真正开麦由 HUD 里的麦克风按钮触发。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { AudioLines, Square } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { SIDEBAR_QUICK_ICON_CLASS } from '@/lib/nav-styles'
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

/** 状态等价判断：轮询返回同值时不 setState，避免每 2 秒白触发一次重渲染。 */
function isSameLauncherState(a: DesktopSkydiveLauncherState, b: DesktopSkydiveLauncherState) {
  return a.visible === b.visible && a.working === b.working && a.shortcut === b.shortcut
}

export function SidebarSkydiveLauncher({ collapsed = false }: { collapsed?: boolean }) {
  const t = useTranslations('nav')
  const [state, setState] = React.useState<DesktopSkydiveLauncherState>(INITIAL_STATE)
  const aliveRef = React.useRef(true)

  const refresh = React.useCallback(async () => {
    const next = await getDesktopSkydiveLauncherState()
    if (aliveRef.current && next) {
      setState((prev) => (isSameLauncherState(prev, next) ? prev : next))
    }
  }, [])

  React.useEffect(() => {
    aliveRef.current = true
    void refresh()
    // 页面不可见（切到后台标签/最小化）时跳过轮询；回到前台后的首个周期立即校准
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') void refresh()
    }, 2000)
    return () => {
      aliveRef.current = false
      window.clearInterval(timer)
    }
  }, [refresh])

  const handleClick = async () => {
    if (state.working) {
      await runDesktopHudAction('stop')
      const next = await getDesktopSkydiveLauncherState()
      if (aliveRef.current && next) {
        setState((prev) => (isSameLauncherState(prev, next) ? prev : next))
      }
      return
    }
    const next = await toggleDesktopSkydiveLauncher()
    if (aliveRef.current && next) {
      setState((prev) => (isSameLauncherState(prev, next) ? prev : next))
    }
  }

  const label = state.working
    ? t('desktopSkydiveLauncherStop')
    : state.visible
      ? t('desktopSkydiveHide')
      : t('desktopSkydiveOpen')
  const hint = `${label} · ${state.shortcut}`

  return (
    <Tooltip content={hint} side={collapsed ? 'right' : 'top'}>
      <Button
        variant="bare"
        size="icon-lg"
        type="button"
        aria-label={hint}
        aria-expanded={state.working ? undefined : state.visible}
        data-testid="sidebar-skydive-launcher"
        data-state={state.working ? 'working' : state.visible ? 'visible' : 'closed'}
        onClick={() => void handleClick()}
        className={cn(
          SIDEBAR_QUICK_ICON_CLASS,
          'shrink-0',
          state.visible && !state.working && 'text-foreground',
          state.working && 'text-foreground',
        )}
      >
        {state.working ? (
          <Square className="h-4 w-4 fill-current" />
        ) : (
          <AudioLines className="h-5 w-5" />
        )}
      </Button>
    </Tooltip>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
