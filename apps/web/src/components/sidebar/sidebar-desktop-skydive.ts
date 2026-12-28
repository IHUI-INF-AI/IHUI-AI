import { Monitor, Play, Settings, Square } from 'lucide-react'
import type { DropdownItem } from '@/components/feedback'
import { runDesktopHudAction } from '@/lib/desktop-hud-voice'

export interface DesktopSkydiveMenuLabels {
  show: string
  settings: string
  stop: string
  resume: string
}

export interface DesktopSkydiveMenuOptions {
  onDone?: () => void
  onError?: () => void
}

/**
 * 侧栏头像菜单里的独立「桌面操控」四项（仅 Windows 桌面壳出现）。
 * 动作全部复用既有 `desktop_hud_action` 窄桥：show/settings/stop/resume，
 * 与 HUD 按钮/设置窗口走同一套状态机，不另写一份急停/恢复逻辑。
 */
export function createDesktopSkydiveMenuItems(
  labels: DesktopSkydiveMenuLabels,
  options: DesktopSkydiveMenuOptions = {},
): DropdownItem[] {
  const run = (action: 'show' | 'settings' | 'stop' | 'resume') => {
    options.onDone?.()
    void runDesktopHudAction(action).then((ok) => {
      if (!ok) options.onError?.()
    })
  }
  return [
    {
      key: 'desktop-skydive-show',
      label: labels.show,
      icon: Monitor,
      onSelect: () => run('show'),
    },
    {
      key: 'desktop-skydive-settings',
      label: labels.settings,
      icon: Settings,
      onSelect: () => run('settings'),
    },
    {
      key: 'desktop-skydive-stop',
      label: labels.stop,
      icon: Square,
      danger: true,
      onSelect: () => run('stop'),
    },
    {
      key: 'desktop-skydive-resume',
      label: labels.resume,
      icon: Play,
      onSelect: () => run('resume'),
    },
  ]
}