// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Handle, NodeResizer, Position, useStore, type Node, type NodeProps } from '@xyflow/react'
import { GripVertical, Lock } from 'lucide-react'
import {
  CANVAS_ACTION_NODE_TYPE,
  CANVAS_FILE_NODE_TYPE,
  CANVAS_SURFACE_NODE_TYPE,
  canvasInputPortsOf,
  canvasOutputPortsOf,
  canvasToneOfNode,
  getCanvasNodeSpec,
  isCanvasNodeLive,
  type CanvasNode,
} from '@ihui/shared/canvas'
import { aiPanelTabOfNodeType } from '@ihui/shared/canvas/registry'
import { useCanvasWorkbench } from './canvas-context'
import { CanvasActionNodeBody } from './canvas-action-node-body'
import { CanvasFileNodeBody } from './canvas-file-node-body'
import { CanvasMediaNodeBody } from './canvas-media-node-body'
import { CanvasAiPanelNodeBody } from './canvas-ai-panel-body'
import { CanvasAiPanelPreview } from './canvas-ai-panel-preview'
import { CanvasNodeTypeIcon } from './canvas-node-icon'
import { CanvasSurfaceNodeBody } from './canvas-surface-node-body'
import { CanvasWorkNodeBody } from './canvas-work-node-body'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'

export type CanvasFlowNode = Node<
  { node: CanvasNode; aiActive?: boolean; aiBadge?: string },
  'ihuiCanvasNode'
>

const ACCENT_DOT_CLASS: Record<string, string> = {
  neutral: 'bg-muted-foreground',
  blue: 'bg-info',
  green: 'bg-success',
  amber: 'bg-warning',
  red: 'bg-destructive',
  purple: 'bg-[var(--chart-5)]',
}

function handleTop(index: number, total: number): string {
  if (total <= 1) return '50%'
  return `${Math.round(((index + 1) / (total + 1)) * 100)}%`
}

const MEDIA_TYPES = new Set(['text', 'script', 'image', 'video', 'audio'])

/**
 * 无限画布节点卡片(Web,ReactFlow 自定义节点)。
 * 头部可拖拽;缩放走 NodeResizer;内容区按节点类型渲染媒体编辑器或 AI 面板组件。
 */
