// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  ChevronLeft,
  ChevronRight,
  Keyboard,
  Layers3,
  MonitorPlay,
  MousePointerClick,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react'

import type { Phase } from '../remote-shared'
import type { DockTab } from './remote-mobile-types'
import { Button } from '@ihui/ui-react'

function RailButton({
  icon,
  label,
  active = false,
  disabled = false,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <Button
      size="xl"
      variant="bare"
      type="button"
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={
        'flex w-full flex-col items-center justify-center gap-0.5 rounded-md px-1 text-size-badge font-medium leading-none transition-[background-color,color,transform] duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-35 ' +
        (active ? 'bg-white text-black' : 'text-white/70 hover:bg-white/10 hover:text-white')
      }
    >
      <span className="[&>svg]:h-[1.15rem] [&>svg]:w-[1.15rem]">{icon}</span>
      <span className="max-w-full truncate">{label}</span>
    </Button>
  )
}

interface MobileDockRailProps {
  panelOpen: boolean
  tab: DockTab
  compact: boolean
  keyboardOpen: boolean
  audioOn: boolean
  phase: Phase
  onToggleTab: (tab: DockTab) => void
  onToggleKeyboard: () => void
  onToggleAudio: () => void
  onSendCombo: (code: string) => void
  onCollapse: () => void
  onExpand: () => void
  onClosePanel: () => void
  flashHint: (text: string) => void
}

/**
 * 右侧常驻竖向工具栏（对标 UU 远程）：操作 / 键盘 / 桌面 / 窗口 / 声音 / 更多。
 * 收起后只留一枚贴右缘的细把手，不遮挡画面。
 */
export function MobileDockRail({
  panelOpen,
  tab,
  compact,
  keyboardOpen,
  audioOn,
  phase,
  onToggleTab,
  onToggleKeyboard,
  onToggleAudio,
  onSendCombo,
  onCollapse,
  onExpand,
  onClosePanel,
  flashHint,
}: MobileDockRailProps) {
  const t = useTranslations('remoteUi')
  const streaming = phase === 'streaming'

  if (compact) {
    return (
      <Button
        variant="bare"
        type="button"
        aria-label={t('expandDock')}
        onClick={onExpand}
        className="pointer-events-auto absolute right-0 top-1/2 z-[82] flex -translate-y-1/2 flex-col items-center gap-1 rounded-l-xl bg-[#080a0f] py-2.5 pl-2 pr-1.5 text-white/80 shadow-elevation-xl ring-1 ring-line-inverse dark:ring-line-container-strong active:scale-95"
      >
        <ChevronLeft className="h-4 w-4" />
        <SlidersHorizontal className="h-4 w-4" />
      </Button>
    )
  }

  const fireAndClose = (fn: () => void, label: string) => {
    fn()
    flashHint(label)
    onClosePanel()
  }

  return (
    <div
      role="toolbar"
      aria-label={t('controlCenter')}
      className="pointer-events-auto absolute inset-y-0 right-0 z-[82] flex w-14 flex-col items-center justify-center gap-0.5 overflow-y-auto bg-[#080a0f] px-1 py-1.5 shadow-elevation-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <RailButton
        icon={<MousePointerClick />}
        label={t('tabControl')}
        active={panelOpen && tab === 'control'}
        onClick={() => onToggleTab('control')}
      />
      <RailButton
        icon={<Keyboard />}
        label={t('keyboard')}
        active={keyboardOpen}
        onClick={() => {
          onClosePanel()
          onToggleKeyboard()
        }}
      />
      <RailButton
        icon={<MonitorPlay />}
        label={t('desktop')}
        disabled={!streaming}
        onClick={() => fireAndClose(() => onSendCombo('KeyD'), t('showDesktop'))}
      />
      <RailButton
        icon={<Layers3 />}
        label={t('window')}
        disabled={!streaming}
        onClick={() => fireAndClose(() => onSendCombo('Tab'), t('switchWindow'))}
      />
      <RailButton
        icon={audioOn ? <Volume2 /> : <VolumeX />}
        label={t('sound')}
        active={audioOn}
        onClick={() => {
          const next = !audioOn
          onToggleAudio()
          flashHint(t('soundState', { state: t(next ? 'on' : 'off') }))
        }}
      />
      <RailButton
        icon={<SlidersHorizontal />}
        label={t('more')}
        active={panelOpen && tab === 'tools'}
        onClick={() => onToggleTab('tools')}
      />
      <div className="mx-2 my-0.5 h-px w-8 shrink-0 bg-white/10" />
      <Button
        size="icon-sm"
        variant="bare"
        type="button"
        aria-label={t('collapseDock')}
        onClick={onCollapse}
        className="flex w-full shrink-0 items-center justify-center rounded-md text-white/45 transition-colors hover:bg-white/10 hover:text-white active:scale-95"
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
