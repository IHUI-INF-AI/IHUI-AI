// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  AlertTriangle,
  Check,
  CloudOff,
  Grid2X2,
  Maximize,
  PanelLeft,
  Redo2,
  Save,
  Sparkles,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Loading, Button, Input } from '@ihui/ui-react'
import type { CanvasSyncState } from '@ihui/shared/canvas'
import { Tooltip } from '@/components/feedback'

interface CanvasToolbarProps {
  title: string
  onTitleChange: (title: string) => void
  onTitleEditStart: () => void
  onTitleEditEnd: () => void
  paletteOpen: boolean
  onTogglePalette: () => void
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  zoomPercent: number
  onZoomOut: () => void
  onZoomIn: () => void
  onFitView: () => void
  onAutoLayout: () => void
  onImportAiPanels: () => void
  onSave: () => void
  dirty: boolean
  hasProject: boolean
  sync: CanvasSyncState
  /** AI 面板内嵌态:工具栏默认单行紧凑,窄面板自动折成两行有序工具条 */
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

/** 无限画布顶部工具栏:标题/撤销重做/缩放适配/AI 面板导入/云同步/保存 */
export function CanvasToolbar({
  title,
  onTitleChange,
  onTitleEditStart,
  onTitleEditEnd,
  paletteOpen,
  onTogglePalette,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  zoomPercent,
  onZoomOut,
  onZoomIn,
  onFitView,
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
  const chip = syncChip(dirty, hasProject, sync, t)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = React.useState(false)
  React.useEffect(() => {
    if (!compact) return
    const el = rootRef.current
    if (!el) return
    const update = (width: number) => setNarrow(width < 520)
    update(el.getBoundingClientRect().width)
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) update(entry.contentRect.width)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [compact])
  const stacked = compact && narrow
  const controlSize = compact ? 'icon-xs' : 'icon'
  const groupClass = 'flex shrink-0 items-center gap-0 rounded-md bg-muted-soft/70 p-0.5'

  const sidebarToggle = (
    <Button
      type="button"
      size={controlSize}
      variant={paletteOpen ? 'secondary' : 'icon-muted'}
      className="shrink-0"
      aria-label={paletteOpen ? t('collapseSidebar') : t('expandSidebar')}
      onClick={onTogglePalette}
    >
      <PanelLeft className="h-4 w-4" />
    </Button>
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
          ? 'h-7 min-w-0 flex-1 border-transparent bg-transparent px-1.5 text-label font-semibold hover:bg-muted-soft focus:border-line-container focus:bg-card'
          : 'h-8 w-[220px] border-transparent bg-transparent px-1.5 text-label font-semibold hover:bg-muted-soft focus:border-line-container focus:bg-card'
      }
    />
  )
  const syncBadge = (
    <Tooltip content={chip.text}>
      <span
        data-testid="canvas-sync-status"
        aria-label={chip.text}
        className={`flex shrink-0 items-center justify-center rounded-md bg-muted-soft/70 text-size-caption ${chip.tone} ${
          compact ? 'h-7 w-7' : 'h-8 max-w-[260px] gap-1.5 px-2'
        }`}
      >
        {chip.icon}
        {!compact && <span className="truncate">{chip.text}</span>}
      </span>
    </Tooltip>
  )
  const undoRedoGroup = (
    <div className={groupClass}>
      <Button
        type="button"
        size={controlSize}
        variant="icon-muted"
        aria-label={t('undo')}
        disabled={!canUndo}
        onClick={onUndo}
      >
        <Undo2 className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        size={controlSize}
        variant="icon-muted"
        aria-label={t('redo')}
        disabled={!canRedo}
        onClick={onRedo}
      >
        <Redo2 className="h-4 w-4" />
      </Button>
    </div>
  )
  const zoomGroup = (
    <div className={groupClass}>
      <Button
        type="button"
        size={controlSize}
        variant="icon-muted"
        aria-label={t('zoomOut')}
        onClick={onZoomOut}
      >
        <ZoomOut className="h-4 w-4" />
      </Button>
      <span
        className={`text-center text-size-caption font-medium tabular-nums text-foreground ${
          compact ? 'w-8' : 'w-11'
        }`}
      >
        {zoomPercent}%
      </span>
      <Button
        type="button"
        size={controlSize}
        variant="icon-muted"
        aria-label={t('zoomIn')}
        onClick={onZoomIn}
      >
        <ZoomIn className="h-4 w-4" />
      </Button>
    </div>
  )
  const fitGroup = (
    <div className={groupClass}>
      <Button
        type="button"
        size={controlSize}
        variant="icon-muted"
        aria-label={t('fitAll')}
        onClick={onFitView}
      >
        <Maximize className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        size={controlSize}
        variant="icon-muted"
        aria-label={tu('toolbarGridAria')}
        onClick={onAutoLayout}
      >
        <Grid2X2 className="h-4 w-4" />
      </Button>
    </div>
  )
  const importButton = compact ? (
    <Tooltip content={t('importPanels')}>
      <Button
        type="button"
        size={controlSize}
        variant="outline"
        aria-label={t('importPanels')}
        className="bg-card px-0"
        onClick={onImportAiPanels}
      >
        <Sparkles className="h-3.5 w-3.5" />
      </Button>
    </Tooltip>
  ) : (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="gap-1.5 bg-card px-2.5 text-size-caption"
      onClick={onImportAiPanels}
    >
      <Sparkles className="h-3.5 w-3.5" />
      <span>{t('importPanels')}</span>
    </Button>
  )
  const saveButtonIcon = sync.saving ? (
    <Loading iconOnly size="md" className="h-3.5 w-3.5" />
  ) : (
    <Save className="h-3.5 w-3.5" />
  )
  const saveButton =
    compact && !stacked ? (
      <Tooltip content={t('save')}>
        <span className="inline-flex">
          <Button
            type="button"
            size={controlSize}
            aria-label={t('save')}
            className="px-0 shadow-elevation-sm"
            onClick={onSave}
            disabled={sync.saving}
          >
            {saveButtonIcon}
          </Button>
        </span>
      </Tooltip>
    ) : (
      <Button
        type="button"
        size={stacked ? 'xs' : 'sm'}
        className={`${stacked ? 'gap-1 px-2' : 'gap-1.5 px-3'} text-size-caption shadow-elevation-sm`}
        onClick={onSave}
        disabled={sync.saving}
      >
        {saveButtonIcon}
        <span>{t('save')}</span>
      </Button>
    )

  if (stacked) {
    return (
      <div
        ref={rootRef}
        className="flex shrink-0 flex-col gap-1 rounded-lg border border-line-container bg-card px-1.5 py-1 shadow-elevation-sm"
      >
        <div className="flex items-center gap-1">
          {sidebarToggle}
          {titleInput}
          {syncBadge}
          {saveButton}
        </div>
        <div className="flex items-center gap-1">
          {undoRedoGroup}
          {zoomGroup}
          {fitGroup}
          <span className="ml-auto" />
          {importButton}
        </div>
      </div>
    )
  }

  return (
    <div
      ref={rootRef}
      className={`flex shrink-0 items-center rounded-xl border border-line-container bg-card shadow-elevation-sm ${
        compact ? 'h-11 gap-1 overflow-hidden px-1.5' : 'min-h-12 flex-wrap gap-2 px-2 py-1.5'
      }`}
    >
      {!compact && (
        <span
          aria-hidden="true"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground"
        >
          <Sparkles className="h-4 w-4" />
        </span>
      )}
      {sidebarToggle}
      {titleInput}
      {syncBadge}
      {!compact && (
        <span
          className="mx-1 hidden h-5 w-px shrink-0 bg-line-container sm:block"
          aria-hidden="true"
        />
      )}
      <div className={`ml-auto flex shrink-0 items-center ${compact ? 'gap-0.5' : 'gap-1.5'}`}>
        {undoRedoGroup}
        {zoomGroup}
        {fitGroup}
        {!compact && (
          <span className="mx-0.5 h-5 w-px shrink-0 bg-line-container" aria-hidden="true" />
        )}
        {importButton}
        {saveButton}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
