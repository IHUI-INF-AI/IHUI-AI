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
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import {
  checkListingDraft,
  draftPriceRangeText as priceRangeText,
  saveListingDraftPrefill,
} from '@/lib/listing-draft-prefill'
import { cn } from '@/lib/utils'
import { Button, TapTarget } from '@ihui/ui-react'
import { masterApi } from './master-api'

/** 递给总管的变现方案话术：要能落地、只出方案、不替他执行对外动作。 */
const MONETIZE_PROMPT_BASE =
  '帮我出变现方案：先读经营账本和我的产物，从最近做出来的东西和在编的智能体里挑 1 个最容易卖出去的，写清卖点、建议定价区间与依据、交付清单、发布文案，以及收款与交付步骤。只出方案，不要替我发送、上架或收款；涉及对外动作的地方告诉我该去哪个页面点什么。'

type LoadState<T> = { status: 'loading' } | { status: 'ok'; data: T } | { status: 'error' }

interface ArtifactItem {
  name: string
  kind: string
  createdAt: string
}

interface ArtifactSummary {
  total: number
  latestName: string
  items: ArtifactItem[]
}

interface MarketSummary {
  published: number
  pending: number
}

/** 上架草案：与后端 /api/master/monetize-draft 的归一化形状同一份字段。 */
interface ListingDraft {
  title: string
  summary: string
  priceMinYuan: number | null
  priceMaxYuan: number | null
  priceBasis: string
  tags: string[]
  copy: string
  delivery: string[]
}

type DraftState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ok'; data: ListingDraft }
  | { status: 'empty' }
  | { status: 'error' }

/** 把草案拼成一段可直接粘贴进上架页的纯文本（一键复制用）。 */
function draftToText(draft: ListingDraft): string {
  const lines: string[] = []
  if (draft.title) lines.push(`【上架名称】${draft.title}`)
  if (draft.summary) lines.push(`【一句话简介】${draft.summary}`)
  const price = priceRangeText(draft)
  if (price) {
    lines.push(`【建议定价】${price}${draft.priceBasis ? `（依据：${draft.priceBasis}）` : ''}`)
  } else if (draft.priceBasis) {
    lines.push(`【定价依据】${draft.priceBasis}`)
  }
  if (draft.tags.length > 0) lines.push(`【标签】${draft.tags.join(' / ')}`)
  if (draft.copy) lines.push(`【发布文案】${draft.copy}`)
  if (draft.delivery.length > 0) {
    lines.push('【交付清单】')
    draft.delivery.forEach((item, index) => lines.push(`${index + 1}. ${item}`))
  }
  return lines.join('\n')
}

/**
 * 把面板里已经现读到的真实数字附在话术后面（2026-12-17）。
 *
 * 总管的工具面里没有「列我全部产物」这一项，光说「读我的产物」它可能拿不到；
 * 面板这边刚读到的清单原样递过去，方案才落在真东西上。
 * 读不到的那一节整段不写，不拿 0 或猜测顶上。
 */
function buildMonetizePrompt(input: {
  artifacts: LoadState<ArtifactSummary>
  staffTotal: number | null
  market: LoadState<MarketSummary>
  focusName?: string
}): string {
  const lines: string[] = []
  if (input.staffTotal !== null) lines.push(`- 在编数字员工：${input.staffTotal} 个`)
  if (input.focusName) lines.push(`- 我点名主推的产物：《${input.focusName}》，请优先围绕它出方案`)
  if (input.artifacts.status === 'ok') {
    const { total, items } = input.artifacts.data
    if (total === 0) {
      lines.push('- 产物库：暂时还是空的，先别硬推变现')
    } else if (items.length > 0) {
      lines.push(`- 产物库共 ${total} 份，最近几份是：`)
      items.forEach((item, index) => {
        const meta = [item.kind, item.createdAt ? item.createdAt.slice(0, 10) : '']
          .filter(Boolean)
          .join('，')
        lines.push(`  ${index + 1}.《${item.name}》${meta ? `（${meta}）` : ''}`)
      })
    } else {
      lines.push(`- 产物库里有 ${total} 份交付物`)
    }
  }
  if (input.market.status === 'ok') {
    lines.push(
      `- 智能体市场：已上架 ${input.market.data.published} 个，待审 ${input.market.data.pending} 个`,
    )
  }
  if (lines.length === 0) return MONETIZE_PROMPT_BASE
  return `${MONETIZE_PROMPT_BASE}\n\n【我这边的真实情况】\n${lines.join('\n')}`
}

