// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button } from '@ihui/ui-react'
import { ExternalLink } from '@/components/icons/lucide-safe'
import { getCanvasNodeSpec, type CanvasNode } from '@ihui/shared/canvas'

/** 可安全内嵌的站内路径:只接受以单个 / 开头的相对路径 */
function embeddablePathOf(raw: string): string | null {
  const path = raw.trim()
  if (!path.startsWith('/') || path.startsWith('//')) return null
  return path
}

/**
 * 功能界面节点正文(surface:screen):
 * 缩小/未选中时显示功能卡片摘要,选中或放大后用同源 iframe 在画布里直接打开对应界面。
 */
export function CanvasSurfaceNodeBody({ node, live = true }: { node: CanvasNode; live?: boolean }) {
  const spec = getCanvasNodeSpec(node.type)
  const route = String(node.data.route ?? '').trim()
  const path = embeddablePathOf(String(node.data.path ?? ''))
  const label = String(node.data.label ?? '').trim() || node.title || spec.label
  const params = String(node.data.params ?? '').trim()

  if (!live || !path) {
    return (
      <div
        data-testid={`canvas-surface-node-${node.id}`}
        className="flex h-full flex-col gap-1.5 p-3"
      >
        <span className="w-fit rounded-xs bg-muted px-1.5 py-0.5 text-size-badge font-medium text-muted-foreground">
          功能界面
        </span>
        <span className="truncate text-label font-medium text-foreground">{label}</span>
        <span className="line-clamp-3 text-size-caption leading-relaxed text-muted-foreground">
          {route ? `功能路由:${route}` : '在节点数据里填写功能路由或 Web 页面路径'}
        </span>
        {params && (
          <span className="line-clamp-2 text-size-caption text-muted-foreground">{params}</span>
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
        <Button
          asChild
          variant="icon-muted"
          size="icon-3xs"
          aria-label={`新窗口打开${label}`}
          className="nodrag nopan [&_svg]:size-3"
        >
          <a href={path} target="_blank" rel="noreferrer">
            <ExternalLink className="h-3 w-3" />
          </a>
        </Button>
      </div>
      <iframe
        data-testid={`canvas-surface-iframe-${node.id}`}
        title={label}
        src={path}
        loading="lazy"
        className="min-h-0 w-full flex-1 border-0"
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
