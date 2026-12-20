// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 健康板块 · 3D 人体查看器卡片：图层开关、视角预设、经络/筋膜点选列表与署名。

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { Move3d, RotateCcw, Play, Pause } from 'lucide-react'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import {
  ANATOMY_LAYERS,
  FASCIA_LINES,
  MERIDIANS,
  type AnatomyLayerId,
  type AnatomySelection,
  type StructureBrief,
} from '@ihui/shared/health'
import { cn } from '@/lib/utils'
import type { AnatomyViewDir, ViewCommand } from './anatomy-scene'

const AnatomyScene = dynamic(() => import('./anatomy-scene'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">…</div>
  ),
})

interface HealthViewerProps {
  selection: AnatomySelection | null
  brief: StructureBrief | null
  visibleLayers: AnatomyLayerId[]
  onToggleLayer: (id: AnatomyLayerId) => void
  onSelect: (selection: AnatomySelection) => void
}

const VIEW_BUTTONS: Array<{ dir: AnatomyViewDir; key: string }> = [
  { dir: 'front', key: 'viewFront' },
  { dir: 'back', key: 'viewBack' },
  { dir: 'left', key: 'viewLeft' },
  { dir: 'right', key: 'viewRight' },
]

export function HealthViewer({
  selection,
  brief,
  visibleLayers,
  onToggleLayer,
  onSelect,
}: HealthViewerProps) {
  const t = useTranslations('healthPage')
  const [viewCommand, setViewCommand] = React.useState<ViewCommand>({ dir: 'home', seq: 0 })
  const [autoRotate, setAutoRotate] = React.useState(false)

  const issueView = (dir: AnatomyViewDir) => {
    setViewCommand((prev) => ({ dir, seq: prev.seq + 1 }))
  }

  const activeMeridianId = selection?.kind === 'meridian' ? selection.id : null
  const activeFasciaId = selection?.kind === 'fascia' ? selection.id : null

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <div className="flex items-center gap-2">
          <Move3d className="h-4 w-4 text-primary" aria-hidden />
          <CardTitle className="text-base">{t('viewerTitle')}</CardTitle>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {VIEW_BUTTONS.map((item) => (
            <Button key={item.dir} size="xs" variant="outline" onClick={() => issueView(item.dir)}>
              {t(item.key)}
            </Button>
          ))}
          <Button size="xs" variant="ghost" onClick={() => setAutoRotate((v) => !v)} aria-pressed={autoRotate}>
            {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {autoRotate ? t('autoRotateOff') : t('autoRotateOn')}
          </Button>
          <Button size="xs" variant="ghost" onClick={() => issueView('home')}>
            <RotateCcw className="h-3.5 w-3.5" />
            {t('resetView')}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('layerGroupLabel')}>
          {ANATOMY_LAYERS.map((layer) => {
            const active = visibleLayers.includes(layer.id)
            return (
              <button
                key={layer.id}
                type="button"
                aria-pressed={active}
                title={layer.hint}
                onClick={() => onToggleLayer(layer.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors',
                  active
                    ? 'border-line-selected bg-primary/10 text-foreground'
                    : 'border-line-container bg-background text-muted-foreground hover:bg-muted/60',
                )}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: layer.color }}
                  aria-hidden
                />
                {t(`layers.${layer.id}`)}
              </button>
            )
          })}
        </div>

        {visibleLayers.includes('meridians') ? (
          <div className="space-y-1.5">
            <div className="text-xs text-muted-foreground">{t('pickMeridian')}</div>
            <div className="flex flex-wrap gap-1.5">
              {MERIDIANS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={activeMeridianId === m.id}
                  onClick={() => onSelect({ kind: 'meridian', id: m.id })}
                  className={cn(
                    'rounded-md px-2 py-0.5 text-xs transition-colors',
                    activeMeridianId === m.id
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-muted/70',
                  )}
                >
                  {m.shortName}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {visibleLayers.includes('fascia') ? (
          <div className="space-y-1.5">
            <div className="text-xs text-muted-foreground">{t('pickFascia')}</div>
            <div className="flex flex-wrap gap-1.5">
              {FASCIA_LINES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={activeFasciaId === f.id}
                  onClick={() => onSelect({ kind: 'fascia', id: f.id })}
                  className={cn(
                    'rounded-md px-2 py-0.5 text-xs transition-colors',
                    activeFasciaId === f.id
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-muted/70',
                  )}
                >
                  {f.zhName}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="relative h-[520px] w-full overflow-hidden rounded-xl bg-gradient-to-b from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900 lg:h-[620px]">
          <AnatomyScene
            visibleLayers={visibleLayers}
            selection={selection}
            labelText={brief?.zhName ?? ''}
            viewCommand={viewCommand}
            autoRotate={autoRotate}
            onSelect={onSelect}
          />
          <div className="pointer-events-none absolute bottom-2 left-3 right-3 text-[11px] leading-4 text-muted-foreground">
            {t('viewerHint')}
          </div>
        </div>

        <p className="text-[11px] leading-4 text-muted-foreground">
          {t('attribution')}{' '}
          <a
            href="https://www.z-anatomy.com"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-foreground"
          >
            Z-Anatomy
          </a>{' '}
          / BodyParts3D · CC BY-SA 4.0
        </p>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
