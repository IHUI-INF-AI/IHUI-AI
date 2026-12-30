// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Play, SlidersHorizontal } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { ExternalLink } from '@/components/icons/lucide-safe'
import { canvasSurfaceUrlOf, getCanvasNodeSpec, type CanvasNode } from '@ihui/shared/canvas'
import { cn } from '@/lib/utils'
import { CanvasWorkbenchContext } from './canvas-context'
import { CanvasWorkNodeBody } from './canvas-work-node-body'

/**
 * 功能界面节点正文(surface:screen):
 * 缩小/未选中时显示功能卡片摘要,选中或放大后用同源 iframe 在画布里直接打开对应界面。
 * 打开地址统一走共享 canvasSurfaceUrlOf:页面路径 + 界面参数(params,支持上游模板)。
 * 顶栏「界面配置」按钮复用通用配置字段编辑(功能路由/页面路径/界面参数 + 上游输入卡片);
 * 顶栏「输出界面上下文」按钮复用共享 CanvasStore.runSurfaceNode,把界面上下文推给下游节点。
 */
export function CanvasSurfaceNodeBody({ node, live = true }: { node: CanvasNode; live?: boolean }) {
  const workbench = React.useContext(CanvasWorkbenchContext)
  const [configOpen, setConfigOpen] = React.useState(false)
  const spec = getCanvasNodeSpec(node.type)
  const route = String(node.data.route ?? '').trim()
  const path = canvasSurfaceUrlOf(node)
  const label = String(node.data.label ?? '').trim() || node.title || spec.label
  const params = String(node.data.params ?? '').trim()
  const runStatus = String(node.data.runStatus ?? '')
  const runSummary = typeof node.data.runSummary === 'string' ? node.data.runSummary : ''

  const run = () => {
    const store = workbench?.store
    if (!store) return
    try {
      store.runSurfaceNode(node.id)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      store.setNodeData(
        node.id,
        {
          runStatus: 'error',
          runSummary: `输出失败：${message}`,
          runOutput: null,
          runError: message,
          lastRunAt: new Date().toISOString(),
        },
        { history: true },
      )
    }
  }

  if (!live || !path) {
    return (
      <div
        data-testid={`canvas-surface-node-${node.id}`}
        className="flex h-full flex-col gap-1.5 p-3"
      >
        <span className="w-fit rounded-md bg-muted px-1.5 py-0.5 text-size-badge font-medium text-muted-foreground">
          功能界面
        </span>
        <span className="truncate text-label font-medium text-foreground">{label}</span>
        <span className="line-clamp-3 text-size-caption leading-relaxed text-muted-foreground">
          {route ? `功能路由:${route}` : '在节点数据里填写功能路由或 Web 页面路径'}
        </span>
        {params && (
          <span className="line-clamp-2 text-size-caption text-muted-foreground">{params}</span>
        )}
        {runSummary && (
          <span
            data-testid={`canvas-surface-run-summary-${node.id}`}
            data-run-status={runStatus || 'idle'}
            className={cn(
              'line-clamp-2 text-size-caption',
              runStatus === 'error' ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {runSummary}
          </span>
        )}
        {path ? (
          <a
            href={path}
            target="_blank"
            rel="noreferrer"
            className="nodrag nopan mt-auto inline-flex w-fit items-center gap-1 text-size-caption text-primary hover:underline"
          >
            <span>新窗口打开</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <span className="mt-auto text-size-caption text-muted-foreground">
            填写页面路径(例如 /chat)后,选中或放大即可在画布里直接打开该界面
          </span>
        )}
      </div>
    )
  }

  return (
    <div
      data-testid={`canvas-surface-node-${node.id}`}
      className="nodrag nopan nowheel flex h-full min-h-0 flex-col"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line-container px-2 py-1">
        <span className="min-w-0 flex-1 truncate text-size-caption text-muted-foreground">
          {route || label}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {workbench ? (
            <Button
              type="button"
              size="icon-xs"
              variant="icon-muted"
              data-testid={`canvas-surface-run-${node.id}`}
              data-run-status={runStatus || 'idle'}
              aria-label="输出界面上下文"
              onClick={run}
              className="nodrag nopan"
            >
              <Play className="h-3 w-3" />
            </Button>
          ) : null}
          <Button
            type="button"
            size="icon-xs"
            variant="icon-muted"
            data-testid={`canvas-surface-config-toggle-${node.id}`}
            aria-label={configOpen ? '收起界面配置' : '配置界面参数'}
            aria-expanded={configOpen}
            onClick={() => setConfigOpen((open) => !open)}
            className="nodrag nopan"
          >
            <SlidersHorizontal className="h-3 w-3" />
          </Button>
          <a
            href={path}
            target="_blank"
            rel="noreferrer"
            aria-label={`新窗口打开${label}`}
            className="nodrag nopan inline-flex shrink-0 items-center text-muted-foreground hover:text-foreground"
          >
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
      {runSummary ? (
        <div
          data-testid={`canvas-surface-run-summary-${node.id}`}
          data-run-status={runStatus || 'idle'}
          className={cn(
            'shrink-0 truncate border-b border-line-container px-2 py-0.5 text-size-caption',
            runStatus === 'error' ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {runSummary}
        </div>
      ) : null}
      {configOpen && (
        <div
          data-testid={`canvas-surface-config-${node.id}`}
          className="h-[55%] max-h-[320px] min-h-0 shrink-0 overflow-y-auto border-b border-line-container bg-card"
        >
          <CanvasWorkNodeBody node={node} live />
        </div>
      )}
      <iframe
        data-testid={`canvas-surface-iframe-${node.id}`}
        title={label}
        src={path}
        className="min-h-0 w-full flex-1 border-0"
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
