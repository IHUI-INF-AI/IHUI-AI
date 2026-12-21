// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowUpRight, ExternalLink, Info } from 'lucide-react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  NativeSelect,
  Input,
} from '@ihui/ui-react'
import { rankBadgeText } from '@ihui/shared'
import { formatNumber } from '@/lib/format'
import { Tooltip } from '@/components/feedback'
import { resolveVendorBrand } from '@/lib/vendor-brand'
import {
  SOURCE_LABEL,
  SOURCE_ORDER,
  RankBadge,
  formatTokens,
  formatVotes,
  formatContext,
  formatPrice,
  formatSigned,
  formatSeconds,
  formatDuration,
  PriceCell,
  SourceValue,
  ModelCell,
  type Data,
} from './benchmark-shared'
import {
  AA_BENCH_KEYS,
  BOARD_KEYS,
  CELL_VALUE_KEYS,
  COLUMN_KEYS,
  LM_CATEGORY_KEYS,
  SOURCE_METRIC_KEYS,
} from './authority-labels'

export function OverallAllTable({ data }: { data: Data }) {
  const t = useTranslations('aiNews.authority')
  const all = data.overallAll ?? []
  const [query, setQuery] = React.useState('')
  const [visible, setVisible] = React.useState(50)
  const normalized = query.trim().toLowerCase()
  const rows = normalized
    ? all.filter((row) =>
        `${row.model} ${row.vendor} ${resolveVendorBrand(row.vendor, row.model).label}`
          .toLowerCase()
          .includes(normalized),
      )
    : all
  const shown = rows.slice(0, visible)
  const mainCount = all.filter((row) => row.tier === 'main').length
  const longtailCount = all.length - mainCount
  const firstLongtail = shown.findIndex((row) => row.tier === 'longtail')
  if (all.length === 0) {
    return (
      <div className="font-[weight:inherit] rounded-md bg-muted/20 px-3 py-4 text-label text-muted-foreground">
        {t('overallEmpty')}
      </div>
    )
  }
  return (
    <div className="space-y-2">
      <p className="text-label leading-relaxed text-muted-foreground">{t('overallIntro')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setVisible(50)
          }}
          placeholder={t('searchPlaceholder')}
          className="font-[weight:inherit] h-7 w-44 rounded-md border border-line-container bg-card px-2 text-label text-foreground outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-line-focus"
        />
        <span className="text-caption text-muted-foreground">
          {rows.length === all.length
            ? t('overallCount', {
                total: all.length,
                main: mainCount,
                longtail: longtailCount,
              })
            : t('overallMatch', { match: rows.length, total: all.length })}
        </span>
      </div>
      <div className="relative overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="sticky left-0 z-10 w-12 bg-card">{t('colRank')}</TableHead>
              <TableHead className="sticky left-12 z-10 min-w-52 bg-card">
                {t('colModel')}
              </TableHead>
              <TableHead className="w-24">{t('colAvgPercentile')}</TableHead>
              <TableHead className="w-16">{t('colCoverage')}</TableHead>
              <TableHead className="min-w-[420px]">{t('colNine')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((row, index) => (
              <React.Fragment key={row.key}>
                {index === firstLongtail ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={5} className="bg-muted/30 py-2">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-label font-semibold text-foreground">
                          {t('longtailTitle')}
                        </span>
                        <span className="text-caption text-muted-foreground">
                          {t('longtailDesc')}
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : null}
                <TableRow className="hover:bg-accent/40">
                  <TableCell>
                    <RankBadge rank={row.rank} />
                  </TableCell>
                  <TableCell>
                    <ModelCell
                      model={row.model}
                      vendor={row.vendor}
                      openWeights={row.openWeights}
                      cn={row.cn}
                    />
                  </TableCell>
                  <TableCell>
                    <span className="section-title-sm tabular-nums">
                      {row.averagePercentile.toFixed(1)}
                    </span>
                    <span className="ml-1 text-badge text-muted-foreground">/100</span>
                  </TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex items-center rounded px-1.5 py-0.5 text-badge font-medium tabular-nums ${
                        row.coverage >= 5
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                          : row.coverage >= 3
                            ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                            : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {row.coverage}/9
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {SOURCE_ORDER.map((id) => {
                        const source = row.sources[id]
                        if (!source) return null
                        return (
                          <Tooltip
                            key={id}
                            content={t('sourceTooltip', {
                              source: SOURCE_LABEL[id],
                              rank: source.rank,
                              total: source.total,
                              percentile: source.percentile,
                            })}
                          >
                            <span className="inline-flex items-center gap-1 rounded bg-muted/50 px-1.5 py-0.5 text-badge text-muted-foreground">
                              <span className="font-medium text-foreground">
                                {SOURCE_LABEL[id]}
                              </span>
                              <span className="tabular-nums">{rankBadgeText(source.rank)}</span>
                            </span>
                          </Tooltip>
                        )
                      })}
                    </div>
                  </TableCell>
                </TableRow>
              </React.Fragment>
            ))}
          </TableBody>
        </Table>
      </div>
      {rows.length > visible ? (
        <div className="flex justify-center">
          <Button
            variant="outline"
            type="button"
            onClick={() => setVisible((value) => value + 50)}
            className="font-[weight:inherit] rounded-md border border-line-container bg-card px-3 py-1.5 text-label text-muted-foreground hover:text-foreground"
          >
            {t('loadMoreRemaining', { count: rows.length - visible })}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

export function CrossTable({ data }: { data: Data }) {
  const t = useTranslations('aiNews.authority')
  return (
    <div className="space-y-2">
      <p className="text-label leading-relaxed text-muted-foreground">{t('crossIntro')}</p>
      <div className="relative overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12">{t('colRank')}</TableHead>
              <TableHead>{t('colModel')}</TableHead>
              <TableHead className="w-16">{t('colCoverage')}</TableHead>
              <TableHead className="w-24">{t('colAAAi')}</TableHead>
              <TableHead className="w-24">LMArena</TableHead>
              <TableHead className="w-24">OpenRouter</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.cross.map((r) => (
              <TableRow key={r.key} className="hover:bg-accent/40">
                <TableCell>
                  <RankBadge rank={r.rank} />
                </TableCell>
                <TableCell>
                  <ModelCell
                    model={r.model}
                    vendor={r.vendor}
                    openWeights={r.openWeights}
                    cn={r.cn}
                  />
                </TableCell>
                <TableCell>
                  <span
                    className={`inline-flex items-center rounded px-1.5 py-0.5 text-badge font-medium tabular-nums ${
                      r.coverage >= 3
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                        : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {r.coverage}/3
                  </span>
                </TableCell>
                <TableCell>
                  <SourceValue
                    value={r.aa ? (r.aa.score?.toFixed(1) ?? null) : null}
                    sub={r.aa ? `#${r.aa.rank}` : undefined}
                  />
                </TableCell>
                <TableCell>
                  <SourceValue
                    value={r.lm ? (r.lm.score?.toFixed(1) ?? null) : null}
                    sub={r.lm ? `#${r.lm.rank}` : undefined}
                  />
                </TableCell>
                <TableCell>
                  <SourceValue
                    value={r.or ? formatTokens(r.or.tokens ?? 0) : null}
                    sub={
                      r.or ? `#${r.or.rank} · ${((r.or.share ?? 0) * 100).toFixed(1)}%` : undefined
                    }
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function DetailMetric({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="rounded-md bg-muted/20 px-2.5 py-2">
      <div className="text-badge text-muted-foreground">{label}</div>
      <div className="mt-0.5 section-title-sm tabular-nums">{value ?? '—'}</div>
    </div>
  )
}

export function AaTable({ data }: { data: Data }) {
  const t = useTranslations('aiNews.authority')
  const [selected, setSelected] = React.useState<Data['aa'][number] | null>(null)
  return (
    <div className="space-y-2">
      <p className="text-label leading-relaxed text-muted-foreground">{t('aaIntro')}</p>
      <div className="relative overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12">{t('colRank')}</TableHead>
              <TableHead>{t('colModel')}</TableHead>
              <TableHead className="w-20">{t('colIntelligence')}</TableHead>
              <TableHead className="w-20">{t('colGeneral')}</TableHead>
              <TableHead className="w-24">{t('colSpeed')}</TableHead>
              <TableHead className="w-24">{t('colContext')}</TableHead>
              <TableHead className="w-28">{t('colPricePerM')}</TableHead>
              <TableHead className="w-14">{t('colDetail')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.aa.map((r) => (
              <TableRow key={`${r.rank}-${r.model}`} className="hover:bg-accent/40">
                <TableCell>
                  <RankBadge rank={r.rank} />
                </TableCell>
                <TableCell>
                  <ModelCell
                    model={r.model}
                    vendor={r.vendor}
                    openWeights={r.openWeights}
                    cn={r.cn}
                    reasoning={r.reasoning}
                  />
                </TableCell>
                <TableCell className="font-medium tabular-nums">{r.score.toFixed(1)}</TableCell>
                <TableCell>
                  <SourceValue value={formatSigned(r.omniscience)} sub={t('generalIndex')} />
                </TableCell>
                <TableCell>
                  <SourceValue
                    value={r.outputSpeed ? `${r.outputSpeed.toFixed(1)} tok/s` : null}
                    sub={
                      r.ttft
                        ? t('firstToken', { seconds: formatSeconds(r.ttft) ?? '—' })
                        : undefined
                    }
                  />
                </TableCell>
                <TableCell>
                  <SourceValue value={formatContext(r.contextWindow)} sub="tokens" />
                </TableCell>
                <TableCell>
                  <PriceCell row={r} />
                </TableCell>
                <TableCell>
                  <Button
                    variant="outline"
                    type="button"
                    onClick={() => setSelected(r)}
                    className="rounded-md border border-line-container px-2 py-1 text-caption text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    {t('detail')}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selected?.model ?? t('aaDialogFallback')}</DialogTitle>
            <DialogDescription>
              {t('aaDialogDesc', { vendor: selected?.vendor ?? '' })}
              {selected?.release ? ` · ${selected.release}` : ''}
            </DialogDescription>
          </DialogHeader>
          {selected ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 min-[640px]:grid-cols-4">
                <DetailMetric label={t('labelIntelligence')} value={selected.score.toFixed(1)} />
                <DetailMetric
                  label={t('labelGeneral')}
                  value={formatSigned(selected.omniscience)}
                />
                <DetailMetric
                  label={t('labelOutputSpeed')}
                  value={selected.outputSpeed ? `${selected.outputSpeed.toFixed(1)} tok/s` : null}
                />
                <DetailMetric label={t('labelFirstToken')} value={formatSeconds(selected.ttft)} />
                <DetailMetric
                  label={t('labelFirstAnswerToken')}
                  value={formatSeconds(selected.ttfa)}
                />
                <DetailMetric
                  label={t('labelContext')}
                  value={formatContext(selected.contextWindow)}
                />
                <DetailMetric
                  label={t('labelInputPrice')}
                  value={formatPrice(selected.inputPrice)}
                />
                <DetailMetric
                  label={t('labelOutputPrice')}
                  value={formatPrice(selected.outputPrice)}
                />
                <DetailMetric
                  label={t('labelCacheHit')}
                  value={formatPrice(selected.cacheHitPrice)}
                />
                <DetailMetric
                  label={t('labelCacheWrite')}
                  value={formatPrice(selected.cacheWritePrice)}
                />
                <DetailMetric
                  label={t('labelCostPerTask')}
                  value={formatPrice(selected.costPerTask)}
                />
                <DetailMetric
                  label={t('labelDurationPerTask')}
                  value={formatDuration(selected.timePerTask)}
                />
                <DetailMetric label={t('labelParamClass')} value={selected.paramClass ?? null} />
                <DetailMetric label={t('labelPriceClass')} value={selected.priceClass ?? null} />
              </div>

              <div>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <h3 className="text-label font-semibold">{t('allBenchmarks')}</h3>
                  <span className="text-badge text-muted-foreground">{t('benchmarksNote')}</span>
                </div>
                {selected.benchmarks?.length ? (
                  <div className="grid grid-cols-1 gap-1.5 min-[640px]:grid-cols-2">
                    {selected.benchmarks.map((b) => (
                      <Tooltip key={b.key} content={b.key}>
                        <div className="flex items-center justify-between gap-2 rounded bg-muted/20 px-2 py-1.5">
                          <span className="truncate text-caption text-muted-foreground">
                            {AA_BENCH_KEYS[b.label]
                              ? t(`benchLabel.${AA_BENCH_KEYS[b.label]}`)
                              : b.label}
                          </span>
                          <span className="shrink-0 text-caption font-medium tabular-nums">
                            {b.score.toFixed(1)}
                            {b.unit === 'percent' ? '%' : ''}
                          </span>
                        </div>
                      </Tooltip>
                    ))}
                  </div>
                ) : (
                  <p className="text-caption text-muted-foreground">{t('noBenchmarks')}</p>
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function LmarenaTable({ data }: { data: Data }) {
  const t = useTranslations('aiNews.authority')
  const locale = useLocale()
  const categories =
    data.lmarena.categories && data.lmarena.categories.length > 0
      ? data.lmarena.categories
      : [
          {
            id: 'overall',
            label: t('categoryOverall'),
            count: data.lmarena.overallCount,
            votes: data.lmarena.overallVotes,
            rows: data.lmarena.overall,
          },
          {
            id: 'chinese',
            label: t('categoryChinese'),
            count: data.lmarena.chineseCount,
            votes: data.lmarena.chineseVotes,
            rows: data.lmarena.chinese,
          },
        ]
  const [scope, setScope] = React.useState(categories[0]?.id ?? 'overall')
  const [visible, setVisible] = React.useState(100)
  const active = categories.find((c) => c.id === scope) ?? categories[0]
  const rows = active?.rows ?? []
  const shown = rows.slice(0, visible)
  React.useEffect(() => {
    setVisible(100)
  }, [scope])
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          value={active?.id ?? 'overall'}
          onChange={(e) => setScope(e.target.value)}
          className="font-[weight:inherit] h-7 rounded-md border border-line-container bg-card px-2 text-label text-foreground outline-none focus:ring-1 focus:ring-line-focus"
          aria-label={t('lmCategoriesAria')}
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {LM_CATEGORY_KEYS[c.id] ? t(`lmCat.${LM_CATEGORY_KEYS[c.id]}`) : c.label} ({c.count})
            </option>
          ))}
        </NativeSelect>
        <span className="text-caption text-muted-foreground">
          {t('lmStatus', {
            count: active?.count ?? 0,
            votes: formatVotes(active?.votes ?? 0, locale),
            total: active?.count ?? 0,
            loaded: rows.length,
            shown: shown.length,
          })}
        </span>
      </div>
      <p className="text-label leading-relaxed text-muted-foreground">{t('lmIntro')}</p>
      <div className="relative overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12">{t('colRank')}</TableHead>
              <TableHead>{t('colModel')}</TableHead>
              <TableHead className="w-24">{t('colArenaScore')}</TableHead>
              <TableHead className="w-28">{t('colCI')}</TableHead>
              <TableHead className="w-20">{t('colVotes')}</TableHead>
              <TableHead className="w-16">{t('colVariance')}</TableHead>
              <TableHead className="w-16">{t('colLicense')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((r) => (
              <TableRow key={`${active?.id}-${r.rank}-${r.model}`} className="hover:bg-accent/40">
                <TableCell>
                  <RankBadge rank={r.rank} />
                </TableCell>
                <TableCell>
                  <ModelCell
                    model={r.model}
                    vendor={r.vendor}
                    openWeights={r.open && r.license !== 'Unknown'}
                  />
                </TableCell>
                <TableCell>
                  <SourceValue value={r.score.toFixed(1)} sub={`±${r.ci.toFixed(2)}`} />
                </TableCell>
                <TableCell className="tabular-nums text-muted-foreground">
                  {r.ciLow !== undefined && r.ciHigh !== undefined
                    ? `${r.ciLow.toFixed(1)}–${r.ciHigh.toFixed(1)}`
                    : '—'}
                </TableCell>
                <TableCell className="tabular-nums text-muted-foreground">
                  {formatNumber(r.votes)}
                </TableCell>
                <TableCell className="tabular-nums text-muted-foreground">
                  {r.variance !== undefined ? r.variance.toFixed(2) : '—'}
                </TableCell>
                <TableCell className="text-caption text-muted-foreground">
                  {r.license === 'Proprietary'
                    ? t('licenseProprietary')
                    : r.license === 'Unknown'
                      ? '—'
                      : t('licenseOpen')}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {visible < rows.length ? (
        <Button
          variant="outline"
          type="button"
          onClick={() => setVisible((value) => value + 100)}
          className="font-[weight:inherit] rounded-md border border-line-container px-2.5 py-1.5 text-label text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          {t('loadMoreShown', { shown: shown.length, total: rows.length })}
        </Button>
      ) : null}
    </div>
  )
}

export function OpenRouterTable({ data }: { data: Data }) {
  const t = useTranslations('aiNews.authority')
  return (
    <div className="space-y-2">
      <p className="text-label leading-relaxed text-muted-foreground">{t('orIntro')}</p>
      <div className="relative overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12">{t('colRank')}</TableHead>
              <TableHead>{t('colModel')}</TableHead>
              <TableHead className="w-24">{t('colTokensTotal')}</TableHead>
              <TableHead className="w-20">{t('colShare')}</TableHead>
              <TableHead className="w-32">{t('colBuildBilling')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.openrouter.map((r) => (
              <TableRow key={r.slug} className="hover:bg-accent/40">
                <TableCell>
                  <RankBadge rank={r.rank} />
                </TableCell>
                <TableCell>
                  <ModelCell model={r.model} vendor={r.vendor} />
                </TableCell>
                <TableCell>
                  <SourceValue value={formatTokens(r.tokens)} />
                </TableCell>
                <TableCell className="font-medium tabular-nums">
                  {(r.share * 100).toFixed(1)}%
                </TableCell>
                <TableCell className="text-caption text-muted-foreground">
                  {r.build ?? '—'} · {r.free ? t('free') : t('paid')}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function BoardValue({ value, kind }: { value: unknown; kind?: string }) {
  const t = useTranslations('aiNews.authority')
  if (value === null || value === undefined || value === '') {
    return <span className="text-muted-foreground">—</span>
  }
  if (kind === 'bool') {
    return (
      <span className="text-caption text-muted-foreground">
        {value ? t('boolYes') : t('boolNo')}
      </span>
    )
  }
  if (typeof value === 'string') {
    return (
      <span className="font-[weight:inherit] text-label text-muted-foreground">
        {CELL_VALUE_KEYS[value] ? t(`cellValue.${CELL_VALUE_KEYS[value]}`) : value}
      </span>
    )
  }
  if (typeof value === 'boolean') {
    return (
      <span className="text-caption text-muted-foreground">
        {value ? t('boolYes') : t('boolNo')}
      </span>
    )
  }
  if (typeof value !== 'number') {
    return (
      <span className="font-[weight:inherit] text-label text-muted-foreground">
        {String(value)}
      </span>
    )
  }
  if (!Number.isFinite(value)) {
    return <span className="text-muted-foreground">—</span>
  }
  if (kind === 'percent') {
    return <span className="tabular-nums">{value.toFixed(1)}%</span>
  }
  if (kind === 'usd') {
    return <span className="tabular-nums">${value.toFixed(2)}</span>
  }
  if (kind === 'tokens') {
    return <span className="tabular-nums">{formatTokens(value)}</span>
  }
  if (kind === 'seconds') {
    return <span className="tabular-nums">{value.toFixed(1)}s</span>
  }
  if (kind === 'int') {
    return <span className="tabular-nums">{formatNumber(value)}</span>
  }
  if (kind === 'score') {
    return (
      <span className="font-medium tabular-nums">
        {Number.isInteger(value) ? value : value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}
      </span>
    )
  }
  return <span className="tabular-nums">{value}</span>
}

export function BoardsTable({ data }: { data: Data }) {
  const t = useTranslations('aiNews.authority')
  const boards = data.boards ?? []
  const [boardId, setBoardId] = React.useState(boards[0]?.id ?? '')
  const [query, setQuery] = React.useState('')
  const [visible, setVisible] = React.useState(50)
  const active = boards.find((board) => board.id === boardId) ?? boards[0]
  React.useEffect(() => {
    setVisible(50)
    setQuery('')
  }, [boardId])
  if (!active) {
    return (
      <div className="font-[weight:inherit] rounded-md bg-muted/20 px-3 py-4 text-label text-muted-foreground">
        {t('boardEmpty')}
      </div>
    )
  }
  const normalized = query.trim().toLowerCase()
  const rows = normalized
    ? active.rows.filter((row) =>
        `${row.model} ${row.vendor} ${resolveVendorBrand(row.vendor, row.model).label}`
          .toLowerCase()
          .includes(normalized),
      )
    : active.rows
  const shown = rows.slice(0, visible)
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          value={active.id}
          onChange={(event) => setBoardId(event.target.value)}
          className="font-[weight:inherit] h-7 max-w-[260px] rounded-md border border-line-container bg-card px-2 text-label text-foreground outline-none focus:ring-1 focus:ring-line-focus"
          aria-label={t('boardSelectAria')}
        >
          {boards.map((board) => (
            <option key={board.id} value={board.id}>
              {board.id === 'aa-variants' ? t('boardAaVariants') : board.shortName} (
              {board.boardSize})
            </option>
          ))}
        </NativeSelect>
        <span
          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-badge font-medium ${
            active.live
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
              : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
          }`}
        >
          {active.live ? t('boardLive') : t('boardSnapshot')}
        </span>
        <span className="text-caption text-muted-foreground">
          {t('boardDataDate', { date: active.asOf || '—', count: active.rows.length })}
        </span>
        <a
          href={active.url}
          target="_blank"
          rel="noreferrer"
          className="ml-auto inline-flex items-center gap-1 text-caption text-muted-foreground hover:text-foreground"
        >
          {t('boardOfficial')} <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <p className="text-label leading-relaxed text-muted-foreground">
        {BOARD_KEYS[active.id] ? t(`boardDesc.${BOARD_KEYS[active.id]}`) : active.description}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setVisible(50)
          }}
          placeholder={t('searchPlaceholder')}
          className="font-[weight:inherit] h-7 w-44 rounded-md border border-line-container bg-card px-2 text-label text-foreground outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-line-focus"
        />
        <span className="text-caption text-muted-foreground">
          {rows.length === active.rows.length
            ? t('boardCountAll', { count: active.rows.length })
            : t('boardMatch', { match: rows.length, total: active.rows.length })}
        </span>
      </div>
      <div className="relative overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="sticky left-0 z-10 w-12 bg-card">{t('colRank')}</TableHead>
              <TableHead className="sticky left-12 z-10 min-w-52 bg-card">
                {t('colModel')}
              </TableHead>
              {active.columns.map((column) => (
                <TableHead key={column.key} className="whitespace-nowrap">
                  {COLUMN_KEYS[column.label]
                    ? t(`colLabel.${COLUMN_KEYS[column.label]}`)
                    : column.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((row, index) => (
              <TableRow key={`${active.id}-${row.model}-${index}`} className="hover:bg-accent/40">
                <TableCell className="sticky left-0 z-10 bg-card">
                  <RankBadge rank={row.rank} />
                </TableCell>
                <TableCell className="sticky left-12 z-10 bg-card">
                  <ModelCell
                    model={row.model}
                    vendor={row.vendor}
                    openWeights={row.openWeights}
                    cn={row.cn}
                  />
                </TableCell>
                {active.columns.map((column) => (
                  <TableCell key={column.key} className="whitespace-nowrap">
                    <BoardValue value={row.values[column.key]} kind={column.kind} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {rows.length === 0 ? (
        <p className="font-[weight:inherit] text-label text-muted-foreground">
          {t('boardNoMatch')}
        </p>
      ) : null}
      {visible < rows.length ? (
        <Button
          variant="outline"
          type="button"
          onClick={() => setVisible((value) => value + 100)}
          className="font-[weight:inherit] rounded-md border border-line-container px-2.5 py-1.5 text-label text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          {t('boardLoadMore', { shown: visible, total: rows.length })}
        </Button>
      ) : null}
      <p className="text-badge leading-relaxed text-muted-foreground">
        {BOARD_KEYS[active.id] ? t(`boardNote.${BOARD_KEYS[active.id]}`) : active.note}
      </p>
      {active.dataset ? (
        <a
          href={active.dataset}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-badge text-muted-foreground hover:text-foreground"
        >
          {t('boardDataset')} <ExternalLink className="h-3 w-3" />
        </a>
      ) : null}
    </div>
  )
}

export function SourcesFooter({ data }: { data: Data }) {
  const t = useTranslations('aiNews.authority')
  // 2026-12-06:来源卡已经链到官方榜单页,底部不再重复同一 href 的“榜单”链;
  // 只保留真正指向数据集的第二入口,消除同页同一地址出现两次。
  const datasetSources = data.sources.filter((s) => Boolean(s.dataset))
  return (
    <div className="rounded-lg bg-muted/20 p-3">
      <div className="flex items-center gap-1.5 text-label font-semibold">
        <Info className="h-3.5 w-3.5" />
        <span>{t('sourcesTitle')}</span>
      </div>
      <div className="mt-2 grid gap-2 min-[768px]:grid-cols-3">
        {data.sources.map((s) => (
          <a
            key={s.id}
            href={s.url}
            target="_blank"
            rel="noreferrer"
            className="group min-w-0 rounded-md border border-line-container bg-card px-2.5 py-2 transition-colors hover:bg-accent/40"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="truncate text-label font-medium">
                {s.id === 'opencompass' ? t('sourceName.opencompass') : s.name}
              </span>
              <ArrowUpRight className="h-3 w-3 shrink-0 text-muted-foreground group-hover:text-foreground" />
            </div>
            <div className="mt-0.5 truncate text-badge text-muted-foreground">
              {SOURCE_METRIC_KEYS[s.id] ? t(`sourceMetric.${SOURCE_METRIC_KEYS[s.id]}`) : s.metric}
            </div>
            <div className="mt-1 text-badge tabular-nums text-muted-foreground">
              {t('sourceDataDate', { date: s.asOf })}
            </div>
          </a>
        ))}
      </div>
      <p className="mt-2 text-caption leading-relaxed text-muted-foreground">
        {t('sourcesRefresh', {
          time: data.refresh.lastSuccessAt.slice(0, 16).replace('T', ' '),
        })}
      </p>
      <p className="mt-1 text-caption leading-relaxed text-muted-foreground">{t('sourcesNote')}</p>
      {datasetSources.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-badge text-muted-foreground">
          {datasetSources.map((s) => (
            <a
              key={`${s.id}-dataset`}
              href={s.dataset ?? s.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-foreground"
            >
              <ExternalLink className="h-3 w-3" />
              {t('sourceDataset', { name: s.name })}
            </a>
          ))}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
