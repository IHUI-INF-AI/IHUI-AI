// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { Button } from '@ihui/ui-react'
import {
  canvasInputPortsOf,
  canvasUpstreamInputsOf,
  canvasUpstreamOutputLine,
  canvasUpstreamOutputOf,
  canvasUpstreamOutputPreview,
  canvasUpstreamOutputText,
  type CanvasNode,
} from '@ihui/shared/canvas'
import { cn } from '@/lib/utils'

/**
 * 画布「上游输入」卡片(Web):节点收到上游连线推送的上游记录时展示来源与结果摘要。
 * 多路输入(不同入口端口,如合并汇聚的 a/b)逐路展示,互不覆盖;
 * 传入 onFillText 时每路给「填入文本」按钮,把对应上游输出写进文本节点。
 */
export function CanvasUpstreamCard({
  node,
  onFillText,
}: {
  node: CanvasNode
  /** 传入即显示「填入文本」按钮(文本/脚本节点用) */
  onFillText?: (text: string) => void
}) {
  const inputs = canvasUpstreamInputsOf(node)
  const portEntries = Object.entries(inputs)
  const upstream = canvasUpstreamOutputOf(node) ?? portEntries[0]?.[1] ?? null
  if (!upstream) return null
  const multi = portEntries.length > 1
  const cardOk = multi ? portEntries.every(([, record]) => record.ok) : upstream.ok
  if (multi) {
    const inputPorts = canvasInputPortsOf(node.type)
    return (
      <div
        data-testid={`canvas-upstream-card-${node.id}`}
        data-upstream-ok={cardOk ? 'true' : 'false'}
        data-upstream-count={portEntries.length}
        className={cn(
          'shrink-0 rounded-lg border p-2 text-size-caption',
          cardOk ? 'border-line-container bg-muted-soft' : 'border-destructive/40 bg-destructive-soft',
        )}
      >
        <div className="truncate font-medium text-muted-foreground">
          {`↑ 上游输入 · ${portEntries.length} 路`}
        </div>
        <div className="mt-1 flex flex-col gap-1">
          {portEntries.map(([port, record]) => {
            const portLabel = inputPorts.find((item) => item.id === port)?.label ?? port
            const line = canvasUpstreamOutputLine(record)
            return (
              <div
                key={port}
                data-testid={`canvas-upstream-input-${node.id}-${port}`}
                className="flex min-w-0 items-start justify-between gap-2"
              >
                <span
                  className={cn(
                    'min-w-0 flex-1 truncate',
                    record.ok ? 'text-foreground' : 'text-destructive',
                  )}
                >
                  {`${portLabel}(${port}) · ${record.fromTitle || '上游节点'}${record.ok ? '' : ' · 失败'}：${line}`}
                </span>
                {onFillText ? (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    data-testid={`canvas-upstream-fill-${node.id}-${port}`}
                    onClick={() => onFillText(canvasUpstreamOutputText(record))}
                    className="shrink-0"
                  >
                    填入文本
                  </Button>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    )
  }
  const line = canvasUpstreamOutputLine(upstream)
  const preview = canvasUpstreamOutputPreview(upstream)
  return (
    <div
      data-testid={`canvas-upstream-card-${node.id}`}
      data-upstream-ok={upstream.ok ? 'true' : 'false'}
      className={cn(
        'shrink-0 rounded-lg border p-2 text-size-caption',
        upstream.ok
          ? 'border-line-container bg-muted-soft'
          : 'border-destructive/40 bg-destructive-soft',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate font-medium text-muted-foreground">
          {`↑ 上游输入 · ${upstream.fromTitle || '上游节点'}${upstream.ok ? '' : ' · 失败'}`}
        </span>
        {onFillText ? (
          <Button
            type="button"
            size="xs"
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
