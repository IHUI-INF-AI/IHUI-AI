// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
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

export function OverallAllTable({ data }: { data: Data }) {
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
        全源平均总榜正在生成；九源快照刷新后自动出现。
      </div>
    )
  }
  return (
    <div className="space-y-2">
      <p className="text-label leading-relaxed text-muted-foreground">
        九家官方榜全源平均：每家榜内先按名次换百分位（第 1 名=100、末位=0），再对命中的榜等权平均。
        覆盖 ≥5 家进入主榜，主榜按平均百分位降序；覆盖不足 5
        家放长尾参考，先按覆盖数降序再按平均分降序； 未上榜的榜不计 0，SWE-bench 取五个 subset
        中的最佳名次。
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setVisible(50)
          }}
          placeholder="搜模型或厂商"
          className="font-[weight:inherit] h-7 w-44 rounded-md border border-line-container bg-card px-2 text-label text-foreground outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-line-focus"
        />
        <span className="text-caption text-muted-foreground">
          {rows.length === all.length
            ? `共 ${all.length} 个模型：主榜 ${mainCount} 个（覆盖 ≥5 家），长尾参考 ${longtailCount} 个`
            : `匹配 ${rows.length} / ${all.length} 个模型`}
        </span>
      </div>
      <div className="relative overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="sticky left-0 z-10 w-12 bg-card">位次</TableHead>
              <TableHead className="sticky left-12 z-10 min-w-52 bg-card">模型</TableHead>
              <TableHead className="w-24">平均百分位</TableHead>
              <TableHead className="w-16">覆盖</TableHead>
              <TableHead className="min-w-[420px]">九源名次</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((row, index) => (
              <React.Fragment key={row.key}>
                {index === firstLongtail ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={5} className="bg-muted/30 py-2">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-label font-semibold text-foreground">长尾参考</span>
                        <span className="text-caption text-muted-foreground">
                          覆盖不足 5 家，按覆盖数优先，仅作补充，不参与主榜排名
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
                            content={`${SOURCE_LABEL[id]} 第 ${source.rank} / ${source.total} 名，百分位 ${source.percentile}`}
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
            加载更多（还有 {rows.length - visible} 个）
          </Button>
        </div>
      ) : null}
    </div>
  )
}

