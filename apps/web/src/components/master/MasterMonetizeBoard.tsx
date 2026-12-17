// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 变现路径面板（2026-12-17 立，一人公司路线第三部）。
 *
 * 经营账本回答「花了多少、谁在产出」，扩编回答「怎么把人铺起来」，
 * 这一屏回答老板最关心的一句：**怎么把产出变成钱**。
 * 结构就是三步：① 手上有什么（在编员工 / 产物库 / 市场上架，三路真实接口各自独立）；
 * ② 让总管写变现方案（卖点、定价、发布文案、交付与收款步骤，只出方案不执行对外动作）；
 *    也可点「生成上架草案」直接出结构化草案卡（可复制、带上架前检查清单），
 *    「去上架页」会把名称/简介/价格/备注预填进 /agents/create（见 @/lib/listing-draft-prefill）。
 * ③ 去对应页面确认落地（产物库 / 智能体市场 / 内容发布 / 挣钱中心 / 分销）。
 *
 * 三条硬规矩：
 * 1. 三路数据各自成败：单独读不到就写「读不到」，绝不把读不到画成 0；
 * 2. 对外动作一个都不替用户按：此屏只盘点、出方案、给链接；
 * 3. 链接只指向真实存在的页面（/artifacts、/agents/my、/publish/new、/earnings、/distribution）。
 */

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Check,
  ChevronRight,
  Coins,
  Copy,
  FileText,
  Info,
  Loader2,
  RefreshCw,
  Sparkles,
  Store,
  Timer,
  Users,
  X,
} from 'lucide-react'

import { toast } from '@/components/common/Toaster'
import { useMasterLedger } from '@/hooks/use-master-ledger'
import {
  applyListingMetric,
  buildFollowupPrompt,
  buildMetricsPrompt,
  buildMonetizePrompt,
  draftPriceRangeText as priceRangeText,
  draftToText,
  EMPTY_LISTING_METRICS,
  marketCaption,
  metricsSummaryText,
  normalizeListingMetrics,
  parseArtifactSummary,
  parseMarketSummary,
  removeListingMetric,
  type ArtifactSummary,
  type DraftState,
  type ListingDraft,
  type ListingMetricsStore,
  type LoadState,
  type MarketSummary,
} from '@ihui/shared/master'
import { checkListingDraft, saveListingDraftPrefill } from '@/lib/listing-draft-prefill'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { cn } from '@/lib/utils'
import { Button, Input, TapTarget } from '@ihui/ui-react'
import { masterApi } from './master-api'

/** 落地入口：四条现成页面，文案写清「这条是干什么去的」，不堆空话。 */
interface LandingLink {
  href: string
  label: string
  caption: string
  icon: typeof Coins
}

function landingLinks(market: LoadState<MarketSummary>): LandingLink[] {
  const caption = marketCaption(market)
  return [
    { href: '/agents/my', label: '智能体市场 · 我的上架', caption, icon: Store },
    {
      href: '/publish/new',
      label: '内容发布',
      caption: '把写好的稿子与脚本发出去',
      icon: FileText,
    },
    { href: '/earnings', label: '挣钱中心', caption: '看分成、引流与转化', icon: Coins },
    { href: '/distribution', label: '分销推广', caption: '分享推广，拿佣金', icon: Sparkles },
  ]
}

