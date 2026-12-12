// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 定价管控台(2026-11-13 立)。运营内部页面,只给管理员用,因此文案走中文常量(不占多语言包)。
// 后端:/api/admin/ai-pricing/*(model-pricing-admin.ts + model-price-resolver.ts)
// 设计目标:让"还有多少模型没价 / 哪些价是猜的 / 谁改过价"一屏可见、一键可改、全程可追溯。

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  Wallet,
  XCircle,
} from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { useConfirm } from '@/hooks/use-confirm'
import { Button, Card, CardContent, CardHeader, CardTitle, SelectableChip } from '@ihui/ui-react'

const BASE = '/api/admin/ai-pricing'

import { type Overview, type ProfitReport, type UnpricedAlertReport, type ChannelCostReport, type MissingCostQuarantineResult, type PointHoldHealth, type Item, type AuditRow, fmt, tierLabel, fmtYuan, fmtPct, StatCard } from './pricing-shared'
import { ChannelCostCard, HoldHealthCard, ProfitCard, UnpricedAlertsCard } from './components/pricing-cards'

export default function PricingConsolePage() {
  const qc = useQueryClient()
  // 2026-11-28:window.confirm → 项目标准 useConfirm(§4 禁原生提示窗;scope-card 同型)
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [q, setQ] = React.useState('')
  const [provider, setProvider] = React.useState('')
  const [onlyProblems, setOnlyProblems] = React.useState(true)
  const [notice, setNotice] = React.useState<string | null>(null)
  const [editingId, setEditingId] = React.useState<number | null>(null)
  const [editIn, setEditIn] = React.useState('')
  const [editOut, setEditOut] = React.useState('')
  const [auditModel, setAuditModel] = React.useState<string | null>(null)
  const [profitDays, setProfitDays] = React.useState(30)
  const [profitGroupBy, setProfitGroupBy] = React.useState<'model' | 'provider'>('model')
  const [channelGroupBy, setChannelGroupBy] = React.useState<'provider' | 'keypool'>('provider')

  const profitRange = React.useCallback((days: number) => {
    const to = new Date()
    const from = new Date(to.getTime() - (days - 1) * 86400_000)
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return `from=${fmt(from)}&to=${fmt(to)}`
  }, [])

  const overview = useQuery({
    queryKey: ['pricing-overview'],
    queryFn: async () => {
      const r = await fetchApi<Overview>(`${BASE}/overview`)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    refetchInterval: 60_000,
  })

  const holdHealth = useQuery({
    queryKey: ['pricing-point-holds'],
    queryFn: async () => {
      const r = await fetchApi<PointHoldHealth>(`${BASE}/point-holds`)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    refetchInterval: 60_000,
  })

  const list = useQuery({
    queryKey: ['pricing-models', q, provider, onlyProblems],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (q) params.set('q', q)
      if (provider) params.set('providerCode', provider)
      if (onlyProblems) params.set('onlyProblems', 'true')
      params.set('limit', '200')
      const r = await fetchApi<{ items: Item[]; total: number }>(
        `${BASE}/models?${params.toString()}`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const audits = useQuery({
    queryKey: ['pricing-audits', auditModel],
    enabled: !!auditModel,
    queryFn: async () => {
      const r = await fetchApi<{ items: AuditRow[]; total: number }>(
        `${BASE}/audits?modelId=${encodeURIComponent(auditModel!)}&limit=30`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const profit = useQuery({
    queryKey: ['pricing-profit', profitDays],
    queryFn: async () => {
      const r = await fetchApi<ProfitReport>(
        `${BASE}/profit?groupBy=day&${profitRange(profitDays)}`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    refetchInterval: 60_000,
  })

  const profitModels = useQuery({
    queryKey: ['pricing-profit-groups', profitDays, profitGroupBy],
    queryFn: async () => {
      const r = await fetchApi<ProfitReport>(
        `${BASE}/profit?groupBy=${profitGroupBy}&limit=10&${profitRange(profitDays)}`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    refetchInterval: 60_000,
  })

  const unpricedAlerts = useQuery({
    queryKey: ['pricing-unpriced-alerts'],
    queryFn: async () => {
      const r = await fetchApi<UnpricedAlertReport>(`${BASE}/unpriced-alerts?days=30`)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    refetchInterval: 120_000,
  })

  const channelCost = useQuery({
    queryKey: ['pricing-channel-cost', profitDays, channelGroupBy],
    queryFn: async () => {
      const r = await fetchApi<ChannelCostReport>(
        `${BASE}/channel-cost?groupBy=${channelGroupBy}&${profitRange(profitDays)}`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    refetchInterval: 60_000,
  })

  const syncConfigPrices = useMutation({
    mutationFn: async () => {
      const r = await fetchApi<{ scanned: number; updated: number; skipped: number }>(
        `${BASE}/sync-config-prices`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        },
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) => {
      setNotice(`配置价同步:零价 ${d.scanned} 行,回填 ${d.updated} 行,仍无价 ${d.skipped} 行`)
      void qc.invalidateQueries({ queryKey: ['pricing-unpriced-alerts'] })
      void qc.invalidateQueries({ queryKey: ['pricing-profit'] })
      void qc.invalidateQueries({ queryKey: ['pricing-profit-groups'] })
      void qc.invalidateQueries({ queryKey: ['pricing-channel-cost'] })
    },
    onError: (e: Error) => setNotice(`配置价同步失败:${e.message}`),
  })

  const backfillCosts = useMutation({
    mutationFn: async () => {
      const r = await fetchApi<{
        scanned: number
        updated: number
        skipped: number
        bySource: { metadata: number; catalog: number }
      }>(`${BASE}/backfill-cost`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) => {
      setNotice(
        `模型成本回填:待补 ${d.scanned} 行,回填 ${d.updated} 行` +
          `(历史留痕 ${d.bySource?.metadata ?? 0}/公示价 ${d.bySource?.catalog ?? 0})` +
          `,仍缺成本 ${d.skipped} 行(继续 fail-closed)`,
      )
      void qc.invalidateQueries({ queryKey: ['pricing-overview'] })
      void qc.invalidateQueries({ queryKey: ['pricing-models'] })
      void qc.invalidateQueries({ queryKey: ['pricing-unpriced-alerts'] })
      void qc.invalidateQueries({ queryKey: ['pricing-profit'] })
    },
    onError: (e: Error) => setNotice(`模型成本回填失败:${e.message}`),
  })

  const cleanupHolds = useMutation({
    mutationFn: async () => {
      const r = await fetchApi<{ expired: number; releasedPoints: number; deleted: number }>(
        `${BASE}/point-holds/cleanup`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        },
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) => {
      setNotice(
        `冻结回收:过期 ${d.expired} 笔,回退 ${d.releasedPoints} 积分,清理历史 ${d.deleted} 行`,
      )
      void qc.invalidateQueries({ queryKey: ['pricing-point-holds'] })
    },
    onError: (e: Error) => setNotice(`冻结回收失败:${e.message}`),
  })

  const backfillCalls = useMutation({
    mutationFn: async () => {
      const r = await fetchApi<{
        scanned: number
        updated: number
        byBasis: { actual: number; derived: number; byok: number; cacheHit: number }
        skipped: number
      }>(`${BASE}/backfill-call-cost`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) => {
      setNotice(
        `历史调用成本补数:待补 ${d.scanned} 条,写入 ${d.updated} 条` +
          `(真实成本 ${d.byBasis.actual}/反推 ${d.byBasis.derived}/BYOK ${d.byBasis.byok}/缓存 ${d.byBasis.cacheHit})` +
          `,缺模型成本跳过 ${d.skipped} 条`,
      )
      void qc.invalidateQueries({ queryKey: ['pricing-profit'] })
      void qc.invalidateQueries({ queryKey: ['pricing-profit-groups'] })
      void qc.invalidateQueries({ queryKey: ['pricing-channel-cost'] })
    },
    onError: (e: Error) => setNotice(`历史调用成本补数失败:${e.message}`),
  })

  const sweep = useMutation({
    mutationFn: async () => {
      const r = await fetchApi<{ scanned: number; resolved: number; unresolved: string[] }>(
        `${BASE}/sweep`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dryRun: false }),
        },
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) => {
      setNotice(
        `巡检完成:扫描 ${d.scanned} 个,补价 ${d.resolved} 个,无法定价 ${d.unresolved.length} 个`,
      )
      void qc.invalidateQueries({ queryKey: ['pricing-models'] })
      void qc.invalidateQueries({ queryKey: ['pricing-overview'] })
    },
    onError: (e: Error) => setNotice(`巡检失败:${e.message}`),
  })

  const quarantineMissingCosts = useMutation({
    mutationFn: async () => {
      const preview = await fetchApi<MissingCostQuarantineResult>(
        `${BASE}/missing-costs/quarantine`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dryRun: true }),
        },
      )
      if (!preview.success) throw new Error(preview.error)
      const p = preview.data
      const confirmed = await confirm({
        title: '下架缺成本模型',
        description: `缺成本模型 ${p.distinctModels} 个：将下架非聊天/free ${p.disabled} 个，取消公开 ${p.unpublished} 个，剩余待补价聊天模型 ${p.pendingPricingChat} 个。确认执行？`,
        variant: 'destructive',
      })
      if (!confirmed) return null
      const applied = await fetchApi<MissingCostQuarantineResult>(
        `${BASE}/missing-costs/quarantine`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dryRun: false }),
        },
      )
      if (!applied.success) throw new Error(applied.error)
      return applied.data
    },
    onSuccess: (d) => {
      if (!d) {
        setNotice('已取消：未写库')
        return
      }
      setNotice(
        `隔离完成：下架 ${d.disabled} 个，取消公开 ${d.unpublished} 个，仍公开的缺价模型 ${d.publicAfter} 个`,
      )
      void qc.invalidateQueries({ queryKey: ['pricing-models'] })
      void qc.invalidateQueries({ queryKey: ['pricing-overview'] })
    },
    onError: (e: Error) => setNotice(`隔离失败：${e.message}`),
  })

  const syncCatalog = useMutation({
    mutationFn: async () => {
      const r = await fetchApi<{ scanned: number; inserted: number; existing: number }>(
        `${BASE}/sync-catalog`,
        { method: 'POST' },
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) =>
      setNotice(`公示表同步:源 ${d.scanned} 条,新增 ${d.inserted} 条,已存在 ${d.existing} 条`),
    onError: (e: Error) => setNotice(`公示表同步失败:${e.message}`),
  })

  const save = useMutation({
    mutationFn: async (item: Item) => {
      const r = await fetchApi<{ ok: boolean }>(`${BASE}/models/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          configId: item.configId,
          modelId: item.modelId,
          inputPer1k: Number(editIn),
          outputPer1k: Number(editOut),
          note: '管控台内联改价',
        }),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      setNotice('改价成功(已写计费表 + 配置表 + 审计)')
      setEditingId(null)
      void qc.invalidateQueries({ queryKey: ['pricing-models'] })
      void qc.invalidateQueries({ queryKey: ['pricing-overview'] })
    },
    onError: (e: Error) => setNotice(`改价失败:${e.message}`),
  })

  const ov = overview.data
  const items = list.data?.items ?? []

  return (
    <div className="space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold">定价管控台</h1>
          <p className="font-[weight:inherit] text-label text-muted-foreground">
            价格单位:分/千 token(括号内为 元/百万 token)。零价 = 白送,兜底 = 猜价待复核。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/ai-pricing"
            className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-label hover:bg-muted"
          >
            <Coins className="size-3" />
            全量价目维护
          </Link>
          <Button variant="outline"
            type="button"
            onClick={() => backfillCosts.mutate()}
            disabled={backfillCosts.isPending}
            className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-label hover:bg-muted disabled:opacity-50"
          >
            {backfillCosts.isPending ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <Coins className="size-3" />
            )}
            回填缺成本
          </Button>
          <Button variant="outline"
            type="button"
            onClick={() => quarantineMissingCosts.mutate()}
            disabled={quarantineMissingCosts.isPending}
            className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-label hover:bg-muted disabled:opacity-50"
          >
            {quarantineMissingCosts.isPending ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <AlertTriangle className="size-3" />
            )}
            隔离缺价
          </Button>
          <Button variant="outline"
            type="button"
            onClick={() => sweep.mutate()}
            disabled={sweep.isPending}
            className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-label hover:bg-muted disabled:opacity-50"
          >
            {sweep.isPending ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <RefreshCw className="size-3" />
            )}
            巡检零价
          </Button>
          <Button variant="outline"
            type="button"
            onClick={() => cleanupHolds.mutate()}
            disabled={cleanupHolds.isPending}
            className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-label hover:bg-muted disabled:opacity-50"
          >
            {cleanupHolds.isPending ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <Wallet className="size-3" />
            )}
            回收冻结
          </Button>
          <Button variant="outline"
            type="button"
            onClick={() => syncCatalog.mutate()}
            disabled={syncCatalog.isPending}
            className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-label hover:bg-muted disabled:opacity-50"
          >
            {syncCatalog.isPending ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <CheckCircle2 className="size-3" />
            )}
            同步公示表
          </Button>
        </div>
      </div>

      {notice ? (
        <div className="font-[weight:inherit] rounded-md border border-border bg-muted/40 px-3 py-2 text-label">
          {notice}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard
          icon={<Coins className="size-5" />}
          label="上架模型"
          value={ov?.enabledModels ?? '—'}
          hint={`全量 ${ov?.totalModels ?? '—'}`}
          tone="ok"
        />
        <StatCard
          icon={
            ov && ov.zeroPriced > 0 ? (
              <XCircle className="size-5" />
            ) : (
              <ShieldCheck className="size-5" />
            )
          }
          label="零价白送"
          value={ov?.zeroPriced ?? '—'}
          hint="必须为 0"
          tone={ov && ov.zeroPriced > 0 ? 'bad' : 'ok'}
        />
        <StatCard
          icon={<AlertTriangle className="size-5" />}
          label="兜底猜价"
          value={ov?.fallbackPriced ?? '—'}
          hint="渠道/全局中位,建议复核"
          tone={ov && ov.fallbackPriced > 0 ? 'warn' : 'ok'}
        />
        <StatCard
          icon={<AlertTriangle className="size-5" />}
          label="无来源留痕"
          value={ov?.untraced ?? '—'}
          hint="历史数据,改价后自动补"
          tone={ov && ov.untraced > 0 ? 'warn' : 'ok'}
        />
        <StatCard
          icon={<CheckCircle2 className="size-5" />}
          label="已可追溯"
          value={Object.entries(ov?.byTier ?? {})
            .filter(([k]) => k !== 'untraced')
            .reduce((a, [, v]) => a + v, 0)}
          hint={Object.entries(ov?.byTier ?? {})
            .map(([k, v]) => `${tierLabel[k] ?? k}:${v}`)
            .join(' · ')}
          tone="ok"
        />
      </div>

            <HoldHealthCard holdHealth={holdHealth} />

      <UnpricedAlertsCard unpricedAlerts={unpricedAlerts} />

      <ProfitCard
        profit={profit}
        profitModels={profitModels}
        profitDays={profitDays}
        setProfitDays={setProfitDays}
        profitGroupBy={profitGroupBy}
        setProfitGroupBy={setProfitGroupBy}
      />

      <ChannelCostCard
        channelCost={channelCost}
        channelGroupBy={channelGroupBy}
        setChannelGroupBy={setChannelGroupBy}
        backfillCalls={backfillCalls}
        syncConfigPrices={syncConfigPrices}
      />

<Card>
        <CardHeader className="pb-2">
          <CardTitle className="font-[weight:inherit] text-body">模型价目（快速修价）</CardTitle>
          <p className="font-[weight:inherit] text-label text-muted-foreground">
            这里只内联改 token 输入/输出单价；新增模型、按次/按张/按视频计费走「全量价目维护」。
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="搜模型名"
                className="font-[weight:inherit] h-8 w-56 rounded-md border border-input bg-transparent pl-7 pr-2 text-label"
              />
            </div>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="font-[weight:inherit] h-8 rounded-md border border-input bg-transparent px-2 text-label"
            >
              <option value="">全部渠道</option>
              {(ov?.byProvider ?? []).map((p) => (
                <option key={p.providerCode} value={p.providerCode}>
                  {p.providerCode}({p.zero}零/{p.total})
                </option>
              ))}
            </select>
            <label className="font-[weight:inherit] inline-flex items-center gap-1 text-label">
              <input
                type="checkbox"
                checked={onlyProblems}
                onChange={(e) => setOnlyProblems(e.target.checked)}
              />
              只看问题行
            </label>
            <span className="font-[weight:inherit] text-label text-muted-foreground">
              共 {list.data?.total ?? 0} 行{onlyProblems ? '(仅问题)' : ''}
            </span>
          </div>

          {list.isLoading ? (
            <div className="font-[weight:inherit] flex items-center gap-2 py-8 text-body text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> 加载中…
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="font-[weight:inherit] w-full text-label">
                <thead className="text-left text-muted-foreground">
                  <tr className="even:bg-muted/30">
                    <th className="py-2 pr-2">模型</th>
                    <th className="py-2 pr-2">渠道</th>
                    <th className="py-2 pr-2 text-right">输入</th>
                    <th className="py-2 pr-2 text-right">输出</th>
                    <th className="py-2 pr-2">档位</th>
                    <th className="py-2 pr-2">状态</th>
                    <th className="py-2 pr-2 text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((m) => {
                    const editing = editingId === m.id
                    return (
                      <tr key={`${m.configId}:${m.id}`} className="align-top even:bg-muted/30">
                        <td className="max-w-[240px] py-2 pr-2">
                          <div className="truncate font-medium" title={m.modelId}>
                            {m.displayName || m.modelId}
                          </div>
                          <div className="truncate text-size-badge text-muted-foreground/70">
                            {m.modelId}
                          </div>
                        </td>
                        <td className="py-2 pr-2">{m.providerCode}</td>
                        <td className="py-2 pr-2 text-right tabular-nums">
                          {editing ? (
                            <input
                              value={editIn}
                              onChange={(e) => setEditIn(e.target.value)}
                              className="h-7 w-24 rounded-md border border-input bg-transparent px-1 text-right"
                            />
                          ) : (
                            <>
                              {fmt(m.inputPricePer1k)}
                              <span className="block text-size-badge text-muted-foreground/70">
                                ¥{fmt(m.inputPerMillion)}/M
                              </span>
                            </>
                          )}
                        </td>
                        <td className="py-2 pr-2 text-right tabular-nums">
                          {editing ? (
                            <input
                              value={editOut}
                              onChange={(e) => setEditOut(e.target.value)}
                              className="h-7 w-24 rounded-md border border-input bg-transparent px-1 text-right"
                            />
                          ) : (
                            <>
                              {fmt(m.outputPricePer1k)}
                              <span className="block text-size-badge text-muted-foreground/70">
                                ¥{fmt(m.outputPerMillion)}/M
                              </span>
                            </>
                          )}
                        </td>
                        <td className="py-2 pr-2">
                          <span
                            className={
                              m.tier === 'global-fallback' || m.tier === 'provider-fallback'
                                ? 'text-amber-600 dark:text-amber-500'
                                : 'text-muted-foreground'
                            }
                          >
                            {m.tier ? (tierLabel[m.tier] ?? m.tier) : '未标注'}
                          </span>
                        </td>
                        <td className="py-2 pr-2">
                          {m.isZeroPriced ? (
                            <span className="text-red-600 dark:text-red-400">零价</span>
                          ) : m.enabled ? (
                            <span className="text-emerald-600 dark:text-emerald-400">已上架</span>
                          ) : (
                            <span className="text-muted-foreground">已下架</span>
                          )}
                        </td>
                        <td className="py-2 pr-2 text-right">
                          {editing ? (
                            <span className="flex justify-end gap-1">
                              <Button variant="outline"
                                type="button"
                                onClick={() => save.mutate(m)}
                                disabled={save.isPending}
                                className="rounded-md border border-border px-2 py-0.5 hover:bg-muted"
                              >
                                保存
                              </Button>
                              <Button variant="outline"
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="rounded-md border border-border px-2 py-0.5 hover:bg-muted"
                              >
                                取消
                              </Button>
                            </span>
                          ) : (
                            <span className="flex justify-end gap-1">
                              <Button variant="outline"
                                type="button"
                                onClick={() => {
                                  setEditingId(m.id)
                                  setEditIn(String(m.inputPricePer1k))
                                  setEditOut(String(m.outputPricePer1k))
                                }}
                                className="rounded-md border border-border px-2 py-0.5 hover:bg-muted"
                              >
                                改价
                              </Button>
                              <Button variant="outline"
                                type="button"
                                onClick={() => setAuditModel(m.modelId)}
                                className="rounded-md border border-border px-2 py-0.5 hover:bg-muted"
                              >
                                历史
                              </Button>
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-muted-foreground">
                        {onlyProblems ? '没有问题行,全部模型都已定价且有来源' : '没有匹配的模型'}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {auditModel ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="font-[weight:inherit] text-body">
              调价历史 · {auditModel}
            </CardTitle>
            <Button variant="outline"
              type="button"
              onClick={() => setAuditModel(null)}
              className="font-[weight:inherit] rounded-md border border-border px-2 py-0.5 text-label hover:bg-muted"
            >
              关闭
            </Button>
          </CardHeader>
          <CardContent>
            {audits.isLoading ? (
              <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
                <Loader2 className="size-3 animate-spin" /> 加载中…
              </div>
            ) : (audits.data?.items.length ?? 0) === 0 ? (
              <div className="font-[weight:inherit] text-label text-muted-foreground">
                暂无调价记录(首次改价后开始记录)
              </div>
            ) : (
              <ul className="font-[weight:inherit] space-y-1 text-label">
                {audits.data!.items.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-2 py-1">
                    <span className="text-muted-foreground">
                      {new Date(a.created_at).toLocaleString('zh-CN')}
                    </span>
                    <span className="tabular-nums">
                      {a.old_input_per_1k ?? '—'}/{a.old_output_per_1k ?? '—'} →{' '}
                      {a.new_input_per_1k}/{a.new_output_per_1k}
                    </span>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-size-badge">
                      {a.change_source}
                    </span>
                    {a.change_tier ? (
                      <span className="text-size-badge text-muted-foreground">
                        {tierLabel[a.change_tier] ?? a.change_tier}
                      </span>
                    ) : null}
                    {a.note ? (
                      <span className="text-size-badge text-muted-foreground">{a.note}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}
      {/* useConfirm 的弹窗必须挂载到组件树中(参照 CheckpointRewindPanel),Dialog 走 portal */}
      <ConfirmDialogRenderer />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
