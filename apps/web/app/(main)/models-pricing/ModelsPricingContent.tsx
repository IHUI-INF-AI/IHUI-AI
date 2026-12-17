// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Boxes, ChevronDown, Loader2, RefreshCw, Search } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { formatFrom, getActiveCurrency } from '@/lib/display-currency'
import { CurrencySwitcher } from '@/components/common/CurrencySwitcher'
import { resolveVendorBrand } from '@/lib/vendor-brand'
import { PageShell } from '@/components/common'
import { BillingRules } from '../developer/pricing/BillingRules'
import { CodeExamples } from '../developer/pricing/CodeExamples'

interface RegionPricing {
  cn?: number | null
  us?: number | null
  eu?: number | null
}

interface AiPricing {
  id: string
  modelId: string
  // 2026-12-13：后端 toPricingItem 用别名 inputPrice/outputPrice 直出
  // （字段名含 "token" 会被 response-sanitizer 脱敏成 "***"，见 apps/api/src/routes/ai-pricing.ts 注）。
  // 本页此前读 inputTokenPrice/outputTokenPrice + data.items，与后端契约漂移，
  // 导致改名后真实请求回来就报"加载模型定价失败"。
  inputPrice: number
  outputPrice: number
  regionPricing: RegionPricing
  currency: 'CNY' | 'USD'
  effectiveAt?: string | null
  billingMode?: 'token' | 'per_call' | 'per_image' | 'per_video' | null
  perUnitPrice?: number | null
  tieredCallPrices?: Record<string, number> | null
  videoUnit?: string | null
  // 2026-12-13：后端已按 modelId 前缀识别厂商并回传 vendor/vendorLabel。
  // 本页此前自己再跑一套 detectVendor，规则覆盖不到 agnes-/workbuddy/@cf 等，
  // 导致首屏 45 个模型全堆进"其他"。改为优先用后端分组名。
  vendor?: string
  vendorLabel?: string
}

interface AiPricingResponse {
  list: AiPricing[]
  total?: number
}

/** next-intl 翻译函数类型（模块级函数透传 t 用） */
type TFunc = ReturnType<typeof useTranslations>

/** 单页条数（后端 pageSize 上限 200，实测钳到 200 才拿得到最多数据） */
const PRICING_PAGE_SIZE = 200

async function fetchAiPricing(opts: {
  page: number
  search: string
}): Promise<{ items: AiPricing[]; total: number }> {
  // 2026-12-13：本页此前只拉 pageSize=200 的第一页，全量价目 9800+ 条全靠前端在 200 条里过滤，
  // 用户搜 kimi/glm 这类排在后面的模型必然"未找到"，且页面上看不见"共多少条"——
  // 售卖场景下这是可信度硬伤。改为走后端 search/page 检索（后端支持 search 前缀匹配 + total），
  // 前端只负责把结果分组、去重、分页续拉。
  const qs = new URLSearchParams({ page: String(opts.page), pageSize: String(PRICING_PAGE_SIZE) })
  if (opts.search) qs.set('search', opts.search)
  const r = await fetchApi<AiPricingResponse>(`/api/ai-pricing?${qs.toString()}`)
  if (!r.success || !r.data?.list) {
    // 哨兵:文案由渲染层用当前语言渲染(本函数在组件外,拿不到 t)
    throw new Error(r.error ?? 'MODELS_PRICING_LOAD_FAILED')
  }
  return {
    items: r.data.list,
    total: typeof r.data.total === 'number' ? r.data.total : r.data.list.length,
  }
}

function mergePricingRows(prev: AiPricing[], next: AiPricing[]): AiPricing[] {
  const seen = new Set(prev.map((p) => p.id))
  return [...prev, ...next.filter((p) => !seen.has(p.id))]
}

/** 同一 modelId 的多个价行里，effectiveAt 更新的那条才算现行价 */
function isNewerPricing(next: AiPricing, prev: AiPricing): boolean {
  const at = (p: AiPricing) => Date.parse(p.effectiveAt ?? '')
  const a = at(next)
  const b = at(prev)
  if (!Number.isFinite(a)) return false
  if (!Number.isFinite(b)) return true
  return a > b
}

