// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Copy, Layers, Trash2, X } from 'lucide-react'
import { Button, Input } from '@ihui/ui-react'
import { getCanvasNodeSpec, useCanvasStoreState, type CanvasNode } from '@ihui/shared/canvas'
import { useCanvasWorkbench } from './canvas-context'

export interface CanvasInspectorProps {
  node: CanvasNode
  onClose: () => void
  onDelete: () => void
  onDuplicate: () => void
  onBringToFront: () => void
}

/** 节点属性浮层:标题/尺寸/位置与快捷动作(复制/置顶/删除) */
export function CanvasInspector({
  node,
  onClose,
  onDelete,
  onDuplicate,
  onBringToFront,
}: CanvasInspectorProps) {
  const { store, beginEdit, endEdit } = useCanvasWorkbench()
  const state = useCanvasStoreState(store)
  const spec = getCanvasNodeSpec(node.type)
  const edges = state.doc.edges
  const inCount = edges.filter((edge) => edge.target === node.id).length
  const outCount = edges.filter((edge) => edge.source === node.id).length

  return (
    <aside
      data-testid="canvas-inspector"
      className="absolute right-3 top-3 z-10 flex w-[252px] max-h-[calc(100%-24px)] flex-col overflow-y-auto rounded-lg border border-line-container bg-card p-3 shadow-elevation-md"
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-label font-medium">节点属性</span>
        <Button type="button" size="icon-sm" variant="icon-muted" aria-label="关闭属性面板" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      <div className="mb-3 text-size-caption text-muted-foreground">{spec.description}</div>

      <label className="mb-1 block text-size-caption text-muted-foreground">
        标题
        <Input
          value={node.title}
          onFocus={beginEdit}
          onBlur={endEdit}
          onChange={(e) => store.updateNode(node.id, { title: e.target.value }, { history: false })}
          className="mt-1 h-7 text-label"
        />
      </label>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <label className="block text-size-caption text-muted-foreground">
          宽度
          <Input
            type="number"
            min={spec.minWidth}
            value={Math.round(node.width)}
            onFocus={beginEdit}
            onBlur={endEdit}
            onChange={(e) =>
              store.resizeNode(node.id, Number(e.target.value), node.height, { history: false })
            }
            className="mt-1 h-7 text-label"
          />
        </label>
        <label className="block text-size-caption text-muted-foreground">
          高度
          <Input
            type="number"
            min={spec.minHeight}
            value={Math.round(node.height)}
            onFocus={beginEdit}
            onBlur={endEdit}
            onChange={(e) =>
              store.resizeNode(node.id, node.width, Number(e.target.value), { history: false })
            }
            className="mt-1 h-7 text-label"
          />
        </label>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2 text-size-caption text-muted-foreground">
        <div>X: {Math.round(node.x)}</div>
        <div>Y: {Math.round(node.y)}</div>
        <div>上游连线: {inCount}</div>
        <div>下游连线: {outCount}</div>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <Button type="button" size="sm" variant="outline" onClick={onDuplicate}>
          <Copy className="h-3.5 w-3.5" />
          <span>复制节点</span>
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onBringToFront}>
          <Layers className="h-3.5 w-3.5" />
          <span>置于顶层</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="col-span-2 text-destructive"
          onClick={onDelete}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>删除节点</span>
        </Button>
      </div>
    </aside>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