export function CrossTable({ data }: { data: Data }) {
  return (
    <div className="space-y-2">
      <p className="text-label leading-relaxed text-muted-foreground">
        先按覆盖榜单数（3/3
        优先），再按各榜百分位均值排序。同一模型在不同榜的档位或构建可能不同，各榜分别取最佳名次。
      </p>
      <div className="relative overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12">位次</TableHead>
              <TableHead>模型</TableHead>
              <TableHead className="w-16">覆盖</TableHead>
              <TableHead className="w-24">AA 智能</TableHead>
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
  const [selected, setSelected] = React.useState<Data['aa'][number] | null>(null)
  return (
    <div className="space-y-2">
      <p className="text-label leading-relaxed text-muted-foreground">
        Artificial Analysis Intelligence Index
        v5.0.2。这里只放关键指标；点每行“详情”可看上下文、价格、速度、单任务成本和全部单项评测。同一模型家族取智能指数最高的一档。
      </p>
      <div className="relative overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12">位次</TableHead>
              <TableHead>模型</TableHead>
              <TableHead className="w-20">智能</TableHead>
              <TableHead className="w-20">通识</TableHead>
              <TableHead className="w-24">速度 / 首字</TableHead>
              <TableHead className="w-24">上下文</TableHead>
              <TableHead className="w-28">价格 $/M</TableHead>
              <TableHead className="w-14">详情</TableHead>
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
                  <SourceValue value={formatSigned(r.omniscience)} sub="通识指数" />
                </TableCell>
                <TableCell>
                  <SourceValue
                    value={r.outputSpeed ? `${r.outputSpeed.toFixed(1)} tok/s` : null}
                    sub={r.ttft ? `首字 ${formatSeconds(r.ttft)}` : undefined}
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
                    详情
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
            <DialogTitle>{selected?.model ?? '模型详情'}</DialogTitle>
            <DialogDescription>
              {selected?.vendor ?? ''} · Artificial Analysis 官方数据
              {selected?.release ? ` · ${selected.release}` : ''}
            </DialogDescription>
          </DialogHeader>
          {selected ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 min-[640px]:grid-cols-4">
                <DetailMetric label="智能指数" value={selected.score.toFixed(1)} />
                <DetailMetric label="通识指数" value={formatSigned(selected.omniscience)} />
                <DetailMetric
                  label="输出速度"
                  value={selected.outputSpeed ? `${selected.outputSpeed.toFixed(1)} tok/s` : null}
                />
                <DetailMetric label="首 token" value={formatSeconds(selected.ttft)} />
                <DetailMetric label="首答案 token" value={formatSeconds(selected.ttfa)} />
                <DetailMetric label="上下文" value={formatContext(selected.contextWindow)} />
                <DetailMetric label="输入价格 / M" value={formatPrice(selected.inputPrice)} />
                <DetailMetric label="输出价格 / M" value={formatPrice(selected.outputPrice)} />
                <DetailMetric label="缓存命中 / M" value={formatPrice(selected.cacheHitPrice)} />
                <DetailMetric label="缓存写入 / M" value={formatPrice(selected.cacheWritePrice)} />
                <DetailMetric label="单任务成本" value={formatPrice(selected.costPerTask)} />
                <DetailMetric label="单任务耗时" value={formatDuration(selected.timePerTask)} />
                <DetailMetric label="参数档位" value={selected.paramClass ?? null} />
                <DetailMetric label="价格档位" value={selected.priceClass ?? null} />
              </div>

              <div>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <h3 className="text-label font-semibold">全部单项评测</h3>
                  <span className="text-badge text-muted-foreground">
                    百分比项为 0-100，Elo 等原始分原样展示；不是本站自建分
                  </span>
                </div>
                {selected.benchmarks?.length ? (
                  <div className="grid grid-cols-1 gap-1.5 min-[640px]:grid-cols-2">
                    {selected.benchmarks.map((b) => (
                      <Tooltip key={b.key} content={b.key}>
                        <div className="flex items-center justify-between gap-2 rounded bg-muted/20 px-2 py-1.5">
                          <span className="truncate text-caption text-muted-foreground">
                            {b.label}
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
                  <p className="text-caption text-muted-foreground">该模型没有公开单项评测分。</p>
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
  const categories =
    data.lmarena.categories && data.lmarena.categories.length > 0
      ? data.lmarena.categories
      : [
          {
            id: 'overall',
            label: '全球总榜',
            count: data.lmarena.overallCount,
            votes: data.lmarena.overallVotes,
            rows: data.lmarena.overall,
          },
          {
            id: 'chinese',
            label: '中文榜',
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
          aria-label="LMArena 分类榜"
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}（{c.count}）
            </option>
          ))}
        </NativeSelect>
        <span className="text-caption text-muted-foreground">
          {active?.count ?? 0} 个模型 · {formatVotes(active?.votes ?? 0)} 票 · 官方全量{' '}
          {active?.count ?? 0} 行，已载入 {rows.length} 行，已显示 {shown.length}
        </span>
      </div>
      <p className="text-label leading-relaxed text-muted-foreground">
        LMArena Text Arena 官方数据集，覆盖总榜、中文、编程、数学、创意写作、行业等全部分类。Elo
        来自盲测两两对比的人类偏好，不是正确率；所有分类均保留全量模型，页面按需加载，不截前 50。
      </p>
      <div className="relative overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12">位次</TableHead>
              <TableHead>模型</TableHead>
              <TableHead className="w-24">Arena 分</TableHead>
              <TableHead className="w-28">95% CI</TableHead>
              <TableHead className="w-20">票数</TableHead>
              <TableHead className="w-16">方差</TableHead>
              <TableHead className="w-16">许可</TableHead>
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
                  {r.license === 'Proprietary' ? '闭源' : r.license === 'Unknown' ? '—' : '开源'}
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
          加载更多（已显示 {shown.length} / {rows.length}）
        </Button>
      ) : null}
    </div>
  )
}

export function OpenRouterTable({ data }: { data: Data }) {
  return (
    <div className="space-y-2">
      <p className="text-label leading-relaxed text-muted-foreground">
        OpenRouter 官方公开日榜，全部可用日期 tokens
        累计。这是真实调用量，不代表模型能力；同一模型不同构建分开统计。官方 CSV
        只有日期、模型、名次、tokens、占比五列，没有价格、上下文或参数量，这里不补假数据。
      </p>
      <div className="relative overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12">位次</TableHead>
              <TableHead>模型</TableHead>
              <TableHead className="w-24">累计 tokens</TableHead>
              <TableHead className="w-20">占比</TableHead>
              <TableHead className="w-32">构建 / 计费</TableHead>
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
                  {r.build ?? '—'} · {r.free ? '免费' : '付费'}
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
  if (value === null || value === undefined || value === '') {
    return <span className="text-muted-foreground">—</span>
  }
  if (kind === 'bool') {
    return <span className="text-caption text-muted-foreground">{value ? '是' : '否'}</span>
  }
  if (typeof value === 'string') {
    return <span className="font-[weight:inherit] text-label text-muted-foreground">{value}</span>
  }
  if (typeof value === 'boolean') {
    return <span className="text-caption text-muted-foreground">{value ? '是' : '否'}</span>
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
        新增平台快照尚未就绪；接口恢复后会自动出现。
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
          aria-label="更多分榜选择"
        >
          {boards.map((board) => (
            <option key={board.id} value={board.id}>
              {board.shortName}（{board.boardSize}）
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
          {active.live ? '官方接口刷新' : '官方页面快照'}
        </span>
        <span className="text-caption text-muted-foreground">
          数据日 {active.asOf || '—'} · 全量 {active.rows.length} 行
        </span>
        <a
          href={active.url}
          target="_blank"
          rel="noreferrer"
          className="ml-auto inline-flex items-center gap-1 text-caption text-muted-foreground hover:text-foreground"
        >
          官方原榜 <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <p className="text-label leading-relaxed text-muted-foreground">{active.description}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setVisible(50)
          }}
          placeholder="搜模型或厂商"
          className="font-[weight:inherit] h-7 w-44 rounded-md border border-line-container bg-card px-2 text-label text-foreground outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-line-focus"
        />
        <span className="text-caption text-muted-foreground">
          {rows.length === active.rows.length
            ? `共 ${active.rows.length} 行，全部来自官方源`
            : `匹配 ${rows.length} / ${active.rows.length} 行`}
        </span>
      </div>
      <div className="relative overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="sticky left-0 z-10 w-12 bg-card">位次</TableHead>
              <TableHead className="sticky left-12 z-10 min-w-52 bg-card">模型</TableHead>
              {active.columns.map((column) => (
                <TableHead key={column.key} className="whitespace-nowrap">
                  {column.label}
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
        <p className="font-[weight:inherit] text-label text-muted-foreground">没有匹配的模型。</p>
      ) : null}
      {visible < rows.length ? (
        <Button
          variant="outline"
          type="button"
          onClick={() => setVisible((value) => value + 100)}
          className="font-[weight:inherit] rounded-md border border-line-container px-2.5 py-1.5 text-label text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          加载更多（已显示 {visible} / {rows.length}）
        </Button>
      ) : null}
      <p className="text-badge leading-relaxed text-muted-foreground">{active.note}</p>
      {active.dataset ? (
        <a
          href={active.dataset}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-badge text-muted-foreground hover:text-foreground"
        >
          官方数据集/接口 <ExternalLink className="h-3 w-3" />
        </a>
      ) : null}
    </div>
  )
}

export function SourcesFooter({ data }: { data: Data }) {
  // 2026-12-06:来源卡已经链到官方榜单页,底部不再重复同一 href 的“榜单”链;
  // 只保留真正指向数据集的第二入口,消除同页同一地址出现两次。
  const datasetSources = data.sources.filter((s) => Boolean(s.dataset))
  return (
    <div className="rounded-lg bg-muted/20 p-3">
      <div className="flex items-center gap-1.5 text-label font-semibold">
        <Info className="h-3.5 w-3.5" />
        <span>数据来源与口径</span>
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
              <span className="truncate text-label font-medium">{s.name}</span>
              <ArrowUpRight className="h-3 w-3 shrink-0 text-muted-foreground group-hover:text-foreground" />
            </div>
            <div className="mt-0.5 truncate text-badge text-muted-foreground">{s.metric}</div>
            <div className="mt-1 text-badge tabular-nums text-muted-foreground">数据 {s.asOf}</div>
          </a>
        ))}
      </div>
      <p className="mt-2 text-caption leading-relaxed text-muted-foreground">{data.methodology}</p>
      <p className="mt-1 text-caption leading-relaxed text-muted-foreground">
        服务端每 6 小时自动从 AA、LMArena、OpenRouter、HELM、SuperCLUE、LiveBench、SWE-bench、Epoch
        官方源刷新一次快照；OpenCompass
        为官方页面快照并明确标注；页面每次打开读取最新快照，不依赖重新构建。最近成功刷新{' '}
        {data.refresh.lastSuccessAt.slice(0, 16).replace('T', ' ')} UTC。
      </p>
      <p className="mt-1 text-caption leading-relaxed text-muted-foreground">
        所有数据直接来自上述平台的官方页面或公开数据集；本页不做自建评测，也不生成新的能力分。各榜排名口径不同，不能把一个分数直接当成另一个榜单的分数。OpenRouter
        数据按 CC BY 4.0 署名。
      </p>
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
              {s.name} 数据集
            </a>
          ))}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
