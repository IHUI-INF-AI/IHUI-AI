// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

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
  /** AI 面板内嵌态:工具栏更紧凑,标题与同步状态收窄 */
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
  return (
    <div
      className={`flex shrink-0 flex-wrap items-center rounded-xl border border-line-container bg-card px-2 py-1.5 shadow-elevation-sm ${
        compact ? 'gap-1.5' : 'gap-2'
      }`}
    >
      <span
        aria-hidden="true"
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground"
      >
        <Sparkles className="h-4 w-4" />
      </span>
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
        className={
          compact
            ? 'h-8 w-[124px] border-transparent bg-transparent px-1.5 text-label font-semibold hover:bg-muted-soft focus:border-line-container focus:bg-card'
            : 'h-8 w-[220px] border-transparent bg-transparent px-1.5 text-label font-semibold hover:bg-muted-soft focus:border-line-container focus:bg-card'
        }
      />
      <Tooltip content={chip.text}>
        <span
          data-testid="canvas-sync-status"
          className={`flex h-8 items-center gap-1.5 rounded-md bg-muted-soft px-2 text-size-caption ${compact ? 'max-w-[128px]' : 'max-w-[260px]'} ${chip.tone}`}
        >
          {chip.icon}
          <span className="truncate">{chip.text}</span>
        </span>
      </Tooltip>

      <span
        className="mx-1 hidden h-5 w-px shrink-0 bg-line-container sm:block"
        aria-hidden="true"
      />

      <div className={`ml-auto flex flex-wrap items-center ${compact ? 'gap-1.5' : 'gap-2'}`}>
        <div className="flex items-center gap-0.5 rounded-md border border-line-container bg-card p-0.5">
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
        </div>
        <div
          className={`flex items-center gap-0.5 rounded-md border border-line-container bg-muted-soft p-0.5`}
        >
          <Button
            type="button"
            size="icon-sm"
            variant="icon-muted"
            aria-label={t('zoomOut')}
            onClick={onZoomOut}
          >
            <ZoomOut className="h-4 w-4" />
          </Button>
          <span
            className={`text-center text-size-caption font-medium tabular-nums text-foreground ${
              compact ? 'w-9' : 'w-11'
            }`}
          >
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
        <div className="flex items-center gap-0.5 rounded-md border border-line-container bg-card p-0.5">
          <Button
            type="button"
            size="icon-sm"
            variant="icon-muted"
            aria-label={t('fitAll')}
            onClick={onFitView}
          >
            <Maximize className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="icon-muted"
            aria-label={tu('toolbarGridAria')}
            onClick={onAutoLayout}
          >
            <Grid2X2 className="h-4 w-4" />
          </Button>
        </div>
        <span className="mx-0.5 h-5 w-px shrink-0 bg-line-container" aria-hidden="true" />
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-8 gap-1.5 bg-card px-2.5 text-size-caption"
          onClick={onImportAiPanels}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{t('importPanels')}</span>
        </Button>
        <Button
          type="button"
          size="sm"
          className="h-8 gap-1.5 px-3 text-size-caption shadow-elevation-sm"
          onClick={onSave}
          disabled={sync.saving}
        >
          {sync.saving ? (
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>{t('save')}</span>
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
