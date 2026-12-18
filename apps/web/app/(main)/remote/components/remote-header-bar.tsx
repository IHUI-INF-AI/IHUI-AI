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

import * as React from 'react'
import {
  AppWindow,
  Clipboard,
  FolderUp,
  Gamepad2,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  MonitorPlay,
  MoreHorizontal,
  PictureInPicture2,
  Power,
  Radio,
  RotateCw,
  Shield,
  ShieldOff,
  SlidersHorizontal,
  SquareTerminal,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react'

import type { Phase, RemoteStats } from '../remote-shared'
import type { SessionMenu } from './remote-session-panel'

interface RemoteHeaderBarProps {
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
        远程控制
      </div>
      {phase === 'idle' || phase === 'error' ? (
        <button
          type="button"
          onClick={onConnect}
          className="inline-flex h-9 items-center gap-2 rounded-md bg-black px-4 text-body font-medium text-white hover:bg-black/80 dark:bg-white dark:text-black"
        >
          <Power className="h-4 w-4" />
          连接本账号的设备
        </button>
      ) : (
        <button
          type="button"
          onClick={onDisconnect}
          aria-label="断开"
          className={
            'font-[weight:inherit] inline-flex h-9 items-center gap-2 rounded-md border border-line-container-strong px-4 text-body hover:bg-black/5 dark:hover:bg-white/5 ' +
            (immersive
              ? 'max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-white max-md:hover:bg-white/10'
              : '')
          }
        >
          <Power className="h-4 w-4" />
          <span className="max-md:hidden">断开</span>
        </button>
      )}
      {immersive && (
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={fullscreen ? '退出全屏' : '全屏'}
          className="font-[weight:inherit] hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:gap-1.5 max-md:rounded-md border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-body max-md:text-white max-md:hover:bg-white/10"
        >
          {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          <span className="max-md:hidden">{fullscreen ? '退出全屏' : '全屏'}</span>
        </button>
      )}
      {/* 手机没有 Win 键，这两个是远程办公最常用的窗口动作，直接给按钮 */}
      {immersive && phase === 'streaming' && (
        <>
          <button
            type="button"
            onClick={() => onSendCombo('KeyD')}
            aria-label="显示桌面"
            className="font-[weight:inherit] hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:gap-1.5 max-md:rounded-md border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-body max-md:text-white max-md:hover:bg-white/10"
          >
            <AppWindow className="h-4 w-4" />
            <span className="max-md:hidden">桌面</span>
          </button>
          <button
            type="button"
            onClick={() => onSendCombo('Tab')}
            aria-label="切换窗口"
            className="font-[weight:inherit] hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:gap-1.5 max-md:rounded-md border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-body max-md:text-white max-md:hover:bg-white/10"
          >
            <Layers className="h-4 w-4" />
            <span className="max-md:hidden">窗口</span>
          </button>
          <button
            type="button"
            onClick={() => onSendKey('AudioVolumeDown')}
            aria-label="音量减"
            className="hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:rounded-md border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-white max-md:hover:bg-white/10"
          >
            <Volume1 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onSendKey('AudioVolumeMute')}
            aria-label="静音"
            className="hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:rounded-md border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-white max-md:hover:bg-white/10"
          >
            <VolumeX className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onSendKey('AudioVolumeUp')}
            aria-label="音量加"
            className="hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:rounded-md border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-white max-md:hover:bg-white/10"
          >
            <Volume2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePrivacy}
            aria-label={privacyOn ? '关闭隐私屏幕' : '开启隐私屏幕'}
            aria-pressed={privacyOn}
            className="hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:rounded-md border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-white max-md:hover:bg-white/10"
          >
            {privacyOn ? <ShieldOff className="h-4 w-4" /> : <Shield className="h-4 w-4" />}
          </button>
          {/* 自动链路没转成（或想转回来）时的手动开关：整页旋转 90 度 */}
          <button
            type="button"
            onClick={onToggleRotate}
            aria-label={cssRotate ? '恢复竖屏方向' : '旋转到横屏'}
            aria-pressed={cssRotate}
            className="hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:rounded-md border-transparent max-md:border max-md:border-line-inverse dark:border-line-container-strong max-md:px-2 max-md:text-white max-md:hover:bg-white/10"
          >
            <RotateCw className="h-4 w-4" />
          </button>
        </>
      )}
      {/* 电脑端会话工具条：对齐 UU 远程 PC 顶栏按钮组，画质/文件/剪贴板/更多随手点 */}
      {immersive && phase === 'streaming' && (
        <div className={(isPhoneUi ? 'hidden' : 'flex') + ' items-center gap-1'}>
          <button
            type="button"
            onClick={() => onToggleSessionMenu('quality')}
            aria-label="画质"
            aria-expanded={sessionMenu === 'quality'}
            className="font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-inverse dark:border-line-container-strong px-2.5 text-body text-white hover:bg-white/10"
          >
            <SlidersHorizontal className="h-4 w-4" />
            画质
          </button>
          <button
            type="button"
            onClick={() => onToggleSessionMenu('files')}
            aria-label="文件传输"
            aria-expanded={sessionMenu === 'files'}
            className="font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-inverse dark:border-line-container-strong px-2.5 text-body text-white hover:bg-white/10"
          >
            <FolderUp className="h-4 w-4" />
            文件
          </button>
          <button
            type="button"
            onClick={onToggleClipboard}
            aria-label={clipboardOn ? '关闭剪贴板同步' : '开启剪贴板同步'}
            aria-pressed={clipboardOn}
            className={
              'font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-container px-2.5 text-body hover:bg-white/10 ' +
              (clipboardOn
                ? 'border-line-inverse dark:border-line-container bg-white/20 text-white'
                : 'border-line-inverse dark:border-line-container-strong text-white')
            }
          >
            <Clipboard className="h-4 w-4" />
            剪贴板
          </button>
          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={audioOn ? '关闭声音' : '开启声音'}
            aria-pressed={audioOn}
            className={
              'font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-container px-2.5 text-body hover:bg-white/10 ' +
              (audioOn
                ? 'border-line-inverse dark:border-line-container bg-white/20 text-white'
                : 'border-line-inverse dark:border-line-container-strong text-white')
            }
          >
            {audioOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            声音
          </button>
          <button
            type="button"
            onClick={onToggleTerm}
            aria-label={termOpen ? '关闭远程终端' : '打开远程终端'}
            aria-pressed={termOpen}
            className={
              'font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-container px-2.5 text-body hover:bg-white/10 ' +
              (termOpen
                ? 'border-line-inverse dark:border-line-container bg-white/20 text-white'
                : 'border-line-inverse dark:border-line-container-strong text-white')
            }
          >
            <SquareTerminal className="h-4 w-4" />
            终端
          </button>
          <button
            type="button"
            onClick={onToggleMini}
            aria-label={miniOn ? '退出小窗模式' : '进入小窗模式'}
            aria-pressed={miniOn}
            className={
              'font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-container px-2.5 text-body hover:bg-white/10 ' +
              (miniOn
                ? 'border-line-inverse dark:border-line-container bg-white/20 text-white'
                : 'border-line-inverse dark:border-line-container-strong text-white')
            }
          >
            <PictureInPicture2 className="h-4 w-4" />
            小窗
          </button>
          <button
            type="button"
            onClick={onTogglePad}
            aria-label="游戏手柄与键位"
            aria-pressed={padPanel}
            className={
              'font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-container px-2.5 text-body hover:bg-white/10 ' +
              (padPanel
                ? 'border-line-inverse dark:border-line-container bg-white/20 text-white'
                : 'border-line-inverse dark:border-line-container-strong text-white')
            }
          >
            <Gamepad2 className="h-4 w-4" />
            手柄
          </button>
          <button
            type="button"
            onClick={() => onToggleSessionMenu('more')}
            aria-label="更多"
            aria-expanded={sessionMenu === 'more'}
            className="font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-line-inverse dark:border-line-container-strong px-2.5 text-body text-white hover:bg-white/10"
          >
            <MoreHorizontal className="h-4 w-4" />
            更多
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
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radio className="h-4 w-4" />}
        {phase === 'idle' && '未连接'}
        {phase === 'connecting' && '正在连接…'}
        {phase === 'waiting' && '等待被控端'}
        {phase === 'streaming' && link === 'p2p' && '直连传输中'}
        {phase === 'streaming' && link !== 'p2p' && '画面传输中'}
        {phase === 'error' && '连接异常'}
      </span>
      {stats.width > 0 && (
        <span
          className={
            'font-[weight:inherit] text-body tabular-nums text-black/60 dark:text-white/60 ' +
            (immersive ? 'max-md:hidden' : '')
          }
        >
          {stats.width}×{stats.height} · {stats.fps} 帧/秒 · {stats.kbps} kbps
          {latency !== null ? ` · 延迟 ${latency}ms` : ''}
          {' · '}
          {link === 'p2p' ? 'P2P 直连' : '中继'}
        </span>
      )}
      {children}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
