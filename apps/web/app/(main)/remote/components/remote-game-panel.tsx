// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { Button } from '@ihui/ui-react'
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
    <div className="absolute bottom-3 left-3 z-40 w-64 max-w-[calc(100cqw-1rem)] rounded-xl border border-line-inverse dark:border-line-container bg-black p-3 text-label text-white/85 shadow-elevation-lg">
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 font-medium text-white">
          <Gamepad2 className="h-4 w-4" />
          {t('gamePanelTitle')}
        </span>
        <Button
          variant="immersive"
          size="auto"
          type="button"
          onClick={onClose}
          aria-label={t('gamePanelCloseAria')}
          className="border-0 px-1 text-size-badge text-white/60 hover:bg-white/10 hover:text-white"
        >
          {t('gamePanelClose')}
        </Button>
      </div>
      <Button
        variant="immersive"
        size="auto"
        type="button"
        onClick={onTogglePad}
        aria-pressed={padOn}
        className={
          'flex w-full items-center justify-between gap-0 rounded-md border border-line-container px-2 py-1.5 ' +
          (padOn
            ? 'border-transparent bg-cta text-cta-foreground'
            : 'border-line-inverse dark:border-line-container text-white/85 hover:bg-white/10')
        }
      >
        <span>{t('gamepadMapping')}</span>
        <span className="text-size-badge">
          {padOn ? t('gamepadStatusOn') : t('gamepadStatusOff')}
        </span>
      </Button>
      <div className="mt-1 min-h-4 text-size-badge text-white/60">
        {padInfo || t('gamepadWakeHint')}
      </div>
      <div className="mt-1 text-size-badge leading-5 text-white/55">{t('gamepadLegend')}</div>
      <Button
        variant="immersive"
        size="auto"
        type="button"
        onClick={onToggleGameKeys}
        aria-pressed={gameKeys}
        className={
          'mt-2 flex w-full items-center justify-between gap-0 rounded-md border border-line-container px-2 py-1.5 ' +
          (gameKeys
            ? 'border-transparent bg-cta text-cta-foreground'
            : 'border-line-inverse dark:border-line-container text-white/85 hover:bg-white/10')
        }
      >
        <span>{t('gameKeysLabel')}</span>
        <span className="text-size-badge">
          {gameKeys ? t('gameKeysWasd') : t('gamepadStatusOff')}
        </span>
      </Button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
