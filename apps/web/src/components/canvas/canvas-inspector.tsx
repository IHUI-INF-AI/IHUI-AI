// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Copy, Layers, Lock, Play, Palette, SlidersHorizontal, Unlock } from 'lucide-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Button, CloseButton, Input } from '@ihui/ui-react'
import { callCanvasSiteCapabilityTool } from '@ihui/api-client'
import {
  canvasInputPortsOf,
  canvasNodeRunLabelOf,
  canvasOutputPortsOf,
  getCanvasNodeSpec,
  isCanvasRunnableNode,
  useCanvasStoreState,
  type CanvasNode,
  type CanvasNodeAccent,
} from '@ihui/shared/canvas'
import { useCanvasWorkbench } from './canvas-context'
import { Tooltip } from '@/components/feedback'
import { CanvasNodeTypeIcon } from './canvas-node-icon'

const ACCENT_OPTIONS: readonly { value: CanvasNodeAccent; labelKey: string; dot: string }[] = [
  { value: 'neutral', labelKey: 'accentNeutral', dot: 'bg-muted-foreground' },
  { value: 'blue', labelKey: 'accentBlue', dot: 'bg-info' },
  { value: 'green', labelKey: 'accentGreen', dot: 'bg-success' },
  { value: 'amber', labelKey: 'accentAmber', dot: 'bg-warning' },
  { value: 'red', labelKey: 'accentRed', dot: 'bg-destructive' },
  { value: 'purple', labelKey: 'accentPurple', dot: 'bg-[var(--chart-5)]' },
]

interface CanvasInspectorProps {
  node: CanvasNode
  onClose: () => void
  onDelete: () => void
  onDuplicate: () => void
  onBringToFront: () => void
  /** 宽屏停靠态:作为画布右侧固定属性栏,不再悬浮遮挡节点 */
  docked?: boolean
}

