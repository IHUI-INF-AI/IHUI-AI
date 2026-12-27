// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// button-exempt-file: 本文件属「远程控制台沉浸黑底视觉域」的组成部分——按钮统一为
//   font-[weight:inherit] 继承字重、border-line-inverse dark:border-line-container-strong 半透明白描边、hover:bg-white/10 半透明悬停、
//   max-md: 响应式变体(hidden↔inline-flex 切换,Button 基座 inline-flex 会盖掉 hidden)、
//   画布浮层绝对定位;且多为 `'…' + (cond ? 'a' : 'b')` 的运行时拼接,静态判据读不到完整外观。
//   迁入 @ihui/ui-react 的 Button 会同时丢字重继承、响应式切换与浮层定位。
//   与 apps/web/app/(main)/remote/page.tsx、apps/web/src/components/remote/RemoteConsole.tsx
//   同一视觉域、同一出路:该域若要统一,须先定义「沉浸域按钮档」=半透明白描边 + 字重继承 + 浮层定位三件套。
//   复核期限 @2027-06-30。

'use client'

import { Maximize2, Minimize2 } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { AppWindow, Clipboard, FolderUp, Gamepad2, Layers, MonitorPlay, MoreHorizontal, PictureInPicture2, Power, Radio, RotateCw, Shield, ShieldOff, SlidersHorizontal, SquareTerminal, Volume1, Volume2, VolumeX } from 'lucide-react'
import { Button, Loading } from '@ihui/ui-react'

import type { Phase, RemoteStats } from '../remote-shared'
import type { SessionMenu } from './remote-session-panel'

export interface RemoteHeaderBarProps {
  immersive: boolean
  isPhoneUi: boolean
  phase: Phase
  busy: boolean
  link: 'p2p' | 'relay' | string
  stats: RemoteStats
  latency: number | null
  fullscreen: boolean
  privacyOn: boolean
  cssRotate: boolean
  sessionMenu: SessionMenu
  clipboardOn: boolean
  audioOn: boolean
  termOpen: boolean
  miniOn: boolean
  padPanel: boolean
  onConnect: () => void
  onDisconnect: () => void
  onToggleFullscreen: () => void
  onSendCombo: (code: string) => void
  onSendKey: (code: string) => void
  onTogglePrivacy: () => void
  onToggleRotate: () => void
  onToggleSessionMenu: (menu: Exclude<SessionMenu, ''>) => void
  onToggleClipboard: () => void
  onToggleAudio: () => void
  onToggleTerm: () => void
  onToggleMini: () => void
  onTogglePad: () => void
  children?: React.ReactNode
}

/**
 * 远程控制台顶栏：标题、连接/断开、手机快捷动作、PC 会话工具条与实时状态。
 * 终端/会话面板作为 children 留在同一层，保证 `top-full` 浮层仍锚在顶栏下方。
 */
