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
import { SearchInput } from '@ihui/ui-react/search-input'
import {
  ANATOMY_LAYERS,
  FASCIA_CATEGORY_ZH,
  FASCIA_LINES,
  FASCIA_STRUCTURES,
  MERIDIANS,
  type AnatomyLayerId,
  type AnatomySelection,
  type FasciaCategory,
  type StructureBrief,
} from '@ihui/shared/health'
import { cn } from '@/lib/utils'
import type { AnatomyViewDir, ViewCommand } from './anatomy-scene'

const AnatomyScene = dynamic(() => import('./anatomy-scene'), {
  ssr: false,
  loading: () => (
    <div className="font-[weight:inherit] flex h-full w-full items-center justify-center text-body text-muted-foreground">
      …
    </div>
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
  const layerLabels: Record<string, string> = {
    body: t('layers.body'),
    organs: t('layers.organs'),
    heart: t('layers.heart'),
    skeleton: t('layers.skeleton'),
    muscles: t('layers.muscles'),
    nerves: t('layers.nerves'),
    lymph: t('layers.lymph'),
    endocrine: t('layers.endocrine'),
    reproductive: t('layers.reproductive'),
    meridians: t('layers.meridians'),
    fascia: t('layers.fascia'),
  }
  const [viewCommand, setViewCommand] = React.useState<ViewCommand>({ dir: 'home', seq: 0 })
  const [autoRotate, setAutoRotate] = React.useState(false)
  const [fasciaCategory, setFasciaCategory] = React.useState<'all' | FasciaCategory>('all')
  const [fasciaQuery, setFasciaQuery] = React.useState('')

  const issueView = (dir: AnatomyViewDir) => {
    setViewCommand((prev) => ({ dir, seq: prev.seq + 1 }))
  }

  const activeMeridianId = selection?.kind === 'meridian' ? selection.id : null
  const activeFasciaId = selection?.kind === 'fascia' ? selection.id : null

  const fasciaKeyword = fasciaQuery.trim().toLowerCase()
  const matchFascia = (zh: string, en: string) =>
    !fasciaKeyword ||
    zh.toLowerCase().includes(fasciaKeyword) ||
    en.toLowerCase().includes(fasciaKeyword)
  const showLines = fasciaCategory === 'all' || fasciaCategory === 'chain'
  const shownLines = showLines ? FASCIA_LINES.filter((f) => matchFascia(f.zhName, f.enName)) : []
  const shownStructures = FASCIA_STRUCTURES.filter((s) => {
    if (fasciaCategory === 'chain') return false
    if (fasciaCategory !== 'all' && s.category !== fasciaCategory) return false
    return matchFascia(s.zhName, s.enName)
  })
  const fasciaCategories: Array<'all' | FasciaCategory> = [
    'all',
    'chain',
    'fascia',
    'tendon',
    'ligament',
    'aponeurosis',
    'retinaculum',
  ]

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
          <Button
            size="xs"
            variant="ghost"
            onClick={() => setAutoRotate((v) => !v)}
            aria-pressed={autoRotate}
          >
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
              <Button variant="bare"
                key={layer.id}
                type="button"
                aria-pressed={active}
                title={layer.hint}
                onClick={() => onToggleLayer(layer.id)}
                className={cn(
                  'h-auto justify-start font-[weight:inherit] inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-label transition-colors',
                  active
                    ? 'h-auto justify-start border-line-selected bg-primary/10 text-foreground'
                    : 'h-auto justify-start border-line-container bg-background text-muted-foreground hover:bg-muted/60',
                )}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: layer.color }}
                  aria-hidden
                />
                {layerLabels[layer.id] ?? layer.zhName}
              </Button>
            )
          })}
        </div>

        {visibleLayers.includes('meridians') ? (
          <div className="space-y-1.5">
            <div className="font-[weight:inherit] text-label text-muted-foreground">
              {t('pickMeridian')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MERIDIANS.map((m) => (
                <Button variant="bare"
                  key={m.id}
                  type="button"
                  aria-pressed={activeMeridianId === m.id}
                  onClick={() => onSelect({ kind: 'meridian', id: m.id })}
                  className={cn(
                    'h-auto gap-0 justify-start font-[weight:inherit] rounded-md px-2 py-0.5 text-label transition-colors',
                    activeMeridianId === m.id
                      ? 'h-auto gap-0 justify-start bg-cta text-cta-foreground'
                      : 'h-auto gap-0 justify-start bg-muted text-muted-foreground hover:bg-muted/70',
                  )}
                >
                  {m.shortName}
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        {visibleLayers.includes('fascia') ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-[weight:inherit] text-label text-muted-foreground">
                {t('pickFascia')} ·{' '}
                {t('fasciaCount', {
                  lines: FASCIA_LINES.length,
                  structures: FASCIA_STRUCTURES.length,
                })}
              </div>
              <SearchInput
                value={fasciaQuery}
                onChange={(e) => setFasciaQuery(e.target.value)}
                placeholder={t('fasciaSearchPlaceholder')}
                aria-label={t('fasciaSearchAria')}
                wrapperClassName="w-56"
              />
            </div>
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label={t('fasciaCategoryAria')}
            >
              {fasciaCategories.map((cat) => {
                const active = fasciaCategory === cat
                return (
                  <Button variant="bare"
                    key={cat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFasciaCategory(cat)}
                    className={cn(
                      'h-auto gap-0 justify-start font-[weight:inherit] rounded-md border px-2 py-0.5 text-label transition-colors',
                      active
                        ? 'h-auto gap-0 justify-start border-line-selected bg-primary/10 text-foreground'
                        : 'h-auto gap-0 justify-start border-line-container bg-background text-muted-foreground hover:bg-muted/60',
                    )}
                  >
                    {cat === 'all'
                      ? t('fasciaAll')
                      : cat === 'chain'
                        ? t('fasciaChain')
                        : FASCIA_CATEGORY_ZH[cat]}
                  </Button>
                )
              })}
            </div>
            <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto pr-1">
              {shownLines.map((f) => (
                <Button variant="bare"
                  key={f.id}
                  type="button"
                  aria-pressed={activeFasciaId === f.id}
                  onClick={() => onSelect({ kind: 'fascia', id: f.id })}
                  title={f.enName}
                  className={cn(
                    'h-auto gap-0 justify-start font-[weight:inherit] rounded-md px-2 py-0.5 text-label transition-colors',
                    activeFasciaId === f.id
                      ? 'h-auto gap-0 justify-start bg-cta text-cta-foreground'
                      : 'h-auto gap-0 justify-start bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 dark:text-sky-300',
                  )}
                >
                  {f.zhName}
                </Button>
              ))}
              {shownStructures.map((s) => (
                <Button variant="bare"
                  key={s.id}
                  type="button"
                  aria-pressed={activeFasciaId === s.id}
                  onClick={() => onSelect({ kind: 'fascia', id: s.id })}
                  title={`${s.enName} · ${s.region}`}
                  className={cn(
                    'h-auto gap-0 justify-start font-[weight:inherit] rounded-md px-2 py-0.5 text-label transition-colors',
                    activeFasciaId === s.id
                      ? 'h-auto gap-0 justify-start bg-cta text-cta-foreground'
                      : 'h-auto gap-0 justify-start bg-muted text-muted-foreground hover:bg-muted/70',
                  )}
                >
                  {s.zhName}
                </Button>
              ))}
              {shownLines.length === 0 && shownStructures.length === 0 ? (
                <span className="text-label text-muted-foreground">{t('fasciaNoMatch')}</span>
              ) : null}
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