// 2026-12-11 全量 i18n：厂商名里的中文品牌（阿里/字节/月之暗面/智谱）改走词库键，
// 其余国际品牌名按原名直出（不翻译）。
const VENDOR_RULES: Array<{ prefixes: string[]; vendor: string }> = [
  // 2026-12-13：实测价目表 200 条里 181 条落「其他」，其中 @cf/(134)、CohereLabs/(32)、
  // 01-ai/(3)、LoRA/(6) 是四个大头。后端 vendor 规则未覆盖这些上游命名，先在端内补齐，
  // 让「按厂商分组」真正分得开（不新增词库键的直出品牌名，其余沿用 vendorXxx 翻译键）。
  { prefixes: ['@cf/'], vendor: 'Cloudflare Workers AI' },
  { prefixes: ['coherelabs/', 'cohere/'], vendor: 'Cohere' },
  { prefixes: ['01-ai/'], vendor: 'Yi (01.AI)' },
  { prefixes: ['lora/'], vendor: 'LoRA' },
  { prefixes: ['gpt-', 'o1', 'o3', 'openai-'], vendor: 'OpenAI' },
  { prefixes: ['claude-'], vendor: 'Anthropic' },
  { prefixes: ['gemini-'], vendor: 'Gemini' },
  { prefixes: ['deepseek-'], vendor: 'DeepSeek' },
  { prefixes: ['qwen'], vendor: 'vendorQwen' },
  { prefixes: ['doubao-'], vendor: 'vendorDoubao' },
  { prefixes: ['moonshot-', 'kimi-'], vendor: 'vendorKimi' },
  { prefixes: ['glm-'], vendor: 'vendorZhipu' },
  { prefixes: ['abab'], vendor: 'MiniMax' },
  // 2026-12-13：网关聚合别名（workbuddy/…、混元 hunyuan）此前全落「其他」，
  // 按上游真实开发者归位，避免读者在「其他」里看到明明是腾讯/OpenAI 的模型。
  { prefixes: ['workbuddy/hunyuan', 'hunyuan'], vendor: 'Tencent' },
]

function detectVendor(modelId: string): string {
  const lower = modelId.toLowerCase()
  for (const rule of VENDOR_RULES) {
    if (rule.prefixes.some((p) => lower.startsWith(p))) return rule.vendor
  }
  // 2026-12-13：网关聚合前缀（aiand/、aihubmix/、azure_ai/、openrouter/、aihubmix/coding-…）
  // 把真实厂商藏在后面的段里，整串 startsWith 判断不到 ⇒ 全部堆进「其他」。
  // 实测搜 kimi 得到 64 个「其他」模型，其中大半就是 Kimi/GLM/DeepSeek。
  // 这里改用「模型名那一整段」再判一次（只认明确厂商词，不做宽泛正则，避免 Auto-Model 这类被误归）。
  const last = lower.slice(lower.lastIndexOf('/') + 1)
  if (last && last !== lower) {
    for (const rule of VENDOR_RULES) {
      if (rule.prefixes.some((p) => last.startsWith(p))) return rule.vendor
    }
    const marks: Array<[RegExp, string]> = [
      [/moonshot|kimi/, 'vendorKimi'],
      [/deepseek/, 'DeepSeek'],
      [/qwen|tongyi/, 'vendorQwen'],
      [/glm|zhipu|chatglm/, 'vendorZhipu'],
      [/doubao|seed-|volc/, 'vendorDoubao'],
      [/minimax|abab/, 'MiniMax'],
      [/claude|anthropic/, 'Anthropic'],
      [/gemini|gemma/, 'Gemini'],
      [/llama|mistral|mixtral/, 'Mistral AI'],
    ]
    for (const [re, vendor] of marks) {
      if (re.test(last)) return vendor
    }
  }
  return 'vendorOther'
}

/** vendor 值可能是词库键（vendorXxx）或国际品牌原名，前者翻译、后者直出 */
function vendorLabel(vendor: string, t: TFunc): string {
  return vendor.startsWith('vendor') ? t(vendor) : vendor
}

const BILLING_MODE_KEY: Record<string, string> = {
  per_call: 'modePerCall',
  per_image: 'modePerImage',
  per_video: 'modePerVideo',
}

// 分/千 token → 元/百万 token: 乘以 10
const formatPrice = (centsPerKToken: number, currency: 'CNY' | 'USD'): string =>
  formatFrom(centsPerKToken * 10, currency)

// 按次/按张/按秒单价: 分 → 元, 除以 100
const formatUnitPrice = (cents: number, currency: 'CNY' | 'USD'): string =>
  formatFrom(cents / 100, currency)

const TIER_LABELS: Array<{ key: string; label: string }> = [
  { key: 'le256k', label: '≤256K' },
  { key: 'mid', label: '256K–512K' },
  { key: 'gt512k', label: '>512K' },
]