/** 节点属性面板:基础信息/尺寸位置/样式/端口与快捷动作 */
export function CanvasInspector({
  node,
  onClose,
  onDelete,
  onDuplicate,
  onBringToFront,
  docked = false,
}: CanvasInspectorProps) {
  const t = useTranslations('canvasUi')
  const { store, beginEdit, endEdit } = useCanvasWorkbench()
  const state = useCanvasStoreState(store)
  const spec = getCanvasNodeSpec(node.type)
  const edges = state.doc.edges
  const inCount = edges.filter((edge) => edge.target === node.id).length
  const outCount = edges.filter((edge) => edge.source === node.id).length
  const inputPorts = canvasInputPortsOf(node.type)
  const outputPorts = canvasOutputPortsOf(node.type)
  const locked = Boolean(node.locked)
  const runnable = isCanvasRunnableNode(node)
  const runStatus = String(node.data.runStatus ?? '')
  const runSummary = typeof node.data.runSummary === 'string' ? node.data.runSummary.trim() : ''
  const runLabel = canvasNodeRunLabelOf(node)

  return (
    <aside
      data-testid="canvas-inspector"
      className={`flex flex-col bg-card ${
        docked
          ? 'relative h-full w-[272px] shrink-0 rounded-xl border border-line-container shadow-elevation-sm'
          : 'absolute right-3 top-3 z-30 max-h-[calc(100%-24px)] w-[min(272px,calc(100%-24px))] rounded-xl border border-line-container shadow-elevation-lg'
      }`}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line-divider px-3.5 py-2.5">
          <span className="flex items-center gap-2 text-label font-semibold">
            <span
              aria-hidden="true"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-muted-soft text-muted-foreground"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </span>
            {t('nodeProps')}
          </span>
          <CloseButton size="xs" aria-label={t('closeAria')} onClick={onClose} />
        </div>
        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-3.5">
          <div className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line-divider bg-muted-soft text-muted-foreground"
            >
              <CanvasNodeTypeIcon type={node.type} className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="min-w-0 flex-1 truncate text-label font-semibold">
                  {node.title}
                </span>
                <span className="shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-muted-foreground">
                  {spec.group}
                </span>
              </div>
              <div className="mt-1 line-clamp-2 text-size-caption leading-relaxed text-muted-foreground">
                {spec.description}
              </div>
            </div>
          </div>

          <label className="block text-size-caption font-medium text-muted-foreground">
            {t('title')}
            <Input
              value={node.title}
              onFocus={beginEdit}
              onBlur={endEdit}
              onChange={(e) =>
                store.updateNode(node.id, { title: e.target.value }, { history: false })
              }
              className="mt-1 h-8 bg-card text-label"
            />
          </label>

          <div className="rounded-lg border border-line-divider bg-muted-soft/40 p-2.5">
            <div className="mb-2 text-size-badge font-medium text-muted-foreground">
              {t('width')} / {t('height')}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-size-badge text-muted-foreground">
                {t('width')}
                <Input
                  type="number"
                  min={spec.minWidth}
                  disabled={locked}
                  value={Math.round(node.width)}
                  onFocus={beginEdit}
                  onBlur={endEdit}
                  onChange={(e) =>
                    store.resizeNode(node.id, Number(e.target.value), node.height, {
                      history: false,
                    })
                  }
                  className="mt-1 h-7 bg-card text-size-caption"
                />
              </label>
              <label className="block text-size-badge text-muted-foreground">
                {t('height')}
                <Input
                  type="number"
                  min={spec.minHeight}
                  disabled={locked}
                  value={Math.round(node.height)}
                  onFocus={beginEdit}
                  onBlur={endEdit}
                  onChange={(e) =>
                    store.resizeNode(node.id, node.width, Number(e.target.value), {
                      history: false,
                    })
                  }
                  className="mt-1 h-7 bg-card text-size-caption"
                />
              </label>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line-divider pt-2 text-size-badge text-muted-foreground">
              <span className="tabular-nums">
                X <span className="font-medium text-foreground">{Math.round(node.x)}</span>
              </span>
              <span className="tabular-nums">
                Y <span className="font-medium text-foreground">{Math.round(node.y)}</span>
              </span>
              <span>{t('upstream', { count: inCount })}</span>
              <span>{t('downstream', { count: outCount })}</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-size-caption font-medium text-muted-foreground">
              <Palette className="h-3.5 w-3.5" />
              {t('accent')}
            </span>
            <div className="flex items-center gap-1" role="group" aria-label={t('accentAria')}>
              {ACCENT_OPTIONS.map((option) => {
                const active = (node.accent ?? 'neutral') === option.value
                return (
                  <Tooltip key={option.value} content={t(option.labelKey)}>
                    <Button
                      size="auto"
                      variant="bare"
                      type="button"
                      aria-label={t('accentOption', { label: t(option.labelKey) })}
                      aria-pressed={active}
                      onClick={() =>
                        store.updateNode(node.id, { accent: option.value }, { history: true })
                      }
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-md border transition-colors ${
                        active
                          ? 'border-line-focus bg-card'
                          : 'border-transparent bg-transparent hover:border-line-container hover:bg-muted-soft'
                      }`}
                    >
                      <span className={`h-3 w-3 rounded-full ${option.dot}`} />
                    </Button>
                  </Tooltip>
                )
              })}
            </div>
          </div>

          <div className="rounded-md bg-muted-soft/50 px-2.5 py-2 text-size-badge leading-relaxed text-muted-foreground">
            <div className="mb-1 text-size-caption font-medium text-foreground">{t('ports')}</div>
            <div>
              {t('inputPorts')}{' '}
              {inputPorts.length === 0
                ? t('none')
                : inputPorts.map((port) => `${port.label}(${port.dataType})`).join('、')}
            </div>
            <div>
              {t('outputPorts')}{' '}
              {outputPorts.length === 0
                ? t('none')
                : outputPorts.map((port) => `${port.label}(${port.dataType})`).join('、')}
            </div>
          </div>

          {runnable ? (
            <div className="flex flex-col gap-1.5">
              <Button
                type="button"
                size="sm"
                data-testid="canvas-inspector-run"
                data-run-status={runStatus || 'idle'}
                disabled={runStatus === 'running'}
                className="w-full"
                onClick={() =>
                  void store.runNodeChainWithCapabilities([node.id], callCanvasSiteCapabilityTool)
                }
              >
                <Play className="h-3.5 w-3.5" />
                <span>{runLabel}</span>
              </Button>
              {runSummary ? (
                <span
                  data-testid="canvas-inspector-run-summary"
                  data-run-status={runStatus || 'idle'}
                  className={
                    runStatus === 'error'
                      ? 'text-size-caption text-destructive'
                      : 'text-size-caption text-muted-foreground'
                  }
                >
                  {runSummary}
                </span>
              ) : null}
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="bg-card hover:border-line-container-strong"
              aria-pressed={locked}
              onClick={() => store.updateNode(node.id, { locked: !locked }, { history: true })}
            >
              {locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              <span>{locked ? t('unlock') : t('lock')}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="bg-card hover:border-line-container-strong"
              onClick={onDuplicate}
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{t('duplicate')}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="bg-card hover:border-line-container-strong"
              onClick={onBringToFront}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>{t('bringFront')}</span>
            </Button>
            <RowDeleteButton
              type="button"
              size="sm"
              variant="outline"
              className="bg-card text-destructive hover:border-line-container-strong"
              onClick={onDelete}
              tone="default"
              iconClassName="h-3.5 w-3.5"
            >
              <span>{t('delete')}</span>
            </RowDeleteButton>
          </div>
        </div>
      </div>
    </aside>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
