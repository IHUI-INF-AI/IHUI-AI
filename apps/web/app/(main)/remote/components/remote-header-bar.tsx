// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 沉浸黑底视觉域按钮统一经 @ihui/ui-react 的 Button variant="immersive"，不再保留手写原生按钮。

'use client'

import { Maximize2, Minimize2 } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  AppWindow,
  Clipboard,
  FolderUp,
  Layers,
  MonitorPlay,
  MoreHorizontal,
  Power,
  Radio,
  RotateCw,
  Shield,
  ShieldOff,
  SlidersHorizontal,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { Button, Loading } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'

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
  children?: React.ReactNode
}

/**
 * 远程控制台顶栏：标题、连接/断开、手机快捷动作、PC 会话工具条与实时状态。
 * 会话面板作为 children 留在同一层，保证 `top-full` 浮层锚在顶栏下方；
 * 根节点带 data-remote-session-menu-root，供页面判断「点外部关闭」。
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
  children,
}: RemoteHeaderBarProps) {
  const t = useTranslations('remoteUi')
  const linkLabel = link === 'p2p' ? t('p2p') : t('relay')
  // 首帧到达前后先不报「帧率 0 / 个位数」：等统计窗口攒够样本再显示，避免把握手期的空窗口误报成低帧率。
  const showStats = stats.width > 0 && stats.fps > 0
  const fullStats = showStats
    ? `${t('statsLine', {
        width: stats.width,
        height: stats.height,
        fps: stats.fps,
        kbps: stats.kbps,
      })}${latency !== null ? ` · ${t('latencyValue', { latency })}` : ''} · ${linkLabel}`
    : ''
  const compactStats = showStats
    ? `${t('fpsShort')} ${stats.fps}${
        latency !== null ? ` · ${t('latencyShort')} ${latency}ms` : ''
      }`
    : ''
  return (
    <div
      data-remote-session-menu-root=""
      className={
        'flex items-center gap-1.5 ' +
        (immersive
          ? isPhoneUi
            ? 'hidden'
            : // 不用 backdrop-blur：Chromium 会给 backdrop-filter 元素建立独立裁剪/合成层，导致顶栏里 top-full 的「更多」面板被截掉看不见；底色与底栏统一用实色。
              'absolute inset-x-0 top-0 z-20 flex-nowrap gap-1.5 border-b border-white/10 bg-[#0b0e14] px-3 py-2 text-white shadow-elevation-lg'
          : 'relative flex-wrap')
      }
    >
      <div
        className={
          'flex shrink-0 items-center gap-2 whitespace-nowrap section-title ' +
          (immersive ? 'max-lg:hidden' : '')
        }
      >
        <MonitorPlay className="h-5 w-5" />
        {t('title')}
      </div>
      {phase === 'idle' || phase === 'error' ? (
        <Button
          variant="bare"
          type="button"
          onClick={onConnect}
          className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-black px-4 text-body font-medium text-white hover:bg-black/80 dark:bg-white dark:text-black"
        >
          <Power className="h-4 w-4" />
          {t('connectDevice')}
        </Button>
      ) : (
        <Tooltip content={t('disconnect')}>
          <Button
            variant="immersive"
            type="button"
            onClick={onDisconnect}
            aria-label={t('disconnect')}
            // 浅色待机顶栏切到沉浸黑底时文字会从深色变白色；禁用过渡，避免页面在后台/合成器暂停时颜色停在中途变成黑字看不见。
            style={{ transition: 'none' }}
            className={
              'inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-line-container-strong px-4 text-body hover:bg-black/5 dark:hover:bg-white/5 ' +
              (immersive
                ? 'border-line-inverse dark:border-line-container-strong px-4 text-white hover:bg-white/10 max-md:border-line-inverse max-md:px-2 max-md:text-white max-md:hover:bg-white/10'
                : 'text-foreground')
            }
          >
            <Power className="h-4 w-4" />
            <span className="max-md:hidden">{t('disconnect')}</span>
          </Button>
        </Tooltip>
      )}
      {immersive && (
        <Button
          variant="immersive"
          type="button"
          onClick={onToggleFullscreen}
          aria-label={fullscreen ? t('exitFullscreen') : t('fullscreen')}
          className="hidden max-md:inline-flex items-center gap-1.5 rounded-md border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-body max-md:text-white max-md:hover:bg-white/10"
        >
          {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          <span className="max-md:hidden">
            {fullscreen ? t('exitFullscreen') : t('fullscreen')}
          </span>
        </Button>
      )}
      {/* 手机没有 Win 键，这两个是远程办公最常用的窗口动作，直接给按钮 */}
      {immersive && phase === 'streaming' && (
        <>
          <Button
            variant="immersive"
            type="button"
            onClick={() => onSendCombo('KeyD')}
            aria-label={t('showDesktop')}
            className="hidden max-md:inline-flex items-center gap-1.5 rounded-md border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-body max-md:text-white max-md:hover:bg-white/10"
          >
            <AppWindow className="h-4 w-4" />
            <span className="max-md:hidden">{t('desktop')}</span>
          </Button>
          <Button
            variant="immersive"
            type="button"
            onClick={() => onSendCombo('Tab')}
            aria-label={t('switchWindow')}
            className="hidden max-md:inline-flex items-center gap-1.5 rounded-md border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-body max-md:text-white max-md:hover:bg-white/10"
          >
            <Layers className="h-4 w-4" />
            <span className="max-md:hidden">{t('window')}</span>
          </Button>
          <Button
            variant="bare"
            size="icon-xs"
            type="button"
            onClick={() => onSendKey('AudioVolumeDown')}
            aria-label={t('volumeDown')}
            className="hidden max-md:inline-flex border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:text-white max-md:hover:bg-white/10"
          >
            <Volume1 className="h-4 w-4" />
          </Button>
          <Button
            variant="bare"
            size="icon-xs"
            type="button"
            onClick={() => onSendKey('AudioVolumeMute')}
            aria-label={t('mute')}
            className="hidden max-md:inline-flex border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:text-white max-md:hover:bg-white/10"
          >
            <VolumeX className="h-4 w-4" />
          </Button>
          <Button
            variant="bare"
            size="icon-xs"
            type="button"
            onClick={() => onSendKey('AudioVolumeUp')}
            aria-label={t('volumeUp')}
            className="hidden max-md:inline-flex border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:text-white max-md:hover:bg-white/10"
          >
            <Volume2 className="h-4 w-4" />
          </Button>
          <Button
            variant="bare"
            size="icon-xs"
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
            size="icon-xs"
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
        <div
          className={(isPhoneUi ? 'hidden' : 'flex') + ' shrink-0 items-center gap-0.5 2xl:gap-1'}
        >
          <Tooltip content={t('quality')}>
            <Button
              variant="immersive"
              type="button"
              onClick={() => onToggleSessionMenu('quality')}
              aria-label={t('quality')}
              aria-expanded={sessionMenu === 'quality'}
              className="inline-flex items-center gap-1.5 rounded-md border border-line-inverse dark:border-line-container-strong px-2 text-body text-white hover:bg-white/10"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span className="hidden 2xl:inline">{t('quality')}</span>
            </Button>
          </Tooltip>
          <Tooltip content={t('fileTransfer')}>
            <Button
              variant="immersive"
              type="button"
              onClick={() => onToggleSessionMenu('files')}
              aria-label={t('fileTransfer')}
              aria-expanded={sessionMenu === 'files'}
              className="inline-flex items-center gap-1.5 rounded-md border border-line-inverse dark:border-line-container-strong px-2 text-body text-white hover:bg-white/10"
            >
              <FolderUp className="h-4 w-4" />
              <span className="hidden 2xl:inline">{t('files')}</span>
            </Button>
          </Tooltip>
          <Tooltip content={clipboardOn ? t('closeClipboardSync') : t('openClipboardSync')}>
            <Button
              variant="immersive"
              type="button"
              onClick={onToggleClipboard}
              aria-label={clipboardOn ? t('closeClipboardSync') : t('openClipboardSync')}
              aria-pressed={clipboardOn}
              className={
                'inline-flex items-center gap-1.5 rounded-md border border-line-container px-2 text-body hover:bg-white/10 ' +
                (clipboardOn
                  ? 'border-line-inverse dark:border-line-container bg-white/20 text-white'
                  : 'border-line-inverse dark:border-line-container-strong text-white')
              }
            >
              <Clipboard className="h-4 w-4" />
              <span className="hidden 2xl:inline">{t('clipboard')}</span>
            </Button>
          </Tooltip>
          <Tooltip content={audioOn ? t('closeSound') : t('openSound')}>
            <Button
              variant="immersive"
              type="button"
              onClick={onToggleAudio}
              aria-label={audioOn ? t('closeSound') : t('openSound')}
              aria-pressed={audioOn}
              className={
                'inline-flex items-center gap-1.5 rounded-md border border-line-container px-2 text-body hover:bg-white/10 ' +
                (audioOn
                  ? 'border-line-inverse dark:border-line-container bg-white/20 text-white'
                  : 'border-line-inverse dark:border-line-container-strong text-white')
              }
            >
              {audioOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              <span className="hidden 2xl:inline">{t('sound')}</span>
            </Button>
          </Tooltip>
          <Tooltip content={t('more')}>
            <Button
              variant="immersive"
              type="button"
              onClick={() => onToggleSessionMenu('more')}
              aria-label={t('more')}
              aria-expanded={sessionMenu === 'more'}
              className="inline-flex items-center gap-1.5 rounded-md border border-line-inverse dark:border-line-container-strong px-2 text-body text-white hover:bg-white/10"
            >
              <MoreHorizontal className="h-4 w-4" />
              <span className="hidden 2xl:inline">{t('more')}</span>
            </Button>
          </Tooltip>
        </div>
      )}
      <Tooltip content={fullStats}>
        <span
          className={
            'font-[weight:inherit] inline-flex min-w-0 items-center gap-1.5 text-body ' +
            (immersive
              ? 'shrink-0 whitespace-nowrap text-white/75 max-md:ml-auto max-md:text-label max-md:text-white/75'
              : 'text-black/60 dark:text-white/60')
          }
        >
          {busy ? (
            <Loading iconOnly size="md" className="h-4 w-4" />
          ) : (
            <Radio className="h-4 w-4" />
          )}
          <span className={immersive ? 'hidden xl:inline' : undefined}>
            {phase === 'idle' && t('idle')}
            {phase === 'connecting' && t('connecting')}
            {phase === 'waiting' && t('waiting')}
            {phase === 'streaming' && link === 'p2p' && t('streamingP2p')}
            {phase === 'streaming' && link !== 'p2p' && t('streamingRelay')}
            {phase === 'error' && t('error')}
          </span>
          {fullStats ? (
            <>
              <span className={immersive ? 'hidden xl:inline' : undefined}>
                {' · '}
                {fullStats}
              </span>
              {immersive ? (
                <span className="inline-flex items-center gap-1.5 text-label tabular-nums text-white/80 xl:hidden">
                  {compactStats}
                </span>
              ) : null}
            </>
          ) : null}
        </span>
      </Tooltip>
      {children}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
