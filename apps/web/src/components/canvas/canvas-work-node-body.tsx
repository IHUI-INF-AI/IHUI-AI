// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { ReactNode } from 'react'
import { Input, NativeSelect, Textarea } from '@ihui/ui-react'
import {
  canvasConfigFieldsOf,
  canvasNodeSummaryOf,
  getCanvasNodeSpec,
  type CanvasConfigFieldSpec,
  type CanvasNode,
} from '@ihui/shared/canvas'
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

  if (!live) {
    return (
      <div className="flex h-full flex-col justify-center gap-1.5 p-3">
        <span className="w-fit rounded-xs bg-muted px-1.5 py-0.5 text-size-badge font-medium text-muted-foreground">
          {spec.group}
        </span>
        <span className="text-label font-medium text-foreground">{spec.label}</span>
        <span className="line-clamp-3 text-size-caption leading-relaxed text-muted-foreground">
          {canvasNodeSummaryOf(node)}
        </span>
      </div>
    )
  }

  if (fields.length === 0) {
    return (
      <div className="flex h-full flex-col justify-center gap-1 p-3 text-size-caption text-muted-foreground">
        <span>{spec.description}</span>
        <CanvasUpstreamCard node={node} />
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
      {footer}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
