// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { ReactNode } from 'react'
import { Play } from 'lucide-react'
import { ExternalLink } from '@/components/icons/lucide-safe'
import { Button, Input, NativeSelect, Textarea } from '@ihui/ui-react'
import { callCanvasSiteCapabilityTool } from '@ihui/api-client'
import {
  CANVAS_SITE_CAPABILITY_NODE_TYPE,
  CANVAS_STYLE_NODE_TYPE,
  canvasConfigFieldsOf,
  canvasNodeRunLabelOf,
  canvasNodeSummaryOf,
  canvasSiteCapabilityInvocationLabelOf,
  canvasSiteCapabilityInvocationOf,
  canvasSiteCapabilityOpenTargetOf,
  getCanvasNodeSpec,
  isCanvasRunnableNode,
  type CanvasConfigFieldSpec,
  type CanvasNode,
} from '@ihui/shared/canvas'
import { cn } from '@/lib/utils'
import { useCanvasWorkbench } from './canvas-context'
import { CanvasUpstreamCard } from './canvas-upstream-card'

function fieldValue(field: CanvasConfigFieldSpec, node: CanvasNode): string {
  const raw = node.data[field.key]
  if (raw === undefined || raw === null) return ''
  return String(raw)
}

/** 通用工作节点正文:按共享 configFields 渲染可编辑配置,Web 与 RN 共用同一份字段定义 */
export function CanvasWorkNodeBody({
  node,
  live = true,
  footer,
}: {
  node: CanvasNode
  live?: boolean
  /** 节点专属的底部操作区(例如功能调用节点的运行按钮与结果),复用同一套字段渲染 */
  footer?: ReactNode
}) {
  const { store, beginEdit, endEdit } = useCanvasWorkbench()
  const spec = getCanvasNodeSpec(node.type)
  const fields = canvasConfigFieldsOf(node.type)
  const isStyleNode = node.type === CANVAS_STYLE_NODE_TYPE
  const isSiteCapabilityNode = node.type === CANVAS_SITE_CAPABILITY_NODE_TYPE
  const siteInvocation = isSiteCapabilityNode
    ? canvasSiteCapabilityInvocationOf(node.data.capability, node.data.args)
    : null
  const siteOpenTarget = isSiteCapabilityNode ? canvasSiteCapabilityOpenTargetOf(node) : null
  const runnable = isCanvasRunnableNode(node)
  const runStatus = String(node.data.runStatus ?? '')
  const runSummary = typeof node.data.runSummary === 'string' ? node.data.runSummary.trim() : ''
  const runLabel = isStyleNode ? '输出样式上下文' : canvasNodeRunLabelOf(node)
  const runTestId = isStyleNode
    ? `canvas-style-run-${node.id}`
    : `canvas-node-context-run-${node.id}`
  const runSummaryTestId = isStyleNode
    ? `canvas-style-run-summary-${node.id}`
    : `canvas-node-context-run-summary-${node.id}`
  // 全站能力节点只在参数就绪(可调用)时给“调用能力”按钮;仅界面可用/规划中/缺参数
  // 不制造注定失败的工具调用,而是显示就绪标签,并在有真实功能页面时给直达入口。
  const canInvokeSiteCapability = !isSiteCapabilityNode || Boolean(siteInvocation?.callable)
  const siteReadiness = siteInvocation ? (
    <span
      data-testid={`canvas-site-readiness-${node.id}`}
      data-state={siteInvocation.state}
      title={siteInvocation.reason}
      className={cn(
        'w-fit rounded-xs bg-muted px-1.5 py-0.5 text-size-badge',
        siteInvocation.callable ? 'text-foreground' : 'text-muted-foreground',
      )}
    >
      {canvasSiteCapabilityInvocationLabelOf(siteInvocation.state)}
    </span>
  ) : null
  const siteOpenLink = siteOpenTarget ? (
    <a
      href={siteOpenTarget.path}
      target="_blank"
      rel="noreferrer"
      data-testid={`canvas-site-open-${node.id}`}
      aria-label={`打开功能页面：${siteOpenTarget.label || node.title}`}
      className="nodrag nopan inline-flex w-fit items-center gap-1 text-size-caption text-primary hover:underline"
    >
      <ExternalLink className="h-3 w-3" />
      <span>打开功能页面</span>
    </a>
  ) : null

  const runNode = async () => {
    if (isSiteCapabilityNode && (runStatus === 'running' || !siteInvocation?.callable)) return
    try {
      if (isStyleNode) store.runStyleNode(node.id)
      else if (isSiteCapabilityNode) {
        await store.invokeSiteCapabilityNode(node.id, callCanvasSiteCapabilityTool)
      } else store.runNodeContext(node.id)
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

  const nodeRunSummary =
    runnable && runSummary ? (
      <span
        data-testid={runSummaryTestId}
        data-run-status={runStatus || 'idle'}
        className={cn(
          'line-clamp-2 text-size-caption',
          runStatus === 'error' ? 'text-destructive' : 'text-muted-foreground',
        )}
      >
        {runSummary}
      </span>
    ) : null

  const runAction = runnable ? (
    <div className="mt-auto flex shrink-0 flex-col gap-1.5">
      {siteReadiness}
      <div className="flex flex-wrap items-center gap-2">
        {canInvokeSiteCapability ? (
          <Button
            type="button"
            size="2xs"
            variant="outline"
            data-testid={runTestId}
            data-run-status={runStatus || 'idle'}
            aria-label={runLabel}
            disabled={isSiteCapabilityNode && runStatus === 'running'}
            onClick={() => void runNode()}
            className="nodrag nopan w-fit"
          >
            <Play className="h-3 w-3" />
            <span>{runLabel}</span>
          </Button>
        ) : null}
        {siteOpenLink}
      </div>
      {nodeRunSummary}
    </div>
  ) : null

  if (!live) {
    return (
      <div className="flex h-full flex-col justify-center gap-1.5 p-3">
        <span className="w-fit rounded-md bg-muted px-1.5 py-0.5 text-size-badge font-medium text-muted-foreground">
          {spec.group}
        </span>
        <span className="text-label font-medium text-foreground">{spec.label}</span>
        <span className="line-clamp-3 text-size-caption leading-relaxed text-muted-foreground">
          {canvasNodeSummaryOf(node)}
        </span>
        {nodeRunSummary}
      </div>
    )
  }

  if (fields.length === 0) {
    return (
      <div className="flex h-full flex-col justify-center gap-1 p-3 text-size-caption text-muted-foreground">
        <span>{spec.description}</span>
        <CanvasUpstreamCard node={node} />
        {runAction}
      </div>
    )
  }

  return (
    <div
      data-testid={`canvas-work-node-fields-${node.id}`}
      className="nodrag nopan nowheel flex h-full min-h-0 flex-col gap-2 overflow-y-auto p-2"
    >
      <p className="shrink-0 text-size-caption text-muted-foreground">{spec.description}</p>
      <CanvasUpstreamCard node={node} />
      {fields.map((field) => {
        const value = fieldValue(field, node)
        const commonLabelClass = 'block text-size-caption text-muted-foreground'
        if (field.kind === 'textarea') {
          return (
            <label key={field.key} className={commonLabelClass}>
              <span>{field.label}</span>
              <Textarea
                value={value}
                placeholder={field.placeholder}
                onFocus={beginEdit}
                onBlur={endEdit}
                onChange={(e) =>
                  store.setNodeData(node.id, { [field.key]: e.target.value }, { history: false })
                }
                className="mt-1 min-h-16 resize-y text-label"
              />
            </label>
          )
        }
        if (field.kind === 'select') {
          return (
            <label key={field.key} className={commonLabelClass}>
              <span>{field.label}</span>
              <NativeSelect
                value={value}
                aria-label={field.label}
                onFocus={beginEdit}
                onBlur={endEdit}
                onChange={(e) =>
                  store.setNodeData(node.id, { [field.key]: e.target.value }, { history: false })
                }
                className="mt-1 h-8 bg-card text-label"
              >
                {(field.options ?? []).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </NativeSelect>
            </label>
          )
        }
        return (
          <label key={field.key} className={commonLabelClass}>
            <span>{field.label}</span>
            <Input
              type={field.kind === 'number' ? 'number' : 'text'}
              value={value}
              placeholder={field.placeholder}
              onFocus={beginEdit}
              onBlur={endEdit}
              onChange={(e) => {
                const next =
                  field.kind === 'number'
                    ? e.target.value === ''
                      ? 0
                      : Number(e.target.value)
                    : e.target.value
                store.setNodeData(
                  node.id,
                  { [field.key]: field.kind === 'number' && !Number.isFinite(next) ? 0 : next },
                  { history: false },
                )
              }}
              className="mt-1 h-8 text-label"
            />
          </label>
        )
      })}
      {runAction}
      {footer}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
