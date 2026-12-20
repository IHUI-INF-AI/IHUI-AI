// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { ComponentType } from 'react'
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
  Rows3,
  Unlock,
} from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { useCanvasStoreState, type CanvasAlignMode } from '@ihui/shared/canvas'
import { useCanvasWorkbench } from './canvas-context'

const ALIGN_ACTIONS: readonly {
  mode: CanvasAlignMode
  label: string
  icon: ComponentType<{ className?: string }>
}[] = [
  { mode: 'left', label: '左对齐', icon: AlignStartVertical },
  { mode: 'center-x', label: '水平居中', icon: AlignCenterVertical },
  { mode: 'right', label: '右对齐', icon: AlignEndVertical },
  { mode: 'top', label: '顶对齐', icon: AlignStartHorizontal },
  { mode: 'middle-y', label: '垂直居中', icon: AlignCenterHorizontal },
  { mode: 'bottom', label: '底对齐', icon: AlignEndHorizontal },
]

/** 多选节点时的悬浮整理条:对齐、等距分布、自动排版、复制、批量锁定与删除 */
export function CanvasSelectionBar({ offsetLeft = 0 }: { offsetLeft?: number }) {
  const { store, autoLayoutGrid } = useCanvasWorkbench()
  const { doc, selectedNodeIds } = useCanvasStoreState(store)
  if (selectedNodeIds.length < 2) return null
  const selected = doc.nodes.filter((node) => selectedNodeIds.includes(node.id))
  const movableCount = selected.filter((node) => !node.locked).length
  const allLocked = selected.length > 0 && selected.every((node) => node.locked)
  const canAlign = movableCount >= 2
  const canDistribute = movableCount >= 3

  return (
    <div
      data-testid="canvas-selection-bar"
      role="toolbar"
      aria-label="多选节点整理"
      style={{
        left: offsetLeft > 0 ? `calc(50% + ${offsetLeft / 2}px)` : '50%',
        width: 'max-content',
        maxWidth: `calc(100% - ${offsetLeft + 24}px)`,
      }}
      className="absolute top-3 z-10 flex -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-lg border border-line-container bg-card px-2 py-1.5 shadow-elevation-md"
    >
      <span className="px-1 text-size-caption text-muted-foreground">
        已选 {selected.length} 个
      </span>
      {ALIGN_ACTIONS.map(({ mode, label, icon: Icon }) => (
        <Button
          key={mode}
          type="button"
          size="icon-sm"
          variant="icon-muted"
          aria-label={label}
          disabled={!canAlign}
          onClick={() => store.alignSelected(mode)}
        >
          <Icon className="h-3.5 w-3.5" />
        </Button>
      ))}
      <span className="mx-0.5 h-5 w-px bg-line-divider" aria-hidden />
      <Button
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label="水平等距分布"
        disabled={!canDistribute}
        onClick={() => store.distributeSelected('horizontal')}
      >
        <AlignHorizontalDistributeCenter className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label="垂直等距分布"
        disabled={!canDistribute}
        onClick={() => store.distributeSelected('vertical')}
      >
        <AlignVerticalDistributeCenter className="h-3.5 w-3.5" />
      </Button>
      <span className="mx-0.5 h-5 w-px bg-line-divider" aria-hidden />
      <Button
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label="横向排成一行"
        disabled={!canAlign}
        onClick={() => store.autoLayoutNodes('row')}
      >
        <Columns3 className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label="纵向排成一列"
        disabled={!canAlign}
        onClick={() => store.autoLayoutNodes('column')}
      >
        <Rows3 className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label="网格自动排版"
        disabled={!canAlign}
        onClick={() => (autoLayoutGrid ? autoLayoutGrid() : store.autoLayoutNodes('grid'))}
      >
        <Grid2X2 className="h-3.5 w-3.5" />
      </Button>
      <span className="mx-0.5 h-5 w-px bg-line-divider" aria-hidden />
      <Button
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label="复制选中节点"
        onClick={() => store.duplicateSelected()}
      >
        <Copy className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label={allLocked ? '解除选中节点锁定' : '锁定选中节点'}
        onClick={() => store.setSelectedLocked(!allLocked)}
      >
        {allLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
      </Button>
      <RowDeleteButton
        type="button"
        size="icon-sm"
        variant="icon-muted"
        aria-label="删除选中节点"
        className="text-destructive"
        onClick={() => store.removeSelected()}
        tone="default"
        iconClassName="h-3.5 w-3.5"
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