export function MasterMonetizeBoard({
  onClose,
  className,
}: {
  onClose: () => void
  className?: string
}) {
  const router = useRouter()
  const ledger = useMasterLedger()
  const [reloadKey, setReloadKey] = React.useState(0)
  const [artifacts, setArtifacts] = React.useState<LoadState<ArtifactSummary>>({
    status: 'loading',
  })
  const [market, setMarket] = React.useState<LoadState<MarketSummary>>({ status: 'loading' })
  const [draftState, setDraftState] = React.useState<DraftState>({ status: 'idle' })
  // 老板在「最近交付物」里点的那一份（主推）；不点默认最近一份。
  const [pinIndex, setPinIndex] = React.useState<number | null>(null)
  // 上架后真实数据（老板手工记，跟着账号跨端走；不伪装成平台后台自动同步）。
  const [metrics, setMetrics] = React.useState<LoadState<ListingMetricsStore>>({
    status: 'loading',
  })
  const [metricName, setMetricName] = React.useState('')
  const [metricExposure, setMetricExposure] = React.useState('')
  const [metricInquiries, setMetricInquiries] = React.useState('')
  const [metricOrders, setMetricOrders] = React.useState('')
  const [metricRevenue, setMetricRevenue] = React.useState('')
  const [metricSaving, setMetricSaving] = React.useState(false)
  const [metricMsg, setMetricMsg] = React.useState<{
    tone: 'ok' | 'error'
    text: string
  } | null>(null)

  React.useEffect(() => {
    let alive = true
    setArtifacts({ status: 'loading' })
    setMarket({ status: 'loading' })
    setMetrics({ status: 'loading' })
    setMetricMsg(null)

    // 上架后真实数据：读不到就明确写读不到，不拿空 store 冒充「没记过」。
    masterApi<{ store?: unknown }>('/api/master/monetize-metrics')
      .then((res) => {
        if (!alive) return
        setMetrics({ status: 'ok', data: normalizeListingMetrics(res?.store) })
      })
      .catch(() => {
        if (alive) setMetrics({ status: 'error' })
      })

    // 产物库：取总数 + 最近几份的名字，既用来提醒「你手上已经有能卖的东西」，
    // 也原样附进递给总管的话术里（它工具面里没有「列我全部产物」这一项）。
    masterApi<{
      list?: Array<{ name?: unknown; kind?: unknown; created_at?: unknown }>
      total?: unknown
    }>('/api/artifacts?page=1&pageSize=6')
      .then((res) => {
        if (!alive) return
        setArtifacts({ status: 'ok', data: parseArtifactSummary(res) })
      })
      .catch(() => {
        if (alive) setArtifacts({ status: 'error' })
      })

    // 我的市场上架：数一数已上架与待审各几个，不把读不到当 0。
    masterApi<{ list?: Array<{ status?: unknown }> }>('/api/agents/my?page=1&pageSize=100')
      .then((res) => {
        if (!alive) return
        setMarket({ status: 'ok', data: parseMarketSummary(res) })
      })
      .catch(() => {
        if (alive) setMarket({ status: 'error' })
      })

    return () => {
      alive = false
    }
  }, [reloadKey])

  const refreshAll = React.useCallback(() => {
    setReloadKey((key) => key + 1)
    setDraftState({ status: 'idle' })
    setPinIndex(null)
    ledger.refresh()
  }, [ledger])

  const loading = artifacts.status === 'loading' || market.status === 'loading'

  const askMaster = React.useCallback(
    (text: string) => {
      useAiPanelStore.getState().openMaster()
      useMasterFollowupStore.getState().enqueue(text)
      toast.success('已递给总管', { description: '右下面板里它已经接上话了' })
      onClose()
    },
    [onClose],
  )

  const rosterReady = ledger.settled && ledger.roster !== null
  const rosterTotal = rosterReady ? (ledger.roster?.total ?? 0) : null
  const artifactItems = artifacts.status === 'ok' ? artifacts.data.items : []
  const focusIndex =
    artifactItems.length === 0
      ? -1
      : pinIndex !== null && pinIndex < artifactItems.length
        ? pinIndex
        : 0
  const focusName = focusIndex >= 0 ? (artifactItems[focusIndex]?.name ?? '') : ''
  const monetizePrompt = buildMonetizePrompt({
    artifacts,
    staffTotal: rosterTotal,
    market,
    focusName,
  })

  // 上架草案（2026-12-17）：把面板现读到的真实数字交给 /api/master/monetize-draft，
  // 模型只出文案与定价建议；没生成出来就明说，不拿半成品冒充草案。
  const generateDraft = React.useCallback(async () => {
    setDraftState({ status: 'loading' })
    const payload: Record<string, unknown> = {}
    if (artifacts.status === 'ok') {
      payload.artifacts = artifacts.data.items.slice(0, 6).map((item) => ({
        name: item.name,
        ...(item.kind ? { kind: item.kind } : {}),
      }))
      if (focusName) payload.focusName = focusName
    }
    if (rosterTotal !== null) payload.staffTotal = rosterTotal
    if (market.status === 'ok') {
      payload.published = market.data.published
      payload.pending = market.data.pending
    }
    try {
      const res = await masterApi<{ draft?: ListingDraft | null }>('/api/master/monetize-draft', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (res?.draft) setDraftState({ status: 'ok', data: res.draft })
      else setDraftState({ status: 'empty' })
    } catch {
      setDraftState({ status: 'error' })
    }
  }, [artifacts, focusName, market, rosterTotal])

  const copyDraft = React.useCallback(async (draft: ListingDraft) => {
    try {
      await navigator.clipboard.writeText(draftToText(draft))
      toast.success('已复制上架草案', { description: '去上架页粘贴到对应栏位就行' })
    } catch {
      toast.error('没复制上，请手动选中复制')
    }
  }, [])

  // 在售名称默认跟着当前主推/草案走；老板自己改过就不再覆盖。
  const [metricNameTouched, setMetricNameTouched] = React.useState(false)
  React.useEffect(() => {
    if (metricNameTouched || metricName.trim()) return
    const suggested = draftState.status === 'ok' ? draftState.data.title : focusName
    if (suggested) setMetricName(suggested)
  }, [draftState, focusName, metricName, metricNameTouched])

  const saveMetric = React.useCallback(async () => {
    if (metricSaving) return
    if (metrics.status !== 'ok') {
      setMetricMsg({
        tone: 'error',
        text:
          metrics.status === 'loading'
            ? '还在读取之前记的上架数据，稍等片刻再点保存。'
            : '上架数据暂时读不到：先点右上角刷新再记，免得把之前记的覆盖掉。',
      })
      return
    }
    const base = metrics.data
    const applied = applyListingMetric(base, {
      name: metricName,
      exposure: metricExposure,
      inquiries: metricInquiries,
      orders: metricOrders,
      revenueYuan: metricRevenue,
    })
    if (!applied.ok) {
      setMetricMsg({ tone: 'error', text: applied.error })
      return
    }
    setMetricSaving(true)
    setMetricMsg(null)
    try {
      const res = await masterApi<{ store?: unknown }>('/api/master/monetize-metrics', {
        method: 'PUT',
        body: JSON.stringify({ store: applied.store }),
      })
      setMetrics({ status: 'ok', data: normalizeListingMetrics(res?.store ?? applied.store) })
      setMetricMsg({ tone: 'ok', text: `已记下《${applied.entry.name}》这一笔真实数据` })
      toast.success('已记下这一笔', { description: '让总管分析时会带上这些真实数字' })
      setMetricExposure('')
      setMetricInquiries('')
      setMetricOrders('')
      setMetricRevenue('')
    } catch {
      setMetricMsg({ tone: 'error', text: '没保存上：网络或服务暂时连不上，稍后再点一次。' })
    } finally {
      setMetricSaving(false)
    }
  }, [
    metricSaving,
    metrics,
    metricName,
    metricExposure,
    metricInquiries,
    metricOrders,
    metricRevenue,
  ])

  const deleteMetric = React.useCallback(
    async (name: string) => {
      if (metrics.status !== 'ok') return
      const previous = metrics.data
      const next = removeListingMetric(previous, name)
      setMetrics({ status: 'ok', data: next })
      try {
        await masterApi('/api/master/monetize-metrics', {
          method: 'PUT',
          body: JSON.stringify({ store: next }),
        })
        toast.success('已删掉这条记录', { description: `《${name}》` })
      } catch {
        setMetrics({ status: 'ok', data: previous })
        setMetricMsg({ tone: 'error', text: '没删掉：网络或服务暂时连不上，稍后再试。' })
      }
    },
    [metrics],
  )
  const staffValue = rosterReady ? String(ledger.roster?.total ?? 0) : ledger.settled ? '—' : '…'
  const artifactValue =
    artifacts.status === 'ok'
      ? String(artifacts.data.total)
      : artifacts.status === 'loading'
        ? '…'
        : '—'
  const marketValue =
    market.status === 'ok' ? String(market.data.published) : market.status === 'loading' ? '…' : '—'

  const tiles = [
    {
      key: 'staff',
      label: '在编数字员工',
      icon: Users,
      tone: 'text-master-ink',
      bg: 'bg-master-soft',
      value: staffValue,
    },
    {
      key: 'artifacts',
      label: '已产出交付物',
      icon: FileText,
      tone: 'text-master-gold',
      bg: 'bg-master-gold-soft',
      value: artifactValue,
    },
    {
      key: 'market',
      label: '已上架智能体',
      icon: Store,
      tone: 'text-master-green',
      bg: 'bg-master-green-soft',
      value: marketValue,
    },
  ]

  const artifactNote =
    artifacts.status === 'ok'
      ? artifacts.data.total > 0
        ? artifacts.data.latestName
          ? `最近一份交付物：《${artifacts.data.latestName}》`
          : `产物库里有 ${artifacts.data.total} 份交付物`
        : '产物库还是空的：先让总管派一件能交付的活，再来这里挑去卖。'
      : artifacts.status === 'loading'
        ? '正在读产物库与上架记录…'
        : '产物库暂时读不到，这只是没读到，不代表没有。'
  const dataPartial = artifacts.status === 'error' || market.status === 'error'

  const links = landingLinks(market)
  const metricsReady = metrics.status === 'ok'
  const metricsStore = metricsReady ? metrics.data : EMPTY_LISTING_METRICS
  const metricItems = metricsReady ? metricsStore.items : []

  return (
    <div className={cn('flex h-full min-h-0 flex-col bg-master-surface', className)}>
      <div className="flex h-10 shrink-0 items-center justify-between px-3">
        <span className="inline-flex items-center gap-1.5 text-body font-medium">
          <Coins className="h-4 w-4 text-master-gold" aria-hidden />
          变现路径
          <span className="text-caption font-normal text-master-ink-subtle">
            盘点 → 方案 → 去落地
          </span>
        </span>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="2xs"
            onClick={refreshAll}
            aria-label="重新读产物与上架记录"
            className="gap-1 px-1.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
          >
            <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} aria-hidden />
            刷新
          </Button>
          <TapTarget
            type="button"
            onClick={onClose}
            aria-label="关闭变现路径"
            className="flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft"
          >
            <X className="h-4 w-4" aria-hidden />
          </TapTarget>
        </div>
      </div>

      <div className="grid shrink-0 grid-cols-3 gap-1.5 px-3 pb-1.5">
        {tiles.map((tile) => {
          const Icon = tile.icon
          return (
            <div
              key={tile.key}
              className={cn('flex flex-col items-start gap-0.5 rounded-lg px-2 py-1.5', tile.bg)}
            >
              <span className={cn('inline-flex items-center gap-1 text-size-caption', tile.tone)}>
                <Icon className="h-3 w-3" aria-hidden />
                {tile.label}
              </span>
              <span className={cn('text-base font-semibold tabular-nums', tile.tone)}>
                {tile.value}
              </span>
            </div>
          )
        })}
      </div>

      <div className="flex shrink-0 flex-col gap-0.5 px-3 pb-1.5">
        <span className="text-size-badge leading-4 text-master-ink-faint">
          数字来自在编花名册、产物库与市场上架记录，不估算。{artifactNote}
        </span>
        {dataPartial ? (
          <span className="text-size-badge leading-4 text-master-gold">
            有数据源暂时读不到 —— 这一格写的是「—」，不是 0。
          </span>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <ol className="space-y-2">
          <li className="rounded-lg border border-stroke-subtle bg-master-surface px-3 py-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-size-label font-medium text-master-ink">
                  ① 挑一份卖得动的产出
                </h3>
                <p className="mt-0.5 text-size-badge leading-4 text-master-ink-subtle">
                  方案、表格、页面都在产物库里；自用是工具，挂出去就是商品。
                  {artifactItems.length > 1
                    ? '点一份设为「主推」，草案就围绕它写；不点默认最近一份。'
                    : ''}
                </p>
              </div>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => router.push('/artifacts')}
                aria-label="打开产物库"
                className="shrink-0 gap-1 px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
              >
                打开产物库
                <ChevronRight className="h-3 w-3" aria-hidden />
              </Button>
            </div>
            {artifacts.status === 'ok' && artifactItems.length > 0 ? (
              <ul className="mt-1.5 space-y-1" aria-label="最近交付物">
                {artifactItems.map((item, index) => {
                  const focused = index === focusIndex
                  return (
                    <li key={`${item.name}-${index}`}>
                      <Button
                        variant="ghost"
                        size="2xs"
                        type="button"
                        onClick={() => setPinIndex(index)}
                        aria-pressed={focused}
                        aria-label={`设为主推产物：${item.name}`}
                        className={cn(
                          'w-full justify-between gap-2 rounded-md px-2 py-1 hover:bg-master-surface',
                          focused ? 'bg-master-surface' : 'bg-master-soft',
                        )}
                      >
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <FileText
                            className="h-3 w-3 shrink-0 text-master-ink-faint"
                            aria-hidden
                          />
                          <span className="truncate text-size-badge text-master-ink">
                            {item.name}
                          </span>
                          {focused ? (
                            <span className="inline-flex shrink-0 items-center rounded-md bg-master-green-soft px-1.5 py-0.5 text-size-badge leading-none text-master-green">
                              主推
                            </span>
                          ) : null}
                        </span>
                        <span className="shrink-0 text-size-badge tabular-nums text-master-ink-faint">
                          {item.createdAt ? item.createdAt.slice(0, 10) : ''}
                        </span>
                      </Button>
                    </li>
                  )
                })}
              </ul>
            ) : null}
          </li>

          <li className="rounded-lg border border-stroke-subtle bg-master-surface px-3 py-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-size-label font-medium text-master-ink">② 让总管写变现方案</h3>
                <p className="mt-0.5 text-size-badge leading-4 text-master-ink-subtle">
                  把产物、在编员工和账本数字一起交给总管：卖点、定价区间与依据、交付清单、发布文案、
                  收款与交付步骤，一次写全。
                </p>
                {focusName ? (
                  <p className="mt-0.5 text-size-badge leading-4 text-master-ink-faint">
                    当前主推：《{focusName}》—— 生成草案和递话都会带上这一份。
                  </p>
                ) : null}
              </div>
              <Button
                variant="ghost"
                size="xs"
                disabled={draftState.status === 'loading'}
                onClick={() => void generateDraft()}
                aria-label="一键生成上架草案"
                className="shrink-0 gap-1 px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
              >
                {draftState.status === 'loading' ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                ) : (
                  <Sparkles className="h-3 w-3" aria-hidden />
                )}
                {draftState.status === 'loading' ? '生成中…' : '生成上架草案'}
              </Button>
            </div>

            {draftState.status === 'empty' || draftState.status === 'error' ? (
              <p className="mt-1.5 text-size-badge leading-4 text-master-gold" role="status">
                {draftState.status === 'empty'
                  ? '这次没生成出可用的草案（模型可能正忙或超时），再点一次「生成上架草案」就行。'
                  : '草案没生成出来：网络或服务暂时连不上，稍后再点一次。'}
              </p>
            ) : null}

            {draftState.status === 'ok' ? (
              <div
                aria-label="上架草案"
                className="mt-2 rounded-md border border-stroke-subtle bg-master-soft px-2.5 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-size-badge text-master-ink-subtle">
                    上架草案（模型建议，上架前请核对）
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="2xs"
                      onClick={() => void copyDraft(draftState.data)}
                      aria-label="复制上架草案"
                      className="gap-1 px-1.5 text-size-caption text-master-ink-muted hover:bg-master-surface hover:text-master-ink"
                    >
                      <Copy className="h-3 w-3" aria-hidden />
                      复制草案
                    </Button>
                    <Link
                      href="/agents/create"
                      onClick={() => saveListingDraftPrefill(draftState.data)}
                      aria-label="带上草案去上架页"
                      className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-size-caption text-master-ink-muted transition hover:bg-master-surface hover:text-master-ink"
                    >
                      去上架页
                      <ChevronRight className="h-3 w-3" aria-hidden />
                    </Link>
                  </div>
                </div>
                <div className="mt-1.5 space-y-1 text-size-badge leading-4">
                  {draftState.data.title ? (
                    <p className="text-master-ink">
                      <span className="text-master-ink-faint">名称：</span>
                      {draftState.data.title}
                    </p>
                  ) : null}
                  {draftState.data.summary ? (
                    <p className="text-master-ink">
                      <span className="text-master-ink-faint">一句话简介：</span>
                      {draftState.data.summary}
                    </p>
                  ) : null}
                  {priceRangeText(draftState.data) || draftState.data.priceBasis ? (
                    <p className="text-master-ink">
                      {priceRangeText(draftState.data) ? (
                        <>
                          <span className="text-master-ink-faint">建议定价：</span>
                          <span className="tabular-nums">{priceRangeText(draftState.data)}</span>
                        </>
                      ) : null}
                      {draftState.data.priceBasis ? (
                        <>
                          {priceRangeText(draftState.data) ? ' · ' : null}
                          <span className="text-master-ink-subtle">
                            {draftState.data.priceBasis}
                          </span>
                        </>
                      ) : null}
                    </p>
                  ) : null}
                  {draftState.data.tags.length > 0 ? (
                    <p className="flex flex-wrap items-center gap-1 text-master-ink-subtle">
                      <span className="text-master-ink-faint">标签：</span>
                      {draftState.data.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center rounded-md bg-master-surface px-1.5 py-0.5 text-size-badge text-master-ink-muted"
                        >
                          {tag}
                        </span>
                      ))}
                    </p>
                  ) : null}
                  {draftState.data.copy ? (
                    <p className="text-master-ink">
                      <span className="text-master-ink-faint">发布文案：</span>
                      {draftState.data.copy}
                    </p>
                  ) : null}
                  {draftState.data.delivery.length > 0 ? (
                    <div className="text-master-ink">
                      <span className="text-master-ink-faint">交付清单：</span>
                      <ol className="mt-0.5 list-inside list-decimal space-y-0.5 text-master-ink-muted">
                        {draftState.data.delivery.map((item, index) => (
                          <li key={`${item}-${index}`}>{item}</li>
                        ))}
                      </ol>
                    </div>
                  ) : null}
                </div>
                <div
                  aria-label="上架前检查清单"
                  className="mt-2 rounded-md bg-master-surface px-2 py-1.5"
                >
                  <p className="text-size-badge font-medium text-master-ink-subtle">
                    上架前检查清单
                  </p>
                  <ul className="mt-1 space-y-0.5">
                    {checkListingDraft(draftState.data).map((item) => (
                      <li
                        key={item.key}
                        className="flex items-start gap-1 text-size-badge leading-4"
                      >
                        {item.ok ? (
                          <Check
                            className="mt-0.5 h-3 w-3 shrink-0 text-master-green"
                            aria-hidden
                          />
                        ) : (
                          <Info className="mt-0.5 h-3 w-3 shrink-0 text-master-gold" aria-hidden />
                        )}
                        <span className="min-w-0">
                          <span className={item.ok ? 'text-master-ink-muted' : 'text-master-gold'}>
                            {item.label}
                          </span>
                          {item.hint ? (
                            <span className="block text-master-ink-faint">建议：{item.hint}</span>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}
          </li>

          <li className="rounded-lg border border-stroke-subtle bg-master-surface px-3 py-2.5">
            <h3 className="text-size-label font-medium text-master-ink">③ 去对应页面确认落地</h3>
            <ul className="mt-1.5 space-y-1">
              {links.map((link) => {
                const Icon = link.icon
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-master-soft"
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 text-master-ink-muted" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-size-label text-master-ink">
                          {link.label}
                        </span>
                        <span className="block truncate text-size-badge leading-4 text-master-ink-faint">
                          {link.caption}
                        </span>
                      </span>
                      <ChevronRight
                        className="h-3 w-3 shrink-0 text-master-ink-faint"
                        aria-hidden
                      />
                    </Link>
                  </li>
                )
              })}
            </ul>
            <div className="mt-2 rounded-md bg-master-soft px-2 py-1.5">
              <p className="text-size-badge font-medium text-master-ink-subtle">
                上架之后：每天跟进，别挂上去就不管
              </p>
              <p className="mt-0.5 text-size-badge leading-4 text-master-ink-faint">
                让总管建一个每天 20:00 的定时提醒：复盘曝光、咨询、成交，并给当天 1 个改进动作。
              </p>
              <Button
                variant="ghost"
                size="2xs"
                type="button"
                onClick={() =>
                  askMaster(
                    buildFollowupPrompt(
                      draftState.status === 'ok' ? draftState.data.title : focusName,
                    ),
                  )
                }
                aria-label="让总管排上架后每天跟进提醒"
                className="mt-1 gap-1 px-1.5 text-size-caption text-master-ink-muted hover:bg-master-surface hover:text-master-ink"
              >
                <Timer className="h-3 w-3" aria-hidden />
                让总管排每天跟进提醒
              </Button>
            </div>
          </li>

          <li className="rounded-lg border border-stroke-subtle bg-master-surface px-3 py-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-size-label font-medium text-master-ink">
                  ④ 上架后记一笔真实数据
                </h3>
                <p className="mt-0.5 text-size-badge leading-4 text-master-ink-subtle">
                  曝光、咨询、成交、收入由你自己填，不连平台后台；记录跟着账号跨端保存，
                  总管分析时只读这些真数。
                </p>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <label className="col-span-2 text-size-badge text-master-ink-subtle">
                在售名称
                <Input
                  value={metricName}
                  onChange={(event) => {
                    setMetricName(event.target.value)
                    setMetricNameTouched(true)
                  }}
                  maxLength={120}
                  placeholder="例如：口播稿代写助手"
                  aria-label="在售名称"
                  className="mt-0.5 h-7 text-size-label"
                />
              </label>
              {[
                { label: '曝光量', value: metricExposure, set: setMetricExposure },
                { label: '咨询数', value: metricInquiries, set: setMetricInquiries },
                { label: '成交数', value: metricOrders, set: setMetricOrders },
                { label: '收入（元）', value: metricRevenue, set: setMetricRevenue },
              ].map((field) => (
                <label key={field.label} className="text-size-badge text-master-ink-subtle">
                  {field.label}
                  <Input
                    value={field.value}
                    onChange={(event) => field.set(event.target.value)}
                    inputMode="decimal"
                    placeholder="0"
                    aria-label={field.label}
                    className="mt-0.5 h-7 text-size-label tabular-nums"
                  />
                </label>
              ))}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Button
                variant="default"
                size="xs"
                type="button"
                disabled={metricSaving || metrics.status === 'loading'}
                onClick={() => void saveMetric()}
                aria-label="记下这笔上架真实数据"
                className="gap-1 px-2 text-size-caption"
              >
                {metricSaving ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                    保存中…
                  </>
                ) : (
                  '记下这笔真实数据'
                )}
              </Button>
              <span className="text-size-badge leading-4 text-master-ink-faint">
                同一名称再记一次会覆盖成最新一笔
              </span>
            </div>
            {metricMsg ? (
              <p
                role="status"
                className={cn(
                  'mt-1.5 text-size-badge leading-4',
                  metricMsg.tone === 'error' ? 'text-master-gold' : 'text-master-green',
                )}
              >
                {metricMsg.text}
              </p>
            ) : null}
            {metrics.status === 'error' ? (
              <p className="mt-1.5 text-size-badge leading-4 text-master-gold" role="status">
                上架数据暂时读不到 —— 这不是没记过；先点右上角刷新再试。
              </p>
            ) : null}
            {metricsReady ? (
              <div className="mt-2 rounded-md bg-master-soft px-2 py-1.5">
                <p className="text-size-badge leading-4 text-master-ink-subtle">
                  {metricsSummaryText(metrics.data)}
                </p>
                {metricItems.length > 0 ? (
                  <ul className="mt-1 space-y-1" aria-label="已记的上架真实数据">
                    {metricItems.map((item) => (
                      <li
                        key={item.name}
                        className="flex items-start justify-between gap-2 text-size-badge leading-4"
                      >
                        <span className="min-w-0 text-master-ink">
                          <span className="block truncate font-medium">《{item.name}》</span>
                          <span className="block tabular-nums text-master-ink-subtle">
                            {`曝光 ${item.exposure} · 咨询 ${item.inquiries} · 成交 ${item.orders} · 收入 ¥${item.revenueYuan}${item.recordedAt ? ` · ${item.recordedAt.slice(0, 10)}` : ''}`}
                          </span>
                        </span>
                        <Button
                          variant="ghost"
                          size="2xs"
                          type="button"
                          onClick={() => void deleteMetric(item.name)}
                          aria-label={`删掉《${item.name}》这条真实数据`}
                          className="shrink-0 px-1.5 text-size-badge text-master-ink-faint hover:text-master-ink"
                        >
                          删掉
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <Button
                  variant="ghost"
                  size="2xs"
                  type="button"
                  disabled={metricItems.length === 0}
                  onClick={() => askMaster(buildMetricsPrompt(metrics.data, focusName))}
                  aria-label="让总管按真实数据给下一步"
                  className="mt-1 gap-1 px-1.5 text-size-caption text-master-ink-muted hover:bg-master-surface hover:text-master-ink"
                >
                  <Sparkles className="h-3 w-3" aria-hidden />
                  让总管按真实数据给下一步
                </Button>
              </div>
            ) : null}
          </li>
        </ol>
      </div>

      <div className="shrink-0 bg-master-soft px-2 py-2">
        <Button
          variant="ghost"
          size="xs"
          onClick={() => askMaster(monetizePrompt)}
          className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
          aria-label="让总管根据产物与账本写变现方案"
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3 w-3" aria-hidden />
            让总管给我写变现方案（只出方案，不替我对外动作）
          </span>
          <ChevronRight className="h-3 w-3" aria-hidden />
        </Button>
        <p className="px-2 pt-1 text-size-badge leading-4 text-master-ink-faint">
          对外发送、上架、收款这些动作不会替你按下去 —— 方案出来，最后一步由你在对应页面确认。
        </p>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
