// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTranslations } from 'next-intl'
import type { TerminalSplitDirection } from '@/stores/terminal'
import { Copy, ClipboardPaste, Search as SearchIcon, Columns2, Rows2, Eraser } from 'lucide-react'
import type { ContextMenuState } from './types'
import { TapTarget } from '@ihui/ui-react'
import { clampWorkspaceFixedPos } from '@/lib/workspace-fixed-layer'

interface TerminalContextMenuProps {
  state: ContextMenuState
  onCopy: () => void
  onPaste: () => void
  onSearch: () => void
  onSplit: (direction: TerminalSplitDirection) => void
  onClear: () => void
}

/** 右键菜单:复制选中 / 粘贴 / 清屏 / 搜索 / 分屏 */
export function TerminalContextMenu({
  state,
  onCopy,
  onPaste,
  onSearch,
  onSplit,
  onClear,
}: TerminalContextMenuProps) {
  const t = useTranslations('ide')
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <TapTarget asChild><div
      className="fixed z-popover min-w-36 overflow-hidden rounded-md border border-line-container-strong bg-popover py-0.5 shadow-elevation-md"
      style={{
        // 封闭画框:卡内 fixed 以卡片为包含块,把鼠标视口坐标换成卡内坐标并 clamp(6 项约 200px 高)
        ...clampWorkspaceFixedPos(state.x, state.y, 160, 208),
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <TapTarget
        type="button"
        className="flex w-full items-center gap-2 px-2.5 py-1 text-left text-label transition-colors hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-40"
        onClick={onCopy}
        disabled={!state.hasSelection}
      >
        <Copy className="h-3 w-3" />
        <span>{t('terminalPanel.copySelection')}</span>
        <span className="ml-auto text-size-badge opacity-50">Ctrl+Shift+C</span>
      </TapTarget>
      <TapTarget
        type="button"
        className="flex w-full items-center gap-2 px-2.5 py-1 text-left text-label transition-colors hover:bg-accent hover:text-accent-foreground"
        onClick={onPaste}
      >
        <ClipboardPaste className="h-3 w-3" />
        <span>{t('terminalPanel.paste')}</span>
        <span className="ml-auto text-size-badge opacity-50">Ctrl+Shift+V</span>
      </TapTarget>
      <TapTarget
        type="button"
        className="flex w-full items-center gap-2 px-2.5 py-1 text-left text-label transition-colors hover:bg-accent hover:text-accent-foreground"
        onClick={onSearch}
      >
        <SearchIcon className="h-3 w-3" />
        <span>{t('terminalPanel.search')}</span>
        <span className="ml-auto text-size-badge opacity-50">Ctrl+F</span>
      </TapTarget>
      <TapTarget
        type="button"
        className="flex w-full items-center gap-2 px-2.5 py-1 text-left text-label transition-colors hover:bg-accent hover:text-accent-foreground"
        onClick={() => onSplit('vertical')}
      >
        <Columns2 className="h-3 w-3" />
        <span>{t('terminalPanel.splitVertical')}</span>
        <span className="ml-auto text-size-badge opacity-50">Ctrl+Shift+D</span>
      </TapTarget>
      <TapTarget
        type="button"
        className="flex w-full items-center gap-2 px-2.5 py-1 text-left text-label transition-colors hover:bg-accent hover:text-accent-foreground"
        onClick={() => onSplit('horizontal')}
      >
        <Rows2 className="h-3 w-3" />
        <span>{t('terminalPanel.splitHorizontal')}</span>
        <span className="ml-auto text-size-badge opacity-50">Ctrl+Shift+H</span>
      </TapTarget>
      <TapTarget
        type="button"
        className="flex w-full items-center gap-2 px-2.5 py-1 text-left text-label transition-colors hover:bg-accent hover:text-accent-foreground"
        onClick={onClear}
      >
        <Eraser className="h-3 w-3" />
        <span>{t('terminalPanel.clear')}</span>
      </TapTarget>
    </div></TapTarget>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