/**
 * 上架后跟进话术：让总管排每天 20:00 的复盘提醒。
 * 只建提醒，不替老板发消息、上架或收款。
 */
function buildFollowupPrompt(productName: string): string {
  const name = productName.trim() || '刚上架的智能体'
  return `我刚给《${name}》做完了上架准备。请用定时任务（schedule）工具建一个每天 20:00 的提醒，标题「上架跟进」，提醒内容：复盘《${name}》今天的曝光、咨询与成交，并给我今天能做的 1 个改进动作。不要替我发消息、上架或收款；建完告诉我建了什么、以后怎么改时间或关掉。`
}

/** 落地入口：四条现成页面，文案写清「这条是干什么去的」，不堆空话。 */
interface LandingLink {
  href: string
  label: string
  caption: string
  icon: typeof Coins
}

function landingLinks(market: LoadState<MarketSummary>): LandingLink[] {
  const marketCaption =
    market.status === 'ok'
      ? `已上架 ${market.data.published} 个 · 待审 ${market.data.pending} 个`
      : market.status === 'loading'
        ? '正在读上架记录…'
        : '上架记录暂时读不到，进去看看'
  return [
    { href: '/agents/my', label: '智能体市场 · 我的上架', caption: marketCaption, icon: Store },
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

  React.useEffect(() => {
    let alive = true
    setArtifacts({ status: 'loading' })
    setMarket({ status: 'loading' })

    // 产物库：取总数 + 最近几份的名字，既用来提醒「你手上已经有能卖的东西」，
    // 也原样附进递给总管的话术里（它工具面里没有「列我全部产物」这一项）。
    masterApi<{
      list?: Array<{ name?: unknown; kind?: unknown; created_at?: unknown }>
      total?: unknown
    }>('/api/artifacts?page=1&pageSize=6')
      .then((res) => {
        if (!alive) return
        const total = typeof res?.total === 'number' ? res.total : 0
        const rows = Array.isArray(res?.list) ? res.list : []
        const items: ArtifactItem[] = rows
          .map((row) => ({
            name: typeof row?.name === 'string' ? row.name : '',
            kind: typeof row?.kind === 'string' ? row.kind : '',
            createdAt: typeof row?.created_at === 'string' ? row.created_at : '',
          }))
          .filter((item) => item.name)
        setArtifacts({
          status: 'ok',
          data: { total, latestName: items[0]?.name ?? '', items },
        })
      })
      .catch(() => {
        if (alive) setArtifacts({ status: 'error' })
      })

    // 我的市场上架：数一数已上架与待审各几个，不把读不到当 0。
    masterApi<{ list?: Array<{ status?: unknown }> }>('/api/agents/my?page=1&pageSize=100')
      .then((res) => {
        if (!alive) return
        const rows = Array.isArray(res?.list) ? res.list : []
        let published = 0
        let pending = 0
        for (const row of rows) {
          if (row?.status === 'published') published += 1
          else if (row?.status === 'pending') pending += 1
        }
        setMarket({ status: 'ok', data: { published, pending } })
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
          <li className="rounded-lg border border-master-soft-4 bg-master-surface px-3 py-2.5">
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

          <li className="rounded-lg border border-master-soft-4 bg-master-surface px-3 py-2.5">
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
                className="mt-2 rounded-md border border-master-soft-4 bg-master-soft px-2.5 py-2"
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

          <li className="rounded-lg border border-master-soft-4 bg-master-surface px-3 py-2.5">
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
