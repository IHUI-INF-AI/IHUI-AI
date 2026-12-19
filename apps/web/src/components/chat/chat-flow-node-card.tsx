// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Button } from '@ihui/ui-react'
import type { InlineDiffInfo } from '@/components/ai/types'
import { MarkdownStream } from '@/components/ai/markdown-stream'
import { cn } from '@/lib/utils'
import { toolStatusLabel, KIND_LABEL } from './chat-flow-canvas-model'
import type { FlowNode } from './chat-flow-canvas-model'

export interface FlowNodeCardProps {
  node: FlowNode
  copied: boolean
  highlighted?: boolean
  onCopy: (node: FlowNode) => void
  onQuote?: (text: string) => void
  onApplyDiff?: (messageId: string, toolCallId: string, diffInfo: InlineDiffInfo) => Promise<void>
  onRejectDiff?: (messageId: string, toolCallId: string) => void
}

export const FlowNodeCard = React.memo(function FlowNodeCard({
  node,
  copied,
  highlighted = false,
  onCopy,
  onQuote,
  onApplyDiff,
  onRejectDiff,
}: FlowNodeCardProps) {
  const tc = node.toolCall
  const diffInfo = tc?.diffInfo
  const applyStatus = tc?.applyStatus ?? diffInfo?.applyStatus ?? 'pending'
  const isStreamingNode = Boolean(node.streaming)

  return (
    <article
      data-flow-node={node.id}
      data-flow-node-kind={node.kind}
      data-flow-highlighted={highlighted ? '1' : undefined}
      className={cn(
        'relative mx-auto w-[92%] animate-in cursor-auto rounded-xl border border-line-container px-4 py-3 text-foreground shadow-elevation-sm transition-colors fade-in-0 slide-in-from-bottom-1 duration-200',
        node.kind === 'user' && 'border-line-container-strong bg-muted',
        node.kind === 'reasoning' && 'border-line-container bg-muted',
        node.kind === 'tool' && 'border-line-container bg-card',
        node.kind === 'output' && 'border-line-container bg-card',
        node.kind === 'error' && 'border-line-danger bg-card',
        node.kind === 'pending' && 'border-dashed border-line-container-strong bg-card',
        isStreamingNode && node.kind === 'output' && 'border-line-selected',
        highlighted && 'border-line-selected shadow-elevation-md',
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -top-[5px] left-1/2 h-2 w-2 -translate-x-1/2 rounded-full border border-line-container-strong bg-background"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-[5px] left-1/2 h-2 w-2 -translate-x-1/2 rounded-full border border-line-container-strong bg-background"
      />

      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          <span
            className={cn(
              'shrink-0 rounded-xs px-1.5 py-0.5 text-size-badge font-medium',
              node.kind === 'user' && 'bg-foreground text-background',
              node.kind === 'reasoning' && 'bg-background text-muted-foreground',
              node.kind === 'tool' && 'bg-accent text-accent-foreground',
              node.kind === 'output' && 'bg-muted text-foreground',
              node.kind === 'error' && 'bg-danger text-danger-foreground',
              node.kind === 'pending' && 'bg-muted text-muted-foreground',
            )}
          >
            {KIND_LABEL[node.kind]}
          </span>
          <span className="min-w-0 truncate text-label font-medium">{node.title}</span>
          {isStreamingNode && (
            <span className="inline-flex shrink-0 items-center gap-1 text-size-caption text-primary">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
              {node.kind === 'tool' ? '执行中' : '流式输出中'}
            </span>
          )}
          {node.time && (
            <span className="shrink-0 text-size-badge tabular-nums text-muted-foreground">
              {node.time}
            </span>
          )}
        </div>
        {node.text && (
          <div className="flex shrink-0 items-center gap-0.5">
            {onQuote &&
              (node.kind === 'user' || node.kind === 'output' || node.kind === 'reasoning') && (
                <Button
                  type="button"
                  size="2xs"
                  variant="ghost"
                  aria-label="引用到输入框"
                  onClick={() => onQuote(node.text)}
                >
                  引用
                </Button>
              )}
            <Button
              type="button"
              size="2xs"
              variant="ghost"
              className="shrink-0"
              onClick={() => onCopy(node)}
            >
              {copied ? '已复制' : '复制'}
            </Button>
          </div>
        )}
      </div>

      {node.kind === 'pending' && (
        <div className="mt-2 flex items-center gap-2 text-size-caption text-muted-foreground">
          <span className="inline-flex gap-1">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted-foreground" />
            <span
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted-foreground"
              style={{ animationDelay: '150ms' }}
            />
            <span
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted-foreground"
              style={{ animationDelay: '300ms' }}
            />
          </span>
          等待模型输出，下一段内容会自动落成新的框…
        </div>
      )}

      {node.kind === 'reasoning' && node.text && (
        <div
          data-flow-selectable="true"
          data-flow-scroll="true"
          className="mt-2 max-h-36 cursor-text select-text overflow-y-auto whitespace-pre-wrap break-words text-size-caption leading-relaxed text-muted-foreground"
        >
          {node.text}
        </div>
      )}

      {node.kind === 'user' && (
        <div
          data-flow-selectable="true"
          className="mt-2 cursor-text select-text whitespace-pre-wrap break-words text-body leading-relaxed"
        >
          {node.text || '（空输入）'}
        </div>
      )}

      {node.kind === 'tool' && tc && (
        <div className="mt-2 space-y-1.5" data-flow-selectable="true">
          <div className="flex flex-wrap items-center gap-1.5 text-size-caption text-muted-foreground">
            <span
              className={cn(
                'rounded-xs px-1.5 py-0.5 text-size-badge',
                tc.status === 'running' && 'bg-muted text-muted-foreground',
                tc.status === 'success' && !tc.isError && 'bg-accent text-accent-foreground',
                (tc.status === 'error' || tc.isError) && 'bg-danger text-danger-foreground',
                tc.status === 'cancelled' && 'bg-muted text-muted-foreground',
              )}
            >
              {toolStatusLabel(tc)}
            </span>
            {typeof tc.durationMs === 'number' && tc.durationMs >= 0 && (
              <span className="tabular-nums">{Math.round(tc.durationMs)} ms</span>
            )}
          </div>
          {node.text && (
            <pre
              data-flow-scroll="true"
              className="max-h-36 cursor-text select-text overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-line-divider bg-background p-2 font-mono text-size-caption text-muted-foreground"
            >
              {node.text}
            </pre>
          )}
          {diffInfo && node.messageId && (
            <div className="flex flex-wrap items-center gap-1.5" data-flow-no-pan>
              <span className="min-w-0 truncate text-size-caption text-muted-foreground">
                修改文件：{diffInfo.file_path || '代码文件'}
              </span>
              {applyStatus === 'applied' ? (
                <span className="text-size-caption text-primary">已应用</span>
              ) : applyStatus === 'rejected' ? (
                <span className="text-size-caption text-muted-foreground">已拒绝</span>
              ) : (
                <>
                  <Button
                    type="button"
                    size="2xs"
                    variant="outline"
                    onClick={() => void onApplyDiff?.(node.messageId ?? '', tc.id, diffInfo)}
                  >
                    应用改动
                  </Button>
                  <Button
                    type="button"
                    size="2xs"
                    variant="ghost"
                    onClick={() => onRejectDiff?.(node.messageId ?? '', tc.id)}
                  >
                    拒绝
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {node.kind === 'output' && (
        <div
          data-flow-selectable="true"
          className="mt-2 cursor-text select-text text-body leading-relaxed"
        >
          <MarkdownStream content={node.text} isStreaming={isStreamingNode} />
        </div>
      )}

      {node.kind === 'error' && (
        <div
          data-flow-selectable="true"
          className="mt-2 cursor-text select-text whitespace-pre-wrap break-words text-size-caption text-danger"
        >
          {node.text}
        </div>
      )}
    </article>
  )
})
