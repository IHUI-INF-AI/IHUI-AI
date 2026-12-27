// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { Button } from '@ihui/ui-react'
import {
  canvasUpstreamOutputLine,
  canvasUpstreamOutputOf,
  canvasUpstreamOutputPreview,
  canvasUpstreamOutputText,
  type CanvasNode,
} from '@ihui/shared/canvas'
import { cn } from '@/lib/utils'

/**
 * 画布「上游输入」卡片(Web):节点收到上游连线推送的 upstreamOutput 时展示来源与结果摘要。
 * 文本节点额外给「填入文本」按钮,把上游输出整段写进文本,让节点之间真正互通。
 */
export function CanvasUpstreamCard({
  node,
  onFillText,
}: {
  node: CanvasNode
  /** 传入即显示「填入文本」按钮(文本/脚本节点用) */
  onFillText?: (text: string) => void
}) {
  const upstream = canvasUpstreamOutputOf(node)
  if (!upstream) return null
  const line = canvasUpstreamOutputLine(upstream)
  const preview = canvasUpstreamOutputPreview(upstream)
  return (
    <div
      data-testid={`canvas-upstream-card-${node.id}`}
      data-upstream-ok={upstream.ok ? 'true' : 'false'}
      className={cn(
        'shrink-0 rounded-lg border p-2 text-size-caption',
        upstream.ok
          ? 'border-line-container bg-muted/40'
          : 'border-destructive/40 bg-destructive/5',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate font-medium text-muted-foreground">
          {`↑ 上游输入 · ${upstream.fromTitle || '上游节点'}${upstream.ok ? '' : ' · 失败'}`}
        </span>
        {onFillText ? (
          <Button
            type="button"
            size="2xs"
            variant="outline"
            data-testid={`canvas-upstream-fill-${node.id}`}
            onClick={() => onFillText(canvasUpstreamOutputText(upstream))}
          >
            填入文本
          </Button>
        ) : null}
      </div>
      <p className="mt-1 line-clamp-2 leading-relaxed text-foreground">{line}</p>
      {preview && preview !== line ? (
        <p className="mt-1 line-clamp-3 break-all font-mono text-size-badge text-muted-foreground">
          {preview}
        </p>
      ) : null}
    </div>
  )
}
