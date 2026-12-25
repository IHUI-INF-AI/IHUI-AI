// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// button-exempt-file: 本文件属「远程控制台沉浸黑底视觉域」的组成部分——按钮统一为
//   border-line-inverse dark:border-line-container 半透明白描边、hover:bg-white/10 半透明悬停、text-white/85 半透明前景、
//   `'…' + (cond ? 'a' : 'b')` 运行时拼接(选中态 bg-cta 反转/未选中态白描边);
//   text-size-badge 是该域专用的紧凑字号,不在 Button 的 size 表内。
//   与 apps/web/app/(main)/remote/page.tsx、src/components/remote/RemoteConsole.tsx 及
//   同目录 remote-floating-panel / remote-header-bar / remote-session-panel 同一视觉域、同一出路:
//   该域若要统一,须先定义「沉浸域按钮档」= 半透明白描边 + 半透明前景 + 运行时拼接三件套。
//   复核期限 @2027-06-30。

'use client'

import { useTranslations } from 'next-intl'
import { Gamepad2 } from 'lucide-react'

export interface RemoteGamePanelProps {
  padOn: boolean
  padInfo: string
  gameKeys: boolean
  onTogglePad: () => void
  onToggleGameKeys: () => void
  onClose: () => void
}

/** 游戏模式面板：手柄映射与游戏键位开关（对齐 UU 远程「游戏键位/手柄」）。 */
export function RemoteGamePanel({
  padOn,
  padInfo,
  gameKeys,
  onTogglePad,
  onToggleGameKeys,
  onClose,
}: RemoteGamePanelProps) {
  const t = useTranslations('remoteUi')
  return (
    <div className="absolute bottom-3 left-3 z-40 w-64 rounded-xl border border-line-inverse dark:border-line-container bg-black p-3 text-label text-white/85 shadow-elevation-lg">
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 font-medium text-white">
          <Gamepad2 className="h-4 w-4" />
          {t('gamePanelTitle')}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('gamePanelCloseAria')}
          className="rounded-md px-1 text-size-badge text-white/60 hover:bg-white/10 hover:text-white"
        >
          {t('gamePanelClose')}
        </button>
      </div>
      <button
        type="button"
        onClick={onTogglePad}
        aria-pressed={padOn}
        className={
          'flex w-full items-center justify-between rounded-md border border-line-container px-2 py-1.5 ' +
          (padOn
            ? 'border-transparent bg-cta text-cta-foreground'
            : 'border-line-inverse dark:border-line-container text-white/85 hover:bg-white/10')
        }
      >
        <span>{t('gamepadMapping')}</span>
        <span className="text-size-badge">
          {padOn ? t('gamepadStatusOn') : t('gamepadStatusOff')}
        </span>
      </button>
      <div className="mt-1 min-h-4 text-size-badge text-white/60">
        {padInfo || t('gamepadWakeHint')}
      </div>
      <div className="mt-1 text-size-badge leading-5 text-white/55">{t('gamepadLegend')}</div>
      <button
        type="button"
        onClick={onToggleGameKeys}
        aria-pressed={gameKeys}
        className={
          'mt-2 flex w-full items-center justify-between rounded-md border border-line-container px-2 py-1.5 ' +
          (gameKeys
            ? 'border-transparent bg-cta text-cta-foreground'
            : 'border-line-inverse dark:border-line-container text-white/85 hover:bg-white/10')
        }
      >
        <span>{t('gameKeysLabel')}</span>
        <span className="text-size-badge">
          {gameKeys ? t('gameKeysWasd') : t('gamepadStatusOff')}
        </span>
      </button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
