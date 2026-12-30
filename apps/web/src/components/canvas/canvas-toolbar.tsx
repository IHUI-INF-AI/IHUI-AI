// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import {
  AlertTriangle,
  Check,
  CloudOff,
  Grid2X2,
  MoreHorizontal,
  PanelLeft,
  Save,
  Sparkles,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Loading, Button, Input } from '@ihui/ui-react'
import type { ComponentProps } from 'react'
import type { CanvasSyncState } from '@ihui/shared/canvas'
import { Tooltip } from '@/components/feedback'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface CanvasToolbarProps {
  title: string
  onTitleChange: (title: string) => void
  onTitleEditStart: () => void
  onTitleEditEnd: () => void
  paletteOpen: boolean
  onTogglePalette: () => void
  onAutoLayout: () => void
  onImportAiPanels: () => void
  onSave: () => void
  dirty: boolean
  hasProject: boolean
  sync: CanvasSyncState
  /** AI 面板内嵌态:标题/同步/更多/保存收成一条不抢视线的顶栏 */
  compact?: boolean
}

function syncChip(
  dirty: boolean,
  hasProject: boolean,
  sync: CanvasSyncState,
  translate: (key: string) => string,
) {
  if (!hasProject) {
    return {
      icon: <CloudOff className="h-3.5 w-3.5" />,
      text: translate('localDraft'),
      tone: 'text-muted-foreground',
    }
  }
  if (sync.status === 'saving') {
    return {
      icon: <Loading iconOnly size="md" className="h-3.5 w-3.5" />,
      text: translate('saving'),
      tone: 'text-muted-foreground',
    }
  }
  if (sync.status === 'conflict') {
    return {
      icon: <AlertTriangle className="h-3.5 w-3.5" />,
      text: translate('remoteNewer'),
      tone: 'text-warning-text',
    }
  }
  if (sync.status === 'error') {
    return {
      icon: <AlertTriangle className="h-3.5 w-3.5" />,
      text: sync.error ?? translate('syncFailed'),
      tone: 'text-destructive',
    }
  }
  if (dirty) {
    return {
      icon: <Loading iconOnly size="md" className="h-3.5 w-3.5" />,
      text: translate('dirtySaving'),
      tone: 'text-muted-foreground',
    }
  }
  return {
    icon: <Check className="h-3.5 w-3.5" />,
    text: translate('synced'),
    tone: 'text-muted-foreground',
  }
}

type ToolbarIconButtonProps = Omit<ComponentProps<typeof Button>, 'size'> & {
  compact: boolean
}

/** 工具栏图标按钮:紧凑态 28(icon-xs),常规态 32(icon),均走 Button 单一尺寸档 */
function ToolbarIconButton({ compact, ...props }: ToolbarIconButtonProps) {
  return compact ? <Button size="icon-xs" {...props} /> : <Button size="icon" {...props} />
}

/**
 * 无限画布顶部工具栏(极简专业工具风):
 * 只保留侧栏开关、画布标题、同步状态、更多菜单与保存;
 * 撤销重做/缩放/适配下沉到画布左下角悬浮胶囊(canvas-view-dock.tsx),
 * 自动排版与导入 AI 面板收进「更多」菜单,保存只在有改动或出错时点亮。
 */