function formatMultimodalPrice(p: AiPricing, t: TFunc): string {
  if (p.billingMode === 'per_call') {
    const tiers = p.tieredCallPrices ?? {}
    const parts = TIER_LABELS.map((t2) => ({ label: t2.label, price: tiers[t2.key] })).filter(
      (x): x is { label: string; price: number } => typeof x.price === 'number' && x.price > 0,
    )
    if (parts.length > 0) {
      return parts.map((x) => `${x.label} ${formatUnitPrice(x.price, p.currency)}`).join(' / ')
    }
    if (p.perUnitPrice !== null && p.perUnitPrice !== undefined && p.perUnitPrice > 0) {
      return `${formatUnitPrice(p.perUnitPrice, p.currency)} ${t('perCallSuffix')}`
    }
    return '—'
  }
  if (
    p.billingMode === 'per_image' &&
    p.perUnitPrice !== null &&
    p.perUnitPrice !== undefined &&
    p.perUnitPrice > 0
  ) {
    return `${formatUnitPrice(p.perUnitPrice, p.currency)} ${t('perImageSuffix')}`
  }
  if (
    p.billingMode === 'per_video' &&
    p.perUnitPrice !== null &&
    p.perUnitPrice !== undefined &&
    p.perUnitPrice > 0
  ) {
    return `${formatUnitPrice(p.perUnitPrice, p.currency)} ${t(p.videoUnit === 'second' ? 'videoSecond' : 'videoTime')}`
  }
  return '—'
}

