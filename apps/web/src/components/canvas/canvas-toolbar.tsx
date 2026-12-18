// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import {
  AlertTriangle,
  Check,
  CloudOff,
  Loader2,
  Maximize,
  PanelLeft,
  Redo2,
  Save,
  Sparkles,
  Undo2,
  Workflow,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button, Input } from '@ihui/ui-react'
import type { CanvasSyncState } from '@ihui/shared/canvas'

export interface CanvasToolbarProps {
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
  onImportAiPanels: () => void
  onSave: () => void
  dirty: boolean
  hasProject: boolean
  sync: CanvasSyncState
  onSwitchToDag: () => void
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
      icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />,
      text: translate('saving'),
      tone: 'text-muted-foreground',
    }
  }
  if (sync.status === 'conflict') {
    return {
      icon: <AlertTriangle className="h-3.5 w-3.5" />,
      text: translate('remoteNewer'),
      tone: 'text-amber-600 dark:text-amber-400',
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
      icon: <Loader2 className="h-3.5 w-3.5" />,
      text: translate('dirtySaving'),
      tone: 'text-muted-foreground',
    }
  }
  return {
    icon: <Check className="h-3.5 w-3.5" />,
    text: translate('synced'),
    tone: 'text-emerald-600 dark:text-emerald-400',
  }
}

/** 无限画布顶部工具栏:标题/撤销重做/缩放适配/AI 面板导入/云同步/旧 DAG 模式切换 */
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
  onImportAiPanels,
  onSave,
  dirty,
  hasProject,
  sync,
  onSwitchToDag,
}: CanvasToolbarProps) {
  const t = useTranslations('canvasWorkbench')
  const chip = syncChip(dirty, hasProject, sync, t)
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-lg bg-card px-3 py-2">
      <Button
        type="button"
        size="icon-sm"
        variant={paletteOpen ? 'secondary' : 'icon-muted'}
        aria-label={paletteOpen ? t('collapseSidebar') : t('expandSidebar')}
        onClick={onTogglePalette}
      >
        <PanelLeft className="h-4 w-4" />
      </Button>
      <Input
        value={title}
        aria-label={t('titleAria')}
        onFocus={onTitleEditStart}
        onBlur={onTitleEditEnd}
        onChange={(e) => onTitleChange(e.target.value)}
        className="h-8 w-[200px] text-label font-medium"
      />
      <span
        data-testid="canvas-sync-status"
        className={`flex max-w-[260px] items-center gap-1.5 truncate text-size-caption ${chip.tone}`}
      >
        {chip.icon}
        <span className="truncate">{chip.text}</span>
      </span>

      <div className="ml-auto flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          size="icon-sm"
          variant="icon-muted"
          aria-label={t('undo')}
          disabled={!canUndo}
          onClick={onUndo}
        >
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="icon-muted"
          aria-label={t('redo')}
          disabled={!canRedo}
          onClick={onRedo}
        >
          <Redo2 className="h-4 w-4" />
        </Button>
        <div className="flex items-center gap-1 rounded-md bg-muted/40 px-1">
          <Button
            type="button"
            size="icon-sm"
            variant="icon-muted"
            aria-label={t('zoomOut')}
            onClick={onZoomOut}
          >
            <ZoomOut className="h-4 w-4" />
          </Button>
          <span className="w-11 text-center text-size-caption tabular-nums text-muted-foreground">
            {zoomPercent}%
          </span>
          <Button
            type="button"
            size="icon-sm"
            variant="icon-muted"
            aria-label={t('zoomIn')}
            onClick={onZoomIn}
          >
            <ZoomIn className="h-4 w-4" />
          </Button>
        </div>
        <Button
          type="button"
          size="icon-sm"
          variant="icon-muted"
          aria-label={t('fitAll')}
          onClick={onFitView}
        >
          <Maximize className="h-4 w-4" />
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onImportAiPanels}>
          <Sparkles className="h-3.5 w-3.5" />
          <span>{t('importPanels')}</span>
        </Button>
        <Button type="button" size="sm" onClick={onSave} disabled={sync.saving}>
          {sync.saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>{t('save')}</span>
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onSwitchToDag}>
          <Workflow className="h-3.5 w-3.5" />
          <span>{t('dagMode')}</span>
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
