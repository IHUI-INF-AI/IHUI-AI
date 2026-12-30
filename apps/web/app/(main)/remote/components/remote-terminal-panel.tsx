// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Button, Input } from '@ihui/ui-react'
import { SquareTerminal, X } from 'lucide-react'

interface RemoteTerminalLine {
  id: number
  kind: 'cmd' | 'out' | 'err'
  text: string
}

export interface RemoteTerminalPanelProps {
  lines: RemoteTerminalLine[]
  input: string
  onInputChange: (value: string) => void
  onSubmit: () => void
  onClose: () => void
}

/** 远程终端：对齐 UU 远程的终端窗口，固定右下角，命令在被控电脑上执行。 */
export function RemoteTerminalPanel({
  lines,
  input,
  onInputChange,
  onSubmit,
  onClose,
}: RemoteTerminalPanelProps) {
  const t = useTranslations('remoteUi')
  return (
    <div className="absolute bottom-[64px] right-3 z-40 flex h-[min(56vh,420px)] max-h-[calc(100%-132px)] w-[min(92%,560px)] flex-col overflow-hidden rounded-lg border border-line-inverse bg-black text-white shadow-elevation-lg dark:border-line-container">
      <div className="flex items-center justify-between px-3 py-2">
        <span className="inline-flex items-center gap-1.5 text-body text-white/90">
          <SquareTerminal className="h-4 w-4" />
          {t('terminal')}
        </span>
        <Button
          size="icon-xs"
          onClick={onClose}
          aria-label={t('closeTerminal')}
          className="text-white/70 hover:bg-white/10 hover:text-white"
          variant="icon-muted"
        >
          <X />
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto bg-black/40 px-3 py-2 font-mono text-label leading-relaxed">
        {lines.length === 0 ? (
          <p className="text-white/50">{t('terminalHint')}</p>
        ) : (
          lines.map((line) => (
            <pre
              key={line.id}
              className={
                'whitespace-pre-wrap break-words ' +
                (line.kind === 'cmd'
                  ? 'text-white'
                  : line.kind === 'err'
                    ? 'text-red-400'
                    : 'text-white/80')
              }
            >
              {line.kind === 'cmd' ? `$ ${line.text}` : line.text}
            </pre>
          ))
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit()
        }}
        className="flex items-center gap-2 bg-black/50 px-3 py-2"
      >
        <Input
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          placeholder={t('terminalPlaceholder')}
          aria-label={t('terminalCommandAria')}
          autoComplete="off"
          spellCheck={false}
          className="h-8 flex-1 rounded-md border border-line-inverse dark:border-line-container bg-white/5 px-2 font-mono text-label text-white outline-none placeholder:text-white/40 focus:border-line-inverse dark:border-line-container-strong"
        />
        <Button
          variant="outline"
          type="submit"
          disabled={!input.trim()}
          className="inline-flex items-center rounded-md border border-line-inverse dark:border-line-container-strong px-2.5 text-label text-white hover:bg-white/10 disabled:opacity-40"
          size="sm"
        >
          {t('terminalExecute')}
        </Button>
      </form>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
