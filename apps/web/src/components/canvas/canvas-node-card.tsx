// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  Handle,
  NodeResizer,
  Position,
  useViewport,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import {
  FileText,
  Image as ImageIcon,
  MessageSquare,
  Music,
  Sparkles,
  Type,
  Video,
} from 'lucide-react'
import { getCanvasNodeSpec, type CanvasNode } from '@ihui/shared/canvas'
import { useCanvasWorkbench } from './canvas-context'
import { CanvasMediaNodeBody } from './canvas-media-node-body'
import { CanvasAiPanelNodeBody } from './canvas-ai-panel-body'
import { cn } from '@/lib/utils'

export type CanvasFlowNode = Node<{ node: CanvasNode }, 'ihuiCanvasNode'>

function NodeIcon({ node }: { node: CanvasNode }) {
  const cls = 'h-3.5 w-3.5 shrink-0'
  if (node.type === 'ai-panel:chat') return <MessageSquare className={cls} />
  if (node.type.startsWith('ai-panel:')) return <Sparkles className={cls} />
  if (node.type === 'image') return <ImageIcon className={cls} />
  if (node.type === 'video') return <Video className={cls} />
  if (node.type === 'audio') return <Music className={cls} />
  if (node.type === 'script') return <FileText className={cls} />
  return <Type className={cls} />
}

/**
 * 无限画布节点卡片(Web,ReactFlow 自定义节点)。
 * 头部可拖拽;缩放走 NodeResizer;内容区按节点类型渲染媒体编辑器或 AI 面板组件。
 */
export const CanvasNodeCard = React.memo(function CanvasNodeCard({
  data,
  selected,
}: NodeProps<CanvasFlowNode>) {
  const { store, beginEdit, endEdit } = useCanvasWorkbench()
  const { zoom } = useViewport()
  const node = data.node
  if (!node) return null
  const spec = getCanvasNodeSpec(node.type)
  const isAiPanel = node.type.startsWith('ai-panel:')

  return (
    <>
      <NodeResizer
        isVisible={Boolean(selected)}
        minWidth={spec.minWidth}
        minHeight={spec.minHeight}
        onResizeStart={() => beginEdit()}
        onResize={(_, params) =>
          store.resizeNode(node.id, params.width, params.height, { history: false })
        }
        onResizeEnd={() => endEdit()}
        lineClassName="!border-line-focus"
        handleClassName="!h-2 !w-2 !rounded-xs !border !border-line-focus !bg-card"
      />
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !min-h-0 !min-w-0 !ring-2 !ring-card !bg-primary"
      />
      <div
        data-testid={`canvas-node-${node.id}`}
        data-node-type={node.type}
        className={cn(
          'flex h-full w-full flex-col overflow-hidden rounded-lg border border-line-container bg-card text-foreground shadow-elevation-sm transition-colors',
          selected ? 'border-line-focus' : 'border-line-container hover:border-line-container-strong',
        )}
      >
        <div className="canvas-node-drag-handle flex h-8 shrink-0 cursor-grab items-center gap-1.5 bg-muted/40 px-2.5 active:cursor-grabbing">
          <span className="text-muted-foreground">
            <NodeIcon node={node} />
          </span>
          <span className="min-w-0 flex-1 truncate text-label font-medium">{node.title}</span>
          {isAiPanel && (
            <span className="shrink-0 rounded-xs bg-accent px-1 py-0.5 text-size-badge text-accent-foreground">
              AI 面板
            </span>
          )}
        </div>
        <div className={cn('min-h-0 flex-1', isAiPanel ? 'overflow-hidden' : 'p-2')}>
          {isAiPanel ? (
            <CanvasAiPanelNodeBody node={node} live={Boolean(selected) || zoom >= 0.5} />
          ) : (
            <CanvasMediaNodeBody node={node} />
          )}
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !min-h-0 !min-w-0 !ring-2 !ring-card !bg-primary"
      />
    </>
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