export function ModelsPricingContent(): React.JSX.Element {
  const t = useTranslations('modelsPricing')
  const [keyword, setKeyword] = React.useState('')

  // 2026-12-13：本页此前用 useQuery，生产实测在工作区右侧视图一直停在"加载中"、
  // 一次请求都不发（与 /vip、/pricing、/vip/credits 同族问题）。改为组件内显式取数，
  // 并加 15 秒 slow 兜底重试，不再依赖 QueryClientProvider 的就绪时机。
  const [data, setData] = React.useState<AiPricing[] | null>(null)
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [isLoading, setIsLoading] = React.useState(true)
  const [isLoadingMore, setIsLoadingMore] = React.useState(false)
  const [error, setError] = React.useState<Error | null>(null)
  const [slow, setSlow] = React.useState(false)
  // 真正提交给后端的检索词（输入 400ms 防抖后才生效，避免每敲一个字打一次库）
  const [query, setQuery] = React.useState('')
  React.useEffect(() => {
    const kw = keyword.trim()
    if (kw === query) return
    const timer = setTimeout(() => setQuery(kw), 400)
    return () => clearTimeout(timer)
  }, [keyword, query])

  const loadPricing = React.useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) setIsLoadingMore(true)
      else {
        setIsLoading(true)
        setSlow(false)
      }
      setError(null)
      try {
        const res = await fetchAiPricing({ page: targetPage, search: query })
        setTotal(res.total)
        setPage(targetPage)
        setData((prev) => (append && prev ? mergePricingRows(prev, res.items) : res.items))
      } catch (e) {
        setError(e instanceof Error ? e : new Error('MODELS_PRICING_LOAD_FAILED'))
      } finally {
        setIsLoading(false)
        setIsLoadingMore(false)
      }
    },
    [query],
  )
  React.useEffect(() => {
    void loadPricing(1, false)
  }, [loadPricing])
  React.useEffect(() => {
    if (!isLoading) return
    const timer = setTimeout(() => setSlow(true), 15000)
    return () => clearTimeout(timer)
  }, [isLoading])

  const grouped = React.useMemo(() => {
    const kw = query.toLowerCase()
    const items = (data ?? []).filter((p) => (kw ? p.modelId.toLowerCase().includes(kw) : true))
    const map = new Map<string, AiPricing[]>()
    // 2026-12-13：后端同一 modelId 可能挂多条记录（历史价 + 现行价，id 不同）。
    // 前端按「厂商 + modelId」去重，且**必须取现行那一条**——此前用「first wins」，
    // 而列表排序是 modelId 升序、同 modelId 内没有二级排序，取到哪一条由物理顺序决定，
    // 同一模型可能显示半年前的旧价，这是售卖页最不能出的错。
    const best = new Map<string, { vendor: string; item: AiPricing }>()
    for (const item of items) {
      // 优先用后端回传的 vendorLabel（覆盖 agnes-/workbuddy/@cf/01-ai 等前缀），
      // 后端没给时才回退到本地 detectVendor。
      // 2026-12-13：后端对未登记前缀一律回 '其他'，直接采信会把 181/200 条堆进同一组，
      // 故「其他」视同未识别，交回本地规则再分一次。
      const backendLabel = item.vendorLabel?.trim()
      const vendor =
        backendLabel && backendLabel !== '其他' && backendLabel.toLowerCase() !== 'other'
          ? backendLabel
          : detectVendor(item.modelId)
      const dedupeKey = `${vendor}\u0000${item.modelId}`
      const prev = best.get(dedupeKey)
      // effectiveAt 越新越现行；两边都解析不出时保留先遇到的那条（后端没给生效时间就无从比较）
      if (!prev || isNewerPricing(item, prev.item)) best.set(dedupeKey, { vendor, item })
    }
    for (const { vendor, item } of best.values()) {
      if (!map.has(vendor)) map.set(vendor, [])
      map.get(vendor)!.push(item)
    }
    // 按“当前语言下的厂商名”排序（原先按中文名排，切语言就乱序）
    return Array.from(map.entries()).sort((a, b) =>
      vendorLabel(a[0], t).localeCompare(vendorLabel(b[0], t)),
    )
  }, [data, query, t])

  // 区域系数 = 同一模型在不同区域调用时的价格倍率（CN 为基准 1）。
  // 2026-12-13：实测 200 条全部只有 CN 1，这一列对读者零信息还占宽度、引发“这是啥”的疑问，
  // 故仅当真的存在非 1 倍的 us/eu 区域价时才显示，否则整列隐藏。
  const showRegionColumn = React.useMemo(
    () =>
      (data ?? []).some((p) => {
        const r = p.regionPricing
        return Boolean(r && ((r.us ?? 1) !== 1 || (r.eu ?? 1) !== 1))
      }),
    [data],
  )

  // 当前生效的展示币种（切换后由 CurrencyRuntime 重挂载，金额与「货币」列必须同步换）
  const activeCurrency = getActiveCurrency()

  return (
    <PageShell as="main" className="mx-auto w-full max-w-6xl">
      <header className="space-y-2 text-center">
        <h1 className="text-display min-[768px]:text-3xl min-[1024px]:text-4xl font-bold tracking-tight">
          {t('title')}
        </h1>
        <p className="mx-auto max-w-2xl text-label text-muted-foreground min-[768px]:text-base">
          {t('subtitle')}
        </p>
      </header>

      <div className="mx-auto mt-6 flex max-w-xl flex-col items-center gap-2 min-[640px]:flex-row">
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="pl-9"
          />
        </div>
        {/* 展示币种切换：未登录用户也能切（原先只在侧边栏用户行里，游客够不到）。
            换算只影响展示，实际扣费以人民币结算。 */}
        <CurrencySwitcher className="h-9" />
      </div>
      {activeCurrency !== 'CNY' && (
        <p className="mt-2 text-center text-label text-muted-foreground">
          金额按参考汇率折算为 {activeCurrency}，实际扣费以人民币结算
        </p>
      )}
      {total > 0 && (
        <p className="mt-2 text-center text-label text-muted-foreground tabular-nums">
          {query
            ? t('searchSummary', { keyword: query, total, shown: data?.length ?? 0 })
            : t('resultsSummary', { total, shown: data?.length ?? 0 })}
        </p>
      )}

      <section className="mt-8 space-y-5">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-8 text-muted-foreground">
            <span className="flex items-center">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              {t('loading')}
            </span>
            {slow && (
              <Button size="sm" variant="outline" onClick={() => void loadPricing(1, false)}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                {t('retry')}
              </Button>
            )}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 rounded-md border border-stroke-danger/50 bg-destructive/10 p-3 text-body text-destructive">
            <span>
              {(error as Error).message === 'MODELS_PRICING_LOAD_FAILED'
                ? t('loadError')
                : (error as Error).message}
            </span>
            <Button size="sm" variant="outline" onClick={() => void loadPricing(1, false)}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              {t('retry')}
            </Button>
          </div>
        ) : grouped.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-md border border-stroke-default border-dashed py-8 text-center text-body text-muted-foreground">
            <span>{keyword.trim() ? t('noMatch', { keyword: keyword.trim() }) : t('empty')}</span>
            <AiAssistButton
              ctx={{
                channel: keyword.trim() ? 'search' : 'list',
                errorCode: 'models_pricing.empty',
                errorText: keyword.trim() || undefined,
              }}
            />
          </div>
        ) : (
          grouped.map(([vendor, items]) => {
            const label = vendorLabel(vendor, t)
            const brand = resolveVendorBrand(label, items[0]?.modelId)
            const isGeneric = brand.key === 'generic'
            return (
              <Card key={vendor}>
                <CardHeader className="p-3 pb-3">
                  <CardTitle className="flex items-center justify-between gap-2 text-base">
                    <span className="flex min-w-0 items-center gap-2">
                      {/* 厂商品牌图标（官方素材，来自 lib/vendor-brand 的单一来源）。
                          「其他」组没有可核对品牌的厂商，generic.svg 在 20px 下只是一块黑方块、
                          读者认不出是什么，改用图标库的「杂项」图标，不用任何字形冒充厂商 logo。 */}
                      {isGeneric ? (
                        <Boxes className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                      ) : (
                        /* eslint-disable-next-line @next/next/no-img-element -- 品牌 SVG 需保留原始比例,不走固定尺寸优化 */
                        <img
                          src={brand.src}
                          alt=""
                          width={20}
                          height={20}
                          className="h-5 w-5 shrink-0 object-contain"
                        />
                      )}
                      <span className="min-w-0 truncate">{label}</span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-label font-normal text-muted-foreground tabular-nums">
                      {t('modelCount', { count: items.length })} · {activeCurrency}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="min-[640px]:p-3 p-3 pt-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('colModel')}</TableHead>
                        <TableHead className="text-right">{t('colInput')}</TableHead>
                        <TableHead className="text-right">{t('colOutput')}</TableHead>
                        {/* 2026-12-13 去冗余：整页所有行只可能显示同一个展示币种（顶部切换器决定），
                            逐行重复「CNY/USD」只是噪声；币种改在分组标题右侧随「N 个模型」一起给一次。 */}
                        {showRegionColumn && <TableHead>{t('colRegion')}</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((p) => {
                        const mode = p.billingMode ?? 'token'
                        const regions = [
                          p.regionPricing?.cn !== null &&
                            p.regionPricing?.cn !== undefined &&
                            `CN ${p.regionPricing.cn}`,
                          p.regionPricing?.us !== null &&
                            p.regionPricing?.us !== undefined &&
                            `US ${p.regionPricing.us}`,
                          p.regionPricing?.eu !== null &&
                            p.regionPricing?.eu !== undefined &&
                            `EU ${p.regionPricing.eu}`,
                        ]
                          .filter(Boolean)
                          .join(' / ')
                        return (
                          <TableRow key={p.id}>
                            <TableCell
                              className="max-w-[180px] truncate font-mono text-label"
                              title={p.modelId}
                            >
                              {p.modelId}
                            </TableCell>
                            {mode === 'token' ? (
                              <>
                                <TableCell className="text-right tabular-nums">
                                  {formatPrice(p.inputPrice, p.currency)}
                                </TableCell>
                                <TableCell className="text-right tabular-nums">
                                  {formatPrice(p.outputPrice, p.currency)}
                                </TableCell>
                              </>
                            ) : (
                              <TableCell colSpan={2} className="text-right tabular-nums">
                                <span className="mr-1.5 inline-block rounded bg-muted px-1.5 py-0.5 align-middle text-size-badge font-normal text-muted-foreground">
                                  {BILLING_MODE_KEY[mode] ? t(BILLING_MODE_KEY[mode]) : mode}
                                </span>
                                {formatMultimodalPrice(p, t)}
                              </TableCell>
                            )}
                            {showRegionColumn && (
                              <TableCell className="text-label text-muted-foreground">
                                {regions || '—'}
                              </TableCell>
                            )}
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )
          })
        )}
      </section>
      {(data?.length ?? 0) < total && (
        <div className="mt-6 flex flex-col items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={isLoadingMore}
            onClick={() => void loadPricing(page + 1, true)}
          >
            {isLoadingMore ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <ChevronDown className="mr-1.5 h-3.5 w-3.5" />
            )}
            {t('loadMore')}
          </Button>
          <span className="text-label text-muted-foreground tabular-nums">
            {t('shownOfTotal', { shown: data?.length ?? 0, total })}
          </span>
        </div>
      )}
      {/* 2026-12-17 价目页收敛:原 /developer/pricing 的计费规则与调用示例并入本页(全站唯一价目页)。 */}
      <section className="mt-8 space-y-5">
        <BillingRules />
        <CodeExamples />
      </section>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
