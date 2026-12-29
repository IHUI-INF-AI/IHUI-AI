// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import {
  Clipboard,
  Download,
  FolderUp,
  Gamepad2,
  Keyboard,
  Minus,
  PictureInPicture2,
  Plus,
  Send,
  SquareTerminal,
  Volume2,
  VolumeX,
} from 'lucide-react'

import type { MobileTabProps } from './remote-mobile-types'
import { RowTile, SectionTitle, StackTile } from './remote-mobile-ui'
import { Input, Button } from '@ihui/ui-react'

/** 工具页：键盘、剪贴板、声音、小窗、手柄、终端、音量与文件传输。 */
export function ToolsTab({
  phase,
  keyboardOpen,
  onToggleKeyboard,
  clipboardOn,
  onToggleClipboard,
  audioOn,
  onToggleAudio,
  padPanel,
  onTogglePad,
  termOpen,
  onToggleTerm,
  miniOn,
  onToggleMini,
  fileInputRef,
  downloadPath,
  onDownloadPathChange,
  onDownloadFile,
  transfer,
  onPushClipboard,
  onSendKey,
  onPanelOpenChange,
  flashHint,
}: MobileTabProps) {
  const t = useTranslations('remoteUi')
  const streaming = phase === 'streaming'

  const toggleAndClose = (fn: () => void) => {
    fn()
    onPanelOpenChange(false)
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <SectionTitle>{t('toolsSection')}</SectionTitle>
        <div className="grid grid-cols-2 gap-1.5">
          <RowTile
            icon={<Keyboard />}
            label={t('keyboard')}
            active={keyboardOpen}
            ariaLabel={keyboardOpen ? t('closeKeyboard') : t('keyboard')}
            onClick={() => toggleAndClose(onToggleKeyboard)}
          />
          <RowTile
            icon={<Clipboard />}
            label={t('clipboard')}
            sub={t('clipboardState', { state: t(clipboardOn ? 'on' : 'off') })}
            active={clipboardOn}
            onClick={() => {
              onToggleClipboard()
              flashHint(`${t('clipboard')} · ${t(clipboardOn ? 'off' : 'on')}`)
            }}
          />
          <RowTile
            icon={audioOn ? <Volume2 /> : <VolumeX />}
            label={t('sound')}
            sub={t('soundState', { state: t(audioOn ? 'on' : 'off') })}
            active={audioOn}
            onClick={() => {
              onToggleAudio()
              flashHint(`${t('soundState', { state: t(audioOn ? 'off' : 'on') })}`)
            }}
          />
          <RowTile
            icon={<PictureInPicture2 />}
            label={t('mini')}
            active={miniOn}
            onClick={() => toggleAndClose(onToggleMini)}
          />
          <RowTile
            icon={<Gamepad2 />}
            label={t('gamepad')}
            active={padPanel}
            onClick={() => toggleAndClose(onTogglePad)}
          />
          <RowTile
            icon={<SquareTerminal />}
            label={t('terminal')}
            active={termOpen}
            onClick={() => toggleAndClose(onToggleTerm)}
          />
        </div>
      </div>

      <div>
        <SectionTitle>{t('clipboard')}</SectionTitle>
        <Button
          size="lg"
          variant="bare"
          type="button"
          disabled={!streaming}
          onClick={onPushClipboard}
          className="flex w-full items-center justify-center gap-1.5 rounded-md bg-white/[0.06] px-3 text-label font-medium text-white/85 transition-colors hover:bg-white/[0.12] active:scale-[0.98] active:bg-white/20 disabled:pointer-events-none disabled:opacity-35"
        >
          <Send className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{t('pushClipboardShort')}</span>
        </Button>
      </div>

      <div>
        <SectionTitle>{t('sound')}</SectionTitle>
        <div className="grid grid-cols-3 gap-1.5">
          <StackTile
            icon={<Minus />}
            label={t('volumeDown')}
            disabled={!streaming}
            onClick={() => onSendKey('AudioVolumeDown')}
          />
          <StackTile
            icon={<VolumeX />}
            label={t('mute')}
            disabled={!streaming}
            onClick={() => onSendKey('AudioVolumeMute')}
          />
          <StackTile
            icon={<Plus />}
            label={t('volumeUp')}
            disabled={!streaming}
            onClick={() => onSendKey('AudioVolumeUp')}
          />
        </div>
      </div>

      <div>
        <SectionTitle>{t('fileTransfer')}</SectionTitle>
        <div className="grid grid-cols-2 gap-1.5">
          <RowTile
            icon={<FolderUp />}
            label={t('sendFile')}
            onClick={() => fileInputRef.current?.click()}
          />
          <RowTile
            icon={<Download />}
            label={t('retrieve')}
            disabled={!downloadPath.trim()}
            onClick={onDownloadFile}
          />
        </div>
        <Input
          value={downloadPath}
          onChange={(e) => onDownloadPathChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && downloadPath.trim()) onDownloadFile()
          }}
          placeholder={t('pcPathPlaceholder')}
          aria-label={t('retrieveFromPc')}
          className="font-[weight:inherit] mt-1.5 h-10 w-full rounded-md border-0 bg-white/[0.06] px-3 text-label text-white shadow-none outline-none ring-1 ring-transparent transition-colors placeholder:text-white/30 focus:bg-white/[0.09] focus:ring-line-inverse dark:focus:ring-line-container-strong"
        />
        {transfer && (
          <div className="mt-1.5 rounded-xl bg-white/[0.06] px-3 py-2">
            <div className="flex items-center justify-between gap-2 text-size-caption">
              <span className="truncate text-white/80">{transfer.name}</span>
              <span className="shrink-0 text-white/45">{Math.round(transfer.pct)}%</span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-md bg-white/10">
              <div
                className="h-full rounded-md bg-white transition-[width] duration-200"
                style={{ width: `${Math.max(0, Math.min(100, transfer.pct))}%` }}
              />
            </div>
            {transfer.note && (
              <div className="mt-1 truncate text-size-badge text-white/40">{transfer.note}</div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