export function CanvasToolbar({
  title,
  onTitleChange,
  onTitleEditStart,
  onTitleEditEnd,
  paletteOpen,
  onTogglePalette,
  onAutoLayout,
  onImportAiPanels,
  onSave,
  dirty,
  hasProject,
  sync,
  compact = false,
}: CanvasToolbarProps) {
  const t = useTranslations('canvasWorkbench')
  const tu = useTranslations('canvasUi')
  const tc = useTranslations('common')
  const chip = syncChip(dirty, hasProject, sync, t)
  const emphasizedSave = dirty || sync.status === 'error' || sync.status === 'conflict'

  const saveButtonIcon = sync.saving ? (
    <Loading iconOnly size="md" className="h-3.5 w-3.5" />
  ) : (
    <Save className="h-3.5 w-3.5" />
  )

  const sidebarToggle = (
    <Tooltip content={paletteOpen ? t('collapseSidebar') : t('expandSidebar')}>
      <ToolbarIconButton
        type="button"
        compact={compact}
        variant={paletteOpen ? 'secondary' : 'icon-muted'}
        className="shrink-0"
        aria-label={paletteOpen ? t('collapseSidebar') : t('expandSidebar')}
        onClick={onTogglePalette}
      >
        <PanelLeft className="h-4 w-4" />
      </ToolbarIconButton>
    </Tooltip>
  )

  const titleInput = (
    <Input
      value={title}
      aria-label={t('titleAria')}
      onFocus={onTitleEditStart}
      onBlur={onTitleEditEnd}
      onChange={(e) => onTitleChange(e.target.value)}
      className={
        compact
          ? 'h-7 min-w-0 flex-1 border-transparent bg-transparent px-1.5 text-size-caption font-medium hover:bg-muted-soft/60 focus:border-line-container focus:bg-card'
          : 'h-8 w-[220px] border-transparent bg-transparent px-1.5 text-label font-medium hover:bg-muted-soft/60 focus:border-line-container focus:bg-card'
      }
    />
  )

  const syncBadge = (
    <Tooltip content={chip.text}>
      <span
        data-testid="canvas-sync-status"
        aria-label={chip.text}
        className={`flex shrink-0 items-center justify-center rounded-md text-size-caption ${chip.tone} ${
          compact ? 'h-7 w-7' : 'h-8 max-w-[260px] gap-1.5 px-2'
        }`}
      >
        {chip.icon}
        {!compact && <span className="truncate">{chip.text}</span>}
      </span>
    </Tooltip>
  )

  const moreMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <ToolbarIconButton
          type="button"
          compact={compact}
          variant="icon-muted"
          aria-label={tc('moreActions')}
          data-testid="canvas-toolbar-more"
          className="shrink-0"
        >
          <MoreHorizontal className="h-4 w-4" />
        </ToolbarIconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="z-popover w-52 rounded-md border border-line-container bg-popover p-1 shadow-elevation-md"
      >
        <DropdownMenuItem
          data-testid="canvas-toolbar-auto-layout"
          onSelect={onAutoLayout}
          className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-body outline-none data-[highlighted]:bg-muted"
        >
          <Grid2X2 className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="truncate">{tu('toolbarGridAria')}</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          data-testid="canvas-toolbar-import"
          onSelect={onImportAiPanels}
          className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-body outline-none data-[highlighted]:bg-muted"
        >
          <Sparkles className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="truncate">{t('importPanels')}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const saveButton = compact ? (
    <Tooltip content={t('save')}>
      <span className="inline-flex">
        <ToolbarIconButton
          type="button"
          compact={compact}
          variant={emphasizedSave ? 'default' : 'icon-muted'}
          aria-label={t('save')}
          data-testid="canvas-save"
          className="shrink-0"
          onClick={onSave}
          disabled={sync.saving}
        >
          {saveButtonIcon}
        </ToolbarIconButton>
      </span>
    </Tooltip>
  ) : (
    <Button
      type="button"
      size="sm"
      variant={emphasizedSave ? 'default' : 'outline'}
      data-testid="canvas-save"
      className="gap-1.5 px-2.5 text-size-caption"
      onClick={onSave}
      disabled={sync.saving}
    >
      {saveButtonIcon}
      <span>{t('save')}</span>
    </Button>
  )

  return (
    <div
      data-testid="canvas-toolbar"
      className={`flex shrink-0 items-center bg-shell-panel ${
        compact ? 'h-9 gap-1 px-0.5' : 'min-h-10 gap-2 px-1 py-0.5'
      }`}
    >
      {sidebarToggle}
      {titleInput}
      <div className="ml-auto flex shrink-0 items-center gap-0.5">
        {syncBadge}
        {moreMenu}
        {saveButton}
      </div>
    </div>
  )
}