export const CanvasNodeCard = React.memo(function CanvasNodeCard({
  data,
  selected,
}: NodeProps<CanvasFlowNode>) {
  const t = useTranslations('canvasUi')
  const { store, beginEdit, endEdit } = useCanvasWorkbench()
  // 只订阅「是否达到放大阈值」这个布尔值:平移画布时不再每帧重渲染 28 张节点卡片。
  const liveZoom = useStore((state) => isCanvasNodeLive(false, state.transform[2]))
  const overviewZoom = useStore((state) => state.transform[2] < 0.4)
  const detailZoom = useStore((state) => state.transform[2] >= 0.85)
  const node = data.node
  if (!node) return null
  const aiActive = Boolean(data.aiActive)
  const aiGenerating = String(node.data?.status ?? '') === 'generating'
  const aiBadge =
    typeof data.aiBadge === 'string' && data.aiBadge.trim() ? data.aiBadge.trim() : null
  const aiBadgeBusy = aiGenerating || (aiBadge ? aiBadge.includes('中') : true)
  const aiBadgeText = aiBadge ?? (aiGenerating ? t('aiGenerating') : t('aiOperating'))
  const aiBadgeAria = aiBadgeBusy
    ? aiGenerating
      ? t('aiGeneratingNode')
      : t('aiOperatingNode')
    : aiBadgeText.includes('失败')
      ? t('aiFailedNode')
      : t('aiDoneNode')
  const spec = getCanvasNodeSpec(node.type)
  const isAiPanel = node.type.startsWith('ai-panel:')
  const aiPanelTab = isAiPanel ? aiPanelTabOfNodeType(node.type) : null
  const isSurface = node.type === CANVAS_SURFACE_NODE_TYPE
  const isAction = node.type === CANVAS_ACTION_NODE_TYPE
  const isFile = node.type === CANVAS_FILE_NODE_TYPE
  const isMedia = MEDIA_TYPES.has(node.type)
  // AI 面板画布默认总览态只显示内容型摘要卡片;单独选中或放大到 175% 以上才挂载完整组件。
  const live = Boolean(selected) || liveZoom
  const overview = overviewZoom && !selected
  const inputPorts = canvasInputPortsOf(node.type)
  const outputPorts = canvasOutputPortsOf(node.type)
  const accent = node.accent && node.accent !== 'neutral' ? node.accent : null
  const tone = canvasToneOfNode(node)
  const portClassName = cn(
    '!h-2 !w-2 !min-h-0 !min-w-0 !rounded-full !border !border-line-container-strong !bg-card motion-safe:transition-transform hover:!scale-125 hover:!border-line-focus',
    overview && '!pointer-events-none !opacity-0',
  )

  return (
    <>
      {!node.locked && (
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
          handleClassName="!h-1.5 !w-1.5 !rounded-full !border !border-line-focus !bg-card"
        />
      )}
      {inputPorts.map((port, index) => (
        <Handle
          key={port.id}
          id={port.id}
          type="target"
          position={Position.Left}
          style={{ top: handleTop(index, inputPorts.length) }}
          aria-label={t('portInput', { label: port.label, type: port.dataType })}
          className={portClassName}
        />
      ))}
      <div
        data-testid={`canvas-node-${node.id}`}
        data-node-type={node.type}
        data-locked={node.locked ? 'true' : 'false'}
        data-accent={node.accent ?? 'neutral'}
        data-tone={tone}
        data-ai-active={aiActive ? 'true' : 'false'}
        data-canvas-overview={overview ? 'true' : 'false'}
        style={{ borderRadius: 'var(--canvas-node-radius, var(--radius-lg))' }}
        className={cn(
          'group relative flex h-full w-full flex-col rounded-lg border border-line-container bg-card text-foreground motion-safe:transition-[border-color,box-shadow] motion-safe:duration-150',
          selected
            ? 'border-line-focus shadow-elevation-sm ring-1 ring-line-focus/40'
            : aiActive
              ? 'border-line-selected shadow-elevation-sm ring-1 ring-line-selected/40'
              : !overview && 'hover:border-line-container-strong',
        )}
      >
        <div
          className={cn('flex min-h-0 flex-1 flex-col overflow-hidden')}
          style={{ borderRadius: 'var(--canvas-node-radius, var(--radius-lg))' }}
        >
          {overview ? (
            aiPanelTab ? (
              <div className="h-full w-full overflow-hidden bg-card">
                <CanvasAiPanelPreview tab={aiPanelTab} framed={false} />
              </div>
            ) : (
              <div className="flex h-full w-full flex-col gap-2 overflow-hidden bg-card p-3">
                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-muted-soft text-muted-foreground/70"
                  >
                    <CanvasNodeTypeIcon type={node.type} className="h-3.5 w-3.5 shrink-0" />
                  </span>
                  <span className="h-1.5 w-14 rounded-xs bg-muted-foreground/25" />
                </div>
                <div className="flex min-h-0 flex-1 flex-col justify-center gap-2">
                  <span className="h-1.5 w-full rounded-xs bg-muted-foreground/20" />
                  <span className="h-1.5 w-4/5 rounded-xs bg-muted-foreground/15" />
                  <span className="h-1.5 w-3/5 rounded-xs bg-muted-foreground/15" />
                </div>
              </div>
            )
          ) : (
            <>
              <div className="canvas-node-drag-handle flex h-9 shrink-0 cursor-grab items-center gap-1.5 border-b border-line-divider bg-card px-2.5 transition-colors group-hover:bg-muted-soft/40 active:cursor-grabbing">
                <span
                  className={cn(
                    'inline-flex h-5 w-5 shrink-0 items-center justify-center',
                    isAiPanel ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  <CanvasNodeTypeIcon type={node.type} className="h-3.5 w-3.5 shrink-0" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-size-body-sm font-medium leading-tight text-foreground">
                    {node.title}
                  </div>
                  {!isAiPanel && liveZoom && (
                    <div className="mt-0.5 truncate text-size-badge leading-tight text-muted-foreground/95">
                      {spec.group}
                    </div>
                  )}
                </div>
                {accent && (
                  <Tooltip content={t('accentLabel', { color: accent })}>
                    <span
                      className={cn('h-1.5 w-1.5 shrink-0 rounded-full', ACCENT_DOT_CLASS[accent])}
                    />
                  </Tooltip>
                )}
                {node.locked && (
                  <Tooltip content={t('nodeLocked')}>
                    <span
                      aria-label={t('nodeLocked')}
                      className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center text-muted-foreground"
                    >
                      <Lock className="h-3 w-3" />
                    </span>
                  </Tooltip>
                )}
                {aiActive && (
                  <span
                    data-testid="canvas-node-ai-badge"
                    data-ai-badge={aiBadgeText}
                    aria-label={aiBadgeAria}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-muted px-1 py-0.5 text-size-badge font-medium text-foreground"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'h-1 w-1 shrink-0 rounded-full bg-foreground',
                        aiBadgeBusy && 'motion-safe:animate-pulse',
                      )}
                    />
                    {aiBadgeText}
                  </span>
                )}
                <GripVertical
                  aria-hidden="true"
                  className="h-3 w-3 shrink-0 text-muted-foreground/60 opacity-0 transition-opacity group-hover:opacity-100"
                />
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">
                {isAiPanel ? (
                  <CanvasAiPanelNodeBody node={node} live={live} detail={detailZoom} />
                ) : isSurface ? (
                  <CanvasSurfaceNodeBody node={node} live={live} />
                ) : isAction ? (
                  <CanvasActionNodeBody node={node} live={live} />
                ) : isFile ? (
                  <CanvasFileNodeBody node={node} />
                ) : isMedia ? (
                  <CanvasMediaNodeBody node={node} />
                ) : (
                  <CanvasWorkNodeBody node={node} live={live} />
                )}
              </div>
            </>
          )}
        </div>
      </div>
      {outputPorts.map((port, index) => (
        <Handle
          key={port.id}
          id={port.id}
          type="source"
          position={Position.Right}
          style={{ top: handleTop(index, outputPorts.length) }}
          aria-label={t('portOutput', { label: port.label, type: port.dataType })}
          className={portClassName}
        />
      ))}
    </>
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
