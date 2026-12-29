// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { ComponentType } from 'react'
import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  Columns3,
  Copy,
  Grid2X2,
  Lock,
  Play,
  Rows3,
  Unlock,
} from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { callCanvasSiteCapabilityTool } from '@ihui/api-client'
import {
  isCanvasRunnableNode,
  useCanvasStoreState,
  type CanvasAlignMode,
} from '@ihui/shared/canvas'
import { useCanvasWorkbench } from './canvas-context'

const ALIGN_ACTIONS: readonly {
  mode: CanvasAlignMode
  labelKey: string
  icon: ComponentType<{ className?: string }>
}[] = [
  { mode: 'left', labelKey: 'alignLeft', icon: AlignStartVertical },
  { mode: 'center-x', labelKey: 'alignCenterX', icon: AlignCenterVertical },
  { mode: 'right', labelKey: 'alignRight', icon: AlignEndVertical },
  { mode: 'top', labelKey: 'alignTop', icon: AlignStartHorizontal },
  { mode: 'middle-y', labelKey: 'alignMiddleY', icon: AlignCenterHorizontal },
  { mode: 'bottom', labelKey: 'alignBottom', icon: AlignEndHorizontal },
]

/** 多选节点时的悬浮整理条:对齐、等距分布、自动排版、复制、批量锁定与删除 */
export function CanvasSelectionBar({ offsetLeft = 0 }: { offsetLeft?: number }) {
  const t = useTranslations('canvasUi')
  const { store, autoLayoutGrid } = useCanvasWorkbench()
  const { doc, selectedNodeIds } = useCanvasStoreState(store)
  if (selectedNodeIds.length < 2) return null
  const selected = doc.nodes.filter((node) => selectedNodeIds.includes(node.id))
  const movableCount = selected.filter((node) => !node.locked).length
  const allLocked = selected.length > 0 && selected.every((node) => node.locked)
  const canAlign = movableCount >= 2
  const canDistribute = movableCount >= 3
  const runnableIds = selected.filter(isCanvasRunnableNode).map((node) => node.id)

  return (
    <div
      data-testid="canvas-selection-bar"
      role="toolbar"
      aria-label={t('toolbarAria')}
      style={{
        left: offsetLeft > 0 ? `calc(50% + ${offsetLeft / 2}px)` : '50%',
        width: 'max-content',
        maxWidth: `calc(100% - ${offsetLeft + 24}px)`,
      }}
      className="absolute top-3 z-20 flex -translate-x-1/2 flex-wrap items-center justify-center gap-0.5 rounded-xl border border-line-container bg-card/95 px-2 py-1 shadow-elevation-lg backdrop-blur-sm"
    >
      <span className="mr-1.5 rounded-md bg-muted-soft px-2 py-0.5 text-size-caption font-medium tabular-nums text-foreground">
        {t('selectedCount', { count: selected.length })}
      </span>
      <Button
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label={t('runSelectedChain')}
        data-testid="canvas-selection-run-chain"
        disabled={runnableIds.length === 0}
        onClick={() =>
          void store.runNodeChainWithCapabilities(runnableIds, callCanvasSiteCapabilityTool)
        }
      >
        <Play className="h-3.5 w-3.5" />
      </Button>
      <span className="mx-1 h-5 w-px shrink-0 bg-line-container" aria-hidden="true" />
      {ALIGN_ACTIONS.map(({ mode, labelKey, icon: Icon }) => (
        <Button
          key={mode}
          type="button"
          size="icon-sm"
          variant="icon-muted"
          aria-label={t(labelKey)}
          disabled={!canAlign}
          onClick={() => store.alignSelected(mode)}
        >
          <Icon className="h-3.5 w-3.5" />
        </Button>
      ))}
      <span className="mx-1 h-5 w-px shrink-0 bg-line-container" aria-hidden="true" />
      <Button
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label={t('distributeH')}
        disabled={!canDistribute}
        onClick={() => store.distributeSelected('horizontal')}
      >
        <AlignHorizontalDistributeCenter className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label={t('distributeV')}
        disabled={!canDistribute}
        onClick={() => store.distributeSelected('vertical')}
      >
        <AlignVerticalDistributeCenter className="h-3.5 w-3.5" />
      </Button>
      <span className="mx-1 h-5 w-px shrink-0 bg-line-container" aria-hidden="true" />
      <Button
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label={t('rowLayout')}
        disabled={!canAlign}
        onClick={() => store.autoLayoutNodes('row')}
      >
        <Columns3 className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label={t('columnLayout')}
        disabled={!canAlign}
        onClick={() => store.autoLayoutNodes('column')}
      >
        <Rows3 className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label={t('gridLayout')}
        disabled={!canAlign}
        onClick={() => (autoLayoutGrid ? autoLayoutGrid() : store.autoLayoutNodes('grid'))}
      >
        <Grid2X2 className="h-3.5 w-3.5" />
      </Button>
      <span className="mx-1 h-5 w-px shrink-0 bg-line-container" aria-hidden="true" />
      <Button
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label={t('duplicateSelected')}
        onClick={() => store.duplicateSelected()}
      >
        <Copy className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label={allLocked ? t('unlockSelected') : t('lockSelected')}
        onClick={() => store.setSelectedLocked(!allLocked)}
      >
        {allLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
      </Button>
      <RowDeleteButton
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label={t('deleteSelected')}
        className="text-destructive"
        onClick={() => store.removeSelected()}
        tone="default"
        iconClassName="h-3.5 w-3.5"
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
