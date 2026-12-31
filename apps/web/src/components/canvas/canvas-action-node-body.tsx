// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button } from '@ihui/ui-react'
import { CANVAS_FUNCTION_ACTIONS, type CanvasNode } from '@ihui/shared/canvas'
import { useCanvasWorkbench } from './canvas-context'
import { CanvasWorkNodeBody } from './canvas-work-node-body'

function errorTextOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function formatRunTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date)
}

/**
 * 「功能调用」节点正文(Web):复用通用配置字段,并补齐运行按钮与结果回显。
 * 点击运行直接调用共享 CanvasStore.runActionNode,与 RN、AI 的 run_node 共用同一执行引擎。
 */
export function CanvasActionNodeBody({
  node,
  live = true,
}: {
  node: CanvasNode
  live?: boolean
}) {
  const { store } = useCanvasWorkbench()
  const actionId = String(node.data.action ?? '')
  const actionMeta = CANVAS_FUNCTION_ACTIONS.find((item) => item.id === actionId)
  const runStatus = String(node.data.runStatus ?? '')
  const runSummary = typeof node.data.runSummary === 'string' ? node.data.runSummary : ''
  const runError = typeof node.data.runError === 'string' ? node.data.runError : ''
  const lastRunAt = typeof node.data.lastRunAt === 'string' ? node.data.lastRunAt : ''

  const run = () => {
    try {
      store.runActionNode(node.id)
    } catch (error) {
      const message = errorTextOf(error)
      store.setNodeData(
        node.id,
        {
          runStatus: 'error',
          runSummary: `运行失败：${message}`,
          runOutput: null,
          runError: message,
          lastRunAt: new Date().toISOString(),
        },
        { history: true },
      )
    }
  }

  const footer = (
    <div
      data-testid={`canvas-action-node-result-${node.id}`}
      data-run-status={runStatus || 'idle'}
      className="flex shrink-0 flex-col gap-2 rounded-md border border-line-container bg-muted-soft p-2"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-size-caption text-muted-foreground">
          {actionMeta ? `执行：${actionMeta.label}` : '未选择功能动作'}
        </span>
        <Button
          type="button"
          size="sm"
          data-testid={`canvas-action-node-run-${node.id}`}
          onClick={run}
        >
          运行
        </Button>
      </div>
      {runSummary ? (
        <p
          className={
            runStatus === 'error'
              ? 'text-size-caption leading-relaxed text-destructive'
              : 'text-size-caption leading-relaxed text-foreground'
          }
        >
          {runSummary}
        </p>
      ) : (
        <p className="text-size-caption leading-relaxed text-muted-foreground">
          配置动作与参数后点击运行,结果会写回节点并同步给下游连线节点
        </p>
      )}
      {runStatus === 'error' && runError && !runSummary.includes(runError) ? (
        <p className="text-size-caption leading-relaxed text-destructive">{runError}</p>
      ) : null}
      {lastRunAt ? (
        <span className="text-size-caption text-muted-foreground">最近运行：{formatRunTime(lastRunAt)}</span>
      ) : null}
    </div>
  )

  return <CanvasWorkNodeBody node={node} live={live} footer={footer} />
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
