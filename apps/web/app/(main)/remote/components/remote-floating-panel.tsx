// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​‌‌​​​‍‍​‌​​‌‌‌​‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌​‌‌​⁠

// 沉浸黑底视觉域按钮统一经 @ihui/ui-react 的 Button variant="immersive"，不再保留手写原生按钮。

'use client'

import { Button } from '@ihui/ui-react'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  Activity,
  LogOut,
  MonitorPlay,
  MousePointerClick,
  SlidersHorizontal,
  X,
} from 'lucide-react'

import type { DockTab, RemoteFloatingPanelProps } from './remote-mobile-types'
import { MobileDockTrigger, MobileKeyboardTrigger } from './remote-mobile-rail'
import { ControlTab } from './remote-mobile-control-tab'
import { ViewTab } from './remote-mobile-view-tab'
import { ToolsTab } from './remote-mobile-tools-tab'
import { LinkTab } from './remote-mobile-link-tab'

const TAB_ITEMS: Array<{
  id: DockTab
  labelKey: 'tabControl' | 'tabView' | 'tabTools' | 'tabLink'
  icon: React.ReactNode
}> = [
  { id: 'control', labelKey: 'tabControl', icon: <MousePointerClick /> },
  { id: 'view', labelKey: 'tabView', icon: <MonitorPlay /> },
  { id: 'tools', labelKey: 'tabTools', icon: <SlidersHorizontal /> },
  { id: 'link', labelKey: 'tabLink', icon: <Activity /> },
]

const STATUS_DOT: Record<string, string> = {
  streaming: 'bg-emerald-400',
  waiting: 'bg-amber-400 animate-pulse',
  connecting: 'bg-sky-400 animate-pulse',
  error: 'bg-red-500',
  idle: 'bg-white/30',
}

/**
 * 手机远控操作台（默认只留一枚小菜单按钮，不遮挡画面）：
 * 点开后在右侧浮出一张控制中心面板，按「操作 / 画面 / 工具 / 连接」四页组织，
 * 底部常驻「退出远控」；触控目标 ≥40px，点画面自动收起。
 */
export function RemoteFloatingPanel(props: RemoteFloatingPanelProps) {
  const {
    visible,
    panelOpen,
    onPanelOpenChange,
    phase,
    link,
    latency,
    keyboardOpen,
    onToggleKeyboard,
    onExitRemote,
  } = props
  const t = useTranslations('remoteUi')
  const [tab, setTab] = React.useState<DockTab>('control')
  const [hint, setHint] = React.useState('')
  const hintTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  React.useEffect(
    () => () => {
      if (hintTimer.current) clearTimeout(hintTimer.current)
    },
    [],
  )

  const flashHint = React.useCallback((text: string) => {
    setHint(text)
    if (hintTimer.current) clearTimeout(hintTimer.current)
    hintTimer.current = setTimeout(() => setHint(''), 1400)
  }, [])

  if (!visible) return null

  const statusKey =
    phase === 'streaming'
      ? link === 'p2p'
        ? 'streamingP2p'
        : 'streamingRelay'
      : phase === 'waiting'
        ? 'waiting'
        : phase === 'connecting'
          ? 'connecting'
          : phase === 'error'
            ? 'error'
            : 'idle'
  const dotClass = STATUS_DOT[phase] ?? STATUS_DOT.idle

  const openPanel = () => {
    // 打开控制中心时收起底部键盘坞，避免两块浮层在横屏小屏上叠在一起。
    if (keyboardOpen) onToggleKeyboard()
    onPanelOpenChange(true)
  }

  const stop = (e: React.SyntheticEvent) => e.stopPropagation()

  return (
    <div
      className="pointer-events-none absolute inset-0 z-[78] select-none text-white"
      data-testid="remote-mobile-dock"
      onPointerDown={stop}
      onTouchStart={stop}
      onTouchMove={stop}
      onTouchEnd={stop}
    >
      {hint && (
        <div
          role="status"
          className="pointer-events-none absolute left-1/2 top-3 z-[90] -translate-x-1/2 whitespace-nowrap rounded-xl bg-[#171b24] px-3.5 py-1.5 text-label font-medium text-white shadow-elevation-xl ring-1 ring-line-inverse dark:ring-line-container-strong"
        >
          {hint}
        </div>
      )}

      {!panelOpen && <MobileDockTrigger onOpen={openPanel} />}
      {!panelOpen && (phase === 'streaming' || phase === 'waiting') && (
        <MobileKeyboardTrigger active={keyboardOpen} onToggle={onToggleKeyboard} />
      )}

      {panelOpen && (
        <section
          role="dialog"
          aria-label={t('controlCenter')}
          data-testid="remote-mobile-panel"
          className="pointer-events-auto absolute bottom-2 right-2 top-2 z-[81] flex w-[min(17rem,calc(100vw-3.5rem))] flex-col overflow-hidden rounded-2xl bg-[#0b0e14] text-white shadow-elevation-xl ring-1 ring-white/10"
        >
          <div className="flex h-11 shrink-0 items-center gap-2 pl-3.5 pr-2">
            <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-size-body-sm font-semibold leading-tight">
                {t('controlCenter')}
              </div>
              <div className="truncate text-size-badge leading-tight text-white/50">
                {t(statusKey)}
                {latency !== null ? ` · ${t('latencyValue', { latency })}` : ''}
              </div>
            </div>
            <Button
              variant="immersive"
              size="icon"
              type="button"
              aria-label={t('collapsePanelShort')}
              onClick={() => onPanelOpenChange(false)}
              className="active:scale-95"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="mx-3 grid shrink-0 grid-cols-4 gap-0.5">
            {TAB_ITEMS.map(({ id, labelKey, icon }) => {
              const active = tab === id
              return (
                <Button
                  key={id}
                  variant="immersive"
                  size="sm"
                  type="button"
                  aria-pressed={active}
                  data-remote-tab={id}
                  onClick={() => setTab(id)}
                  className={
                    'flex items-center justify-center gap-1 border-0 px-0 text-size-caption font-medium transition-colors duration-150 ' +
                    (active ? 'text-white' : 'text-white/55 hover:text-white')
                  }
                >
                  <span
                    className={
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors duration-150 [&>svg]:h-3.5 [&>svg]:w-3.5 ' +
                      (active
                        ? 'bg-white text-black shadow-elevation-sm'
                        : 'bg-white/[0.07] text-white/60')
                    }
                  >
                    {icon}
                  </span>
                  <span>{t(labelKey)}</span>
                </Button>
              )
            })}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 pb-2.5 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tab === 'control' && <ControlTab {...props} flashHint={flashHint} />}
            {tab === 'view' && <ViewTab {...props} flashHint={flashHint} />}
            {tab === 'tools' && <ToolsTab {...props} flashHint={flashHint} />}
            {tab === 'link' && <LinkTab {...props} />}
          </div>

          <div className="shrink-0 px-2 pb-2 pt-1">
            <Button
              size="sm"
              variant="bare"
              type="button"
              data-testid="remote-exit-button"
              onClick={onExitRemote}
              className="flex w-full items-center justify-center gap-2 bg-red-500/[0.12] px-3 text-size-body-sm font-semibold text-red-300 transition-[background-color,transform] duration-150 hover:bg-red-500/20 active:scale-[0.98] active:bg-red-500/25"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className="truncate">{t('exitRemote')}</span>
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌‌​‍‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​‌‌​​​‍‍​‌​​‌‌‌​‍‍​‌​​‌‌​‌‍⁠
