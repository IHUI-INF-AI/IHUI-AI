'use client'

import { Play } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { canvasContentKindLabelOf, type CanvasNode } from '@ihui/shared/canvas'
import { useCanvasWorkbench } from './canvas-context'

/**
 * 内容节点(文本/脚本/图片/视频/音频/文件)的「输出上下文」按钮与运行摘要行(Web 单一入口)。
 * 点击走共享层 store.runContentNode:把节点内容写成上下文并推给下游,供 {{upstream.output.xxx}} 引用。
 */
export function CanvasContentRunRow({ node }: { node: CanvasNode }) {
  const { store } = useCanvasWorkbench()
  const label = `输出${canvasContentKindLabelOf(node.type)}上下文`
  const status = typeof node.data.runStatus === 'string' ? node.data.runStatus : ''
  const summary = typeof node.data.runSummary === 'string' ? node.data.runSummary.trim() : ''
  return (
    <div className="nodrag nopan flex shrink-0 items-center gap-1.5">
      <Button
        type="button"
        size="2xs"
        variant="outline"
        data-testid={`canvas-content-run-${node.id}`}
        data-run-status={status || 'idle'}
        aria-label={label}
        onClick={() => store.runContentNode(node.id)}
        className="shrink-0"
      >
        <Play className="h-3 w-3" />
        <span>{label}</span>
      </Button>
      {summary ? (
        <Tooltip content={summary}>
          <span
            data-testid={`canvas-content-run-summary-${node.id}`}
            data-run-status={status || 'idle'}
            className={`min-w-0 flex-1 truncate text-size-badge ${
              status === 'error' ? 'text-destructive' : 'text-muted-foreground'
            }`}
          >
            {summary}
          </span>
        </Tooltip>
      ) : null}
    </div>
  )
}