export function RemoteHeaderBar({
  immersive,
  isPhoneUi,
  phase,
  busy,
  link,
  stats,
  latency,
  fullscreen,
  privacyOn,
  cssRotate,
  sessionMenu,
  clipboardOn,
  audioOn,
  termOpen,
  miniOn,
  padPanel,
  onConnect,
  onDisconnect,
  onToggleFullscreen,
  onSendCombo,
  onSendKey,
  onTogglePrivacy,
  onToggleRotate,
  onToggleSessionMenu,
  onToggleClipboard,
  onToggleAudio,
  onToggleTerm,
  onToggleMini,
  onTogglePad,
  children,
}: RemoteHeaderBarProps) {
  const t = useTranslations('remoteUi')
  return (
    <div
      className={
        'flex flex-wrap items-center gap-3 ' +
        (immersive
          ? isPhoneUi
            ? 'hidden'
            : 'absolute inset-x-0 top-0 z-20 flex-nowrap gap-2 bg-black/60 px-3 py-2'
          : 'relative')
      }
    >
      <div
        className={'flex items-center gap-2 section-title ' + (immersive ? 'max-lg:hidden' : '')}
      >
        <MonitorPlay className="h-5 w-5" />
        {t('title')}
      </div>
      {phase === 'idle' || phase === 'error' ? (
        <button
          type="button"
          onClick={onConnect}
          className="inline-flex h-9 items-center gap-2 rounded-md bg-black px-4 text-body font-medium text-white hover:bg-black/80 dark:bg-white dark:text-black"
        >
          <Power className="h-4 w-4" />
          {t('connectDevice')}
        </button>
      ) : (
        <button
          type="button"
          onClick={onDisconnect}
          aria-label={t('disconnect')}
          className={
            'font-[weight:inherit] inline-flex h-9 items-center gap-2 rounded-md border border-line-container-strong px-4 text-body hover:bg-black/5 dark:hover:bg-white/5 ' +
            (immersive
              ? 'max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-white max-md:hover:bg-white/10'
              : '')
          }
        >
          <Power className="h-4 w-4" />
          <span className="max-md:hidden">{t('disconnect')}</span>
        </button>
      )}
      {immersive && (
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={fullscreen ? t('exitFullscreen') : t('fullscreen')}
          className="font-[weight:inherit] hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:gap-1.5 max-md:rounded-md border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-body max-md:text-white max-md:hover:bg-white/10"
        >
          {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          <span className="max-md:hidden">
            {fullscreen ? t('exitFullscreen') : t('fullscreen')}
          </span>
        </button>
      )}
      {/* 手机没有 Win 键，这两个是远程办公最常用的窗口动作，直接给按钮 */}
      {immersive && phase === 'streaming' && (
        <>
          <button
            type="button"
            onClick={() => onSendCombo('KeyD')}
            aria-label={t('showDesktop')}
            className="font-[weight:inherit] hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:gap-1.5 max-md:rounded-md border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-body max-md:text-white max-md:hover:bg-white/10"
          >
            <AppWindow className="h-4 w-4" />
            <span className="max-md:hidden">{t('desktop')}</span>
          </button>
          <button
            type="button"
            onClick={() => onSendCombo('Tab')}
            aria-label={t('switchWindow')}
            className="font-[weight:inherit] hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:gap-1.5 max-md:rounded-md border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-body max-md:text-white max-md:hover:bg-white/10"
          >
            <Layers className="h-4 w-4" />
            <span className="max-md:hidden">{t('window')}</span>
          </button>
          <Button
            variant="bare"
            size="icon-sm"
            type="button"
            onClick={() => onSendKey('AudioVolumeDown')}
            aria-label={t('volumeDown')}
            className="hidden max-md:inline-flex border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:text-white max-md:hover:bg-white/10"
          >
            <Volume1 className="h-4 w-4" />
          </Button>
          <Button
            variant="bare"
            size="icon-sm"
            type="button"
            onClick={() => onSendKey('AudioVolumeMute')}
            aria-label={t('mute')}
            className="hidden max-md:inline-flex border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:text-white max-md:hover:bg-white/10"
          >
            <VolumeX className="h-4 w-4" />
          </Button>
          <Button
            variant="bare"
            size="icon-sm"
            type="button"
            onClick={() => onSendKey('AudioVolumeUp')}
            aria-label={t('volumeUp')}
            className="hidden max-md:inline-flex border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:text-white max-md:hover:bg-white/10"
          >
            <Volume2 className="h-4 w-4" />
          </Button>
          <Button
            variant="bare"
            size="icon-sm"
            type="button"
            onClick={onTogglePrivacy}
            aria-label={privacyOn ? t('closePrivacy') : t('openPrivacy')}
            aria-pressed={privacyOn}
            className="hidden max-md:inline-flex border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:text-white max-md:hover:bg-white/10"
          >
            {privacyOn ? <ShieldOff className="h-4 w-4" /> : <Shield className="h-4 w-4" />}
          </Button>
          {/* 自动链路没转成（或想转回来）时的手动开关：整页旋转 90 度 */}
          <Button
            variant="bare"
            size="icon-sm"
            type="button"
            onClick={onToggleRotate}
            aria-label={cssRotate ? t('restorePortrait') : t('rotateLandscape')}
            aria-pressed={cssRotate}
            className="hidden max-md:inline-flex border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:text-white max-md:hover:bg-white/10"
          >
            <RotateCw className="h-4 w-4" />
          </Button>
        </>
      )}
      {/* 电脑端会话工具条：对齐 UU 远程 PC 顶栏按钮组，画质/文件/剪贴板/更多随手点 */}
      {immersive && phase === 'streaming' && (
        <div className={(isPhoneUi ? 'hidden' : 'flex') + ' items-center gap-1'}>
          <button
            type="button"
            onClick={() => onToggleSessionMenu('quality')}
            aria-label={t('quality')}
            aria-expanded={sessionMenu === 'quality'}
            className="font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-inverse dark:border-line-container-strong px-2.5 text-body text-white hover:bg-white/10"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {t('quality')}
          </button>
          <button
            type="button"
            onClick={() => onToggleSessionMenu('files')}
            aria-label={t('fileTransfer')}
            aria-expanded={sessionMenu === 'files'}
            className="font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-inverse dark:border-line-container-strong px-2.5 text-body text-white hover:bg-white/10"
          >
            <FolderUp className="h-4 w-4" />
            {t('files')}
          </button>
          <button
            type="button"
            onClick={onToggleClipboard}
            aria-label={clipboardOn ? t('closeClipboardSync') : t('openClipboardSync')}
            aria-pressed={clipboardOn}
            className={
              'font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-container px-2.5 text-body hover:bg-white/10 ' +
              (clipboardOn
                ? 'border-line-inverse dark:border-line-container bg-white/20 text-white'
                : 'border-line-inverse dark:border-line-container-strong text-white')
            }
          >
            <Clipboard className="h-4 w-4" />
            {t('clipboard')}
          </button>
          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={audioOn ? t('closeSound') : t('openSound')}
            aria-pressed={audioOn}
            className={
              'font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-container px-2.5 text-body hover:bg-white/10 ' +
              (audioOn
                ? 'border-line-inverse dark:border-line-container bg-white/20 text-white'
                : 'border-line-inverse dark:border-line-container-strong text-white')
            }
          >
            {audioOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            {t('sound')}
          </button>
          <button
            type="button"
            onClick={onToggleTerm}
            aria-label={termOpen ? t('closeTerminal') : t('openTerminal')}
            aria-pressed={termOpen}
            className={
              'font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-container px-2.5 text-body hover:bg-white/10 ' +
              (termOpen
                ? 'border-line-inverse dark:border-line-container bg-white/20 text-white'
                : 'border-line-inverse dark:border-line-container-strong text-white')
            }
          >
            <SquareTerminal className="h-4 w-4" />
            {t('terminal')}
          </button>
          <button
            type="button"
            onClick={onToggleMini}
            aria-label={miniOn ? t('exitMini') : t('enterMini')}
            aria-pressed={miniOn}
            className={
              'font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-container px-2.5 text-body hover:bg-white/10 ' +
              (miniOn
                ? 'border-line-inverse dark:border-line-container bg-white/20 text-white'
                : 'border-line-inverse dark:border-line-container-strong text-white')
            }
          >
            <PictureInPicture2 className="h-4 w-4" />
            {t('mini')}
          </button>
          <button
            type="button"
            onClick={onTogglePad}
            aria-label={t('gamepadKeys')}
            aria-pressed={padPanel}
            className={
              'font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-container px-2.5 text-body hover:bg-white/10 ' +
              (padPanel
                ? 'border-line-inverse dark:border-line-container bg-white/20 text-white'
                : 'border-line-inverse dark:border-line-container-strong text-white')
            }
          >
            <Gamepad2 className="h-4 w-4" />
            {t('gamepad')}
          </button>
          <button
            type="button"
            onClick={() => onToggleSessionMenu('more')}
            aria-label={t('more')}
            aria-expanded={sessionMenu === 'more'}
            className="font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-inverse dark:border-line-container-strong px-2.5 text-body text-white hover:bg-white/10"
          >
            <MoreHorizontal className="h-4 w-4" />
            {t('more')}
          </button>
        </div>
      )}
      <span
        className={
          'font-[weight:inherit] inline-flex items-center gap-1.5 text-body text-black/60 dark:text-white/60 ' +
          (immersive
            ? 'font-[weight:inherit] max-md:ml-auto max-md:whitespace-nowrap max-md:text-label max-md:text-white/75'
            : '')
        }
      >
        {busy ? <Loading iconOnly size="md" className="h-4 w-4" /> : <Radio className="h-4 w-4" />}
        {phase === 'idle' && t('idle')}
        {phase === 'connecting' && t('connecting')}
        {phase === 'waiting' && t('waiting')}
        {phase === 'streaming' && link === 'p2p' && t('streamingP2p')}
        {phase === 'streaming' && link !== 'p2p' && t('streamingRelay')}
        {phase === 'error' && t('error')}
      </span>
      {stats.width > 0 && (
        <span
          className={
            'font-[weight:inherit] text-body tabular-nums text-black/60 dark:text-white/60 ' +
            (immersive ? 'max-md:hidden' : '')
          }
        >
          {t('statsLine', {
            width: stats.width,
            height: stats.height,
            fps: stats.fps,
            kbps: stats.kbps,
          })}
          {latency !== null ? ` · ${t('latencyValue', { latency })}` : ''}
          {' · '}
          {link === 'p2p' ? t('p2p') : t('relay')}
        </span>
      )}
      {children}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
