// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Copy, Layers, Lock, Play, Palette, Unlock, X } from 'lucide-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Button, Input } from '@ihui/ui-react'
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

const ACCENT_OPTIONS: readonly { value: CanvasNodeAccent; labelKey: string; dot: string }[] = [
  { value: 'neutral', labelKey: 'accentNeutral', dot: 'bg-muted-foreground' },
  { value: 'blue', labelKey: 'accentBlue', dot: 'bg-sky-500' },
  { value: 'green', labelKey: 'accentGreen', dot: 'bg-emerald-500' },
  { value: 'amber', labelKey: 'accentAmber', dot: 'bg-amber-500' },
  { value: 'red', labelKey: 'accentRed', dot: 'bg-rose-500' },
  { value: 'purple', labelKey: 'accentPurple', dot: 'bg-violet-500' },
]

interface CanvasInspectorProps {
  node: CanvasNode
  onClose: () => void
  onDelete: () => void
  onDuplicate: () => void
  onBringToFront: () => void
}

/** 节点属性浮层:标题/尺寸/位置与快捷动作(复制/置顶/删除) */
export function CanvasInspector({
  node,
  onClose,
  onDelete,
  onDuplicate,
  onBringToFront,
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
      className="absolute right-3 top-3 z-10 flex w-[min(280px,calc(100%-24px))] max-h-[calc(100%-24px)] flex-col overflow-hidden rounded-xl border border-line-container bg-card shadow-elevation-lg"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line-container px-3.5 py-2.5">
        <span className="flex items-center gap-2 text-label font-semibold">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-foreground" />
          {t('nodeProps')}
        </span>
        <Button
          type="button"
          size="icon-sm"
          variant="icon-muted"
          aria-label={t('closeAria')}
          onClick={onClose}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
        <div className="mb-3 rounded-lg bg-muted-soft p-2.5">
          <div className="truncate text-label font-semibold">{node.title}</div>
          <div className="mt-1 line-clamp-2 text-size-caption leading-relaxed text-muted-foreground">
            {spec.description}
          </div>
        </div>

        <label className="mb-3 block text-size-caption font-medium text-muted-foreground">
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

        <div className="mb-3 grid grid-cols-2 gap-2">
          <label className="block text-size-caption font-medium text-muted-foreground">
            {t('width')}
            <Input
              type="number"
              min={spec.minWidth}
              disabled={locked}
              value={Math.round(node.width)}
              onFocus={beginEdit}
              onBlur={endEdit}
              onChange={(e) =>
                store.resizeNode(node.id, Number(e.target.value), node.height, { history: false })
              }
              className="mt-1 h-8 bg-card text-label"
            />
          </label>
          <label className="block text-size-caption font-medium text-muted-foreground">
            {t('height')}
            <Input
              type="number"
              min={spec.minHeight}
              disabled={locked}
              value={Math.round(node.height)}
              onFocus={beginEdit}
              onBlur={endEdit}
              onChange={(e) =>
                store.resizeNode(node.id, node.width, Number(e.target.value), { history: false })
              }
              className="mt-1 h-8 bg-card text-label"
            />
          </label>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-2 text-size-caption">
          <div className="rounded-md bg-muted-soft px-2.5 py-2 tabular-nums text-muted-foreground">
            X: <span className="font-medium text-foreground">{Math.round(node.x)}</span>
          </div>
          <div className="rounded-md bg-muted-soft px-2.5 py-2 tabular-nums text-muted-foreground">
            Y: <span className="font-medium text-foreground">{Math.round(node.y)}</span>
          </div>
          <div className="rounded-md bg-muted-soft px-2.5 py-2 text-muted-foreground">
            {t('upstream', { count: inCount })}
          </div>
          <div className="rounded-md bg-muted-soft px-2.5 py-2 text-muted-foreground">
            {t('downstream', { count: outCount })}
          </div>
        </div>

        <div className="mb-3 rounded-lg border border-line-divider bg-card p-2.5 text-size-caption text-muted-foreground">
          <div className="mb-2 flex items-center gap-1.5 font-medium text-foreground">
            <Palette className="h-3.5 w-3.5" />
            {t('accent')}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('accentAria')}>
            {ACCENT_OPTIONS.map((option) => {
              const active = (node.accent ?? 'neutral') === option.value
              return (
                <Tooltip key={option.value} content={t(option.labelKey)}>
                  <Button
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
                        : 'border-line-container bg-card hover:border-line-container-strong'
                    }`}
                  >
                    <span className={`h-3.5 w-3.5 rounded-full ${option.dot}`} />
                  </Button>
                </Tooltip>
              )
            })}
          </div>
        </div>

        <div className="mb-3 rounded-lg bg-muted-soft p-2.5 text-size-caption text-muted-foreground">
          <div className="mb-1 font-medium text-foreground">{t('ports')}</div>
          <div className="leading-relaxed">
            {t('inputPorts')}{' '}
            {inputPorts.length === 0
              ? t('none')
              : inputPorts.map((port) => `${port.label}(${port.dataType})`).join('、')}
          </div>
          <div className="leading-relaxed">
            {t('outputPorts')}{' '}
            {outputPorts.length === 0
              ? t('none')
              : outputPorts.map((port) => `${port.label}(${port.dataType})`).join('、')}
          </div>
        </div>

        {runnable ? (
          <div className="mb-3 flex flex-col gap-1.5">
            <Button
              type="button"
              size="sm"
              data-testid="canvas-inspector-run"
              data-run-status={runStatus || 'idle'}
              disabled={runStatus === 'running'}
              className="h-8 w-full"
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

        <Button
          type="button"
          size="sm"
          variant="outline"
          className="mb-3 h-8 w-full bg-card hover:border-line-container-strong"
          aria-pressed={locked}
          onClick={() => store.updateNode(node.id, { locked: !locked }, { history: true })}
        >
          {locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
          <span>{locked ? t('unlock') : t('lock')}</span>
        </Button>

        <div className="grid grid-cols-2 gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 bg-card hover:border-line-container-strong"
            onClick={onDuplicate}
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{t('duplicate')}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 bg-card hover:border-line-container-strong"
            onClick={onBringToFront}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{t('bringFront')}</span>
          </Button>
          <RowDeleteButton
            type="button"
            size="sm"
            variant="outline"
            className="col-span-2 h-8 bg-card text-destructive hover:border-line-container-strong"
            onClick={onDelete}
            tone="default"
            iconClassName="h-3.5 w-3.5"
          >
            <span>{t('delete')}</span>
          </RowDeleteButton>
        </div>
      </div>
    </aside>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
