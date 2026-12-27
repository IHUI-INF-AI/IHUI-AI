// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Zap, Building2, User, AlertTriangle, Lightbulb, ArrowUp, ArrowDown, Gauge } from 'lucide-react'
import { Button, SelectableChip, TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { COMPANY_RELAYS, PERSONAL_RELAY_NOTE } from './api-relays'
import { encodePrefill } from './vendor-platforms'
import { highlight } from './text-utils'

/** 从所有公司平台中提取去重后的厂商列表 */
function useUniqueVendors(): string[] {
  return React.useMemo(() => {
    const set = new Set<string>()
    COMPANY_RELAYS.forEach((r) => r.vendors.forEach((v) => set.add(v)))
    return Array.from(set).sort()
  }, [])
}

/** 计费模式分类(从 billing 自由文本提取) */
type BillingMode = 'token' | 'gpu' | 'free' | 'subscription'

/** 排序字段 */
type RelaySortField = 'name' | 'billing' | 'speed'
type RelaySortDir = 'asc' | 'desc'

/** 测速:fetch no-cors + AbortController 超时,返回 RTT(ms),失败返回 -1
 * 2026-09-09 0-5-f 豁免确认:目标为第三方 relay 站点,mode:'no-cors' 刻意 opaque 化
 * (只测连通 RTT,不读响应体);fetchApi 会向第三方注入鉴权头并期望统一响应包装,不适用。 */
async function testRelaySpeed(baseUrl: string, timeoutMs = 5000): Promise<number> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const start = performance.now()
  try {
    await fetch(baseUrl, { mode: 'no-cors', cache: 'no-store', signal: controller.signal })
    return Math.round(performance.now() - start)
  } catch {
    return -1
  } finally {
    clearTimeout(timer)
  }
}

const BILLING_FILTERS: Array<{ key: BillingMode | 'all'; labelKey: string }> = [
  { key: 'all', labelKey: 'allBilling' },
  { key: 'token', labelKey: 'billingToken' },
  { key: 'free', labelKey: 'billingFree' },
  { key: 'gpu', labelKey: 'billingGpu' },
  { key: 'subscription', labelKey: 'billingSubscription' },
]

/** 判断一个平台的计费模式是否匹配筛选 */
function matchBillingMode(billing: string, mode: BillingMode): boolean {
  const s = billing.toLowerCase()
  switch (mode) {
    case 'token':
      return s.includes('按 token') || s.includes('按token') || s.includes('per token')
    case 'gpu':
      return s.includes('gpu') || s.includes('按秒') || s.includes('算力')
    case 'free':
      return s.includes('免费') || s.includes('free')
    case 'subscription':
      return s.includes('套餐') || s.includes('包月') || s.includes('包年')
  }
}

/** API 网关区块:公司平台 + 个人运行说明 */
export function ApiRelaysSection() {
  const router = useRouter()
  const t = useTranslations('aiNews.apiRelays')

  const [query, setQuery] = React.useState('')
  const [activeVendor, setActiveVendor] = React.useState<string | null>(null)
  const [activeBilling, setActiveBilling] = React.useState<BillingMode | 'all'>('all')
  const [sortField, setSortField] = React.useState<RelaySortField>('name')
  const [sortDir, setSortDir] = React.useState<RelaySortDir>('asc')
  // 测速:name → 延迟 ms(-1 = 失败/超时)
  const [speedMap, setSpeedMap] = React.useState<Map<string, number>>(new Map())
  const [testing, setTesting] = React.useState(false)
  const allVendors = useUniqueVendors()

  const localizedRelays = React.useMemo(
    () =>
      COMPANY_RELAYS.map((relay, index) => {
        const prefix = `catalog.r${String(index + 1).padStart(2, '0')}`
        const pick = (field: 'name' | 'features' | 'billing', fallback: string) => {
          const key = `${prefix}.${field}`
          return t.has(key) ? t(key) : fallback
        }
        return {
          relay,
          name: pick('name', relay.name),
          features: pick('features', relay.features),
          billing: pick('billing', relay.billing),
        }
      }),
    [t],
  )
  const risks = React.useMemo(() => {
    const raw = t.raw('notes.risks')
    return Array.isArray(raw) ? (raw as string[]) : PERSONAL_RELAY_NOTE.risks
  }, [t])
  const tips = React.useMemo(() => {
    const raw = t.raw('notes.tips')
    return Array.isArray(raw) ? (raw as string[]) : PERSONAL_RELAY_NOTE.tips
  }, [t])

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = localizedRelays.filter((entry) => {
      if (q) {
        const hit =
          entry.name.toLowerCase().includes(q) ||
          entry.relay.name.toLowerCase().includes(q) ||
          entry.features.toLowerCase().includes(q) ||
          entry.billing.toLowerCase().includes(q) ||
          entry.relay.vendors.some((v) => v.toLowerCase().includes(q))
        if (!hit) return false
      }
      if (activeVendor && !entry.relay.vendors.includes(activeVendor)) return false
      if (activeBilling !== 'all' && !matchBillingMode(entry.relay.billing, activeBilling)) {
        return false
      }
      return true
    })
    // 排序:在筛选之后执行(先筛后排)
    const dir = sortDir === 'asc' ? 1 : -1
    list.sort((a, b) => {
      if (sortField === 'name') return a.name.localeCompare(b.name) * dir
      if (sortField === 'billing') return a.billing.localeCompare(b.billing) * dir
      // 按延迟排序:未测/失败排末尾,数值越小越前(asc)
      const la = speedMap.get(a.relay.name)
      const lb = speedMap.get(b.relay.name)
      const na = la === undefined || la === -1 ? Infinity : la
      const nb = lb === undefined || lb === -1 ? Infinity : lb
      return (na - nb) * dir
    })
    return list
  }, [query, activeVendor, activeBilling, sortField, sortDir, speedMap, localizedRelays])

  /** 切换排序:同字段切方向,不同字段切字段并默认升序 */
  function toggleRelaySort(field: RelaySortField) {
    if (field === sortField) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir('asc')
    }
  }

  // 每个计费模式下的平台数量
  const billingCounts = React.useMemo(() => {
    const counts: Record<BillingMode | 'all', number> = {
      all: 0,
      token: 0,
      free: 0,
      gpu: 0,
      subscription: 0,
    }
    for (const r of COMPANY_RELAYS) {
      counts.all++
      if (matchBillingMode(r.billing, 'token')) counts.token++
      if (matchBillingMode(r.billing, 'free')) counts.free++
      if (matchBillingMode(r.billing, 'gpu')) counts.gpu++
      if (matchBillingMode(r.billing, 'subscription')) counts.subscription++
    }
    return counts
  }, [])

  function handleRelayImport(baseUrl: string, name: string) {
    const payload = encodePrefill({
      providerCode: 'openai',
      name: t('relayNameSuffix', { name }),
      baseUrlOverride: baseUrl,
      apiFormat: 'openai_chat',
    })
    router.push(`/settings/llm?prefill=${payload}`)
  }

  /** 一键测速:并行测试所有筛选结果,更新 speedMap */
  async function handleSpeedTestAll() {
    if (testing || filtered.length === 0) return
    setTesting(true)
    setSpeedMap(new Map())
    const results = await Promise.all(
      filtered.map(async (entry) => {
        const latency = await testRelaySpeed(entry.relay.baseUrl)
        return [entry.relay.name, latency] as const
      }),
    )
    const next = new Map<string, number>()
    results.forEach(([name, latency]) => next.set(name, latency))
    setSpeedMap(next)
    setTesting(false)
    // 测速完成后自动切换为按延迟升序排序
    setSortField('speed')
    setSortDir('asc')
  }

  /** 延迟 badge 配色:<200 绿 / <500 黄 / >=500 红 / -1 灰 */
  function latencyBadge(latency: number): { text: string; className: string } {
    if (latency === -1)
      return { text: t('speedError'), className: 'bg-muted text-muted-foreground' }
    if (latency < 200)
      return { text: `${latency}ms`, className: 'bg-emerald-500/10 text-emerald-600' }
    if (latency < 500) return { text: `${latency}ms`, className: 'bg-amber-500/10 text-amber-600' }
    return { text: `${latency}ms`, className: 'bg-rose-500/10 text-rose-600' }
  }

  return (
    <section className="ui-card rounded-lg bg-card">
      <header className="px-5 py-4">
        <h2 className="text-base font-semibold">{t('title')}</h2>
        <p className="mt-0.5 text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      <div className="space-y-4 px-5 pb-5">
        {/* 公司平台性质 */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-primary" />
            <h3 className="text-label font-semibold">{t('companyType')}</h3>
          </div>

          {/* 搜索 + 厂商筛选 */}
          <div className="space-y-2">
            <SearchInput
              size="sm"
              clearable
              clearAriaLabel="clear"
              wrapperClassName="w-full"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
            />
            <div className="flex flex-wrap gap-1">
              <TapTarget
                type="button"
                onClick={() => setActiveVendor(null)}
                className={`rounded-md px-1.5 py-0.5 text-size-badge transition-colors ${
                  activeVendor === null
                    ? 'bg-cta text-cta-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-accent'
                }`}
              >
                {t('allVendors')}
              </TapTarget>
              {allVendors.map((v) => (
                <TapTarget
                  key={v}
                  type="button"
                  onClick={() => setActiveVendor((cur) => (cur === v ? null : v))}
                  className={`rounded-md px-1.5 py-0.5 text-size-badge transition-colors ${
                    activeVendor === v
                      ? 'bg-cta text-cta-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-accent'
                  }`}
                >
                  {v}
                </TapTarget>
              ))}
            </div>
            {/* 计费模式筛选 */}
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-size-badge text-muted-foreground/70">{t('billingLabel')}:</span>
              {BILLING_FILTERS.map((f) => (
                <TapTarget
                  key={f.key}
                  type="button"
                  onClick={() => setActiveBilling((cur) => (cur === f.key ? 'all' : f.key))}
                  className={`rounded-md px-1.5 py-0.5 text-size-badge transition-colors ${
                    activeBilling === f.key
                      ? 'bg-foreground text-background'
                      : 'bg-muted text-muted-foreground hover:bg-accent'
                  }`}
                >
                  {t(f.labelKey)}
                  <span
                    className={`ml-1 tabular-nums ${activeBilling === f.key ? 'text-background/70' : 'text-muted-foreground/60'}`}
                  >
                    {billingCounts[f.key]}
                  </span>
                </TapTarget>
              ))}
            </div>
            {/* 排序 */}
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-size-badge text-muted-foreground/70">{t('sortLabel')}:</span>
              <SelectableChip
                variant="tinted"
                size="sm"
                selected={sortField === 'name'}
                onClick={() => toggleRelaySort('name')}
                className="gap-0.5 px-1.5 py-0.5 text-size-badge"
              >
                {t('sortByName')}
                {sortField === 'name' ? (
                  sortDir === 'asc' ? (
                    <ArrowUp className="h-2 w-2" />
                  ) : (
                    <ArrowDown className="h-2 w-2" />
                  )
                ) : null}
              </SelectableChip>
              <SelectableChip
                variant="tinted"
                size="sm"
                selected={sortField === 'billing'}
                onClick={() => toggleRelaySort('billing')}
                className="gap-0.5 px-1.5 py-0.5 text-size-badge"
              >
                {t('sortByBilling')}
                {sortField === 'billing' ? (
                  sortDir === 'asc' ? (
                    <ArrowUp className="h-2 w-2" />
                  ) : (
                    <ArrowDown className="h-2 w-2" />
                  )
                ) : null}
              </SelectableChip>
              {speedMap.size > 0 ? (
                <SelectableChip
                  variant="tinted"
                  size="sm"
                  selected={sortField === 'speed'}
                  onClick={() => toggleRelaySort('speed')}
                  className="gap-0.5 px-1.5 py-0.5 text-size-badge"
                >
                  {t('sortBySpeed')}
                  {sortField === 'speed' ? (
                    sortDir === 'asc' ? (
                      <ArrowUp className="h-2 w-2" />
                    ) : (
                      <ArrowDown className="h-2 w-2" />
                    )
                  ) : null}
                </SelectableChip>
              ) : null}
              <Button
                variant="ghost"
                size="xs"
                onClick={handleSpeedTestAll}
                disabled={testing || filtered.length === 0}
                className="h-auto gap-0.5 px-1.5 py-0.5 text-size-badge font-medium text-primary hover:bg-cta/10 [&_svg]:size-2.5"
              >
                <Gauge className={`h-2.5 w-2.5 ${testing ? 'animate-spin' : ''}`} />
                <span>{testing ? t('speedTesting') : t('speedTest')}</span>
              </Button>
            </div>
            <p className="text-size-badge text-muted-foreground/80">
              {t('resultCount', { count: filtered.length, total: localizedRelays.length })}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 min-[640px]:grid-cols-2">
            {filtered.length === 0 ? (
              <div className="col-span-full rounded-lg bg-muted/20 p-3 text-center text-label text-muted-foreground">
                {t('emptyResult')}
              </div>
            ) : null}
            {filtered.map(({ relay, name, features, billing }) => (
              <div
                key={relay.name}
                className="rounded-lg bg-background p-3 transition-colors hover:bg-accent/30"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-body font-medium">{highlight(name, query)}</span>
                      <Button
                        asChild
                        variant="icon-muted"
                        size="icon-3xs"
                        aria-label={t('openSiteAria', { name })}
                        className="hover:text-primary [&_svg]:size-3"
                      >
                        <a href={relay.url} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </Button>
                    </div>
                    <p className="text-size-badge leading-relaxed text-muted-foreground">
                      {highlight(features, query)}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {relay.vendors.slice(0, 4).map((v) => (
                        <span
                          key={v}
                          className="rounded-md bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground"
                        >
                          {highlight(v, query)}
                        </span>
                      ))}
                      {relay.vendors.length > 4 ? (
                        <span className="text-size-badge text-muted-foreground">
                          +{relay.vendors.length - 4}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-size-badge text-muted-foreground/80">
                      {highlight(billing, query)}
                    </p>
                    {speedMap.has(relay.name) ? (
                      <span
                        className={`inline-block rounded-md px-1.5 py-0.5 text-size-badge font-medium tabular-nums ${latencyBadge(speedMap.get(relay.name)!).className}`}
                      >
                        {latencyBadge(speedMap.get(relay.name)!).text}
                      </span>
                    ) : null}
                  </div>
                  <Button
                    variant="bare"
                    type="button"
                    onClick={() => handleRelayImport(relay.baseUrl, name)}
                    className="h-auto inline-flex shrink-0 items-center gap-0.5 rounded-md bg-primary/10 px-2 py-1 text-size-badge font-medium text-primary transition-colors hover:bg-cta/20"
                  >
                    <Zap className="h-2.5 w-2.5" />
                    <span>{t('import')}</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 个人运行性质 */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-muted-foreground" />
            <h3 className="text-label font-semibold">{t('personalType')}</h3>
          </div>
          <div className="rounded-lg bg-muted/20 p-3">
            <div className="space-y-2">
              <div className="flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-500" />
                <div className="space-y-1">
                  <p className="text-size-badge font-medium text-amber-600">{t('riskTitle')}</p>
                  <ul className="space-y-0.5">
                    {risks.map((risk) => (
                      <li
                        key={risk}
                        className="text-size-badge leading-relaxed text-muted-foreground"
                      >
                        · {risk}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="flex items-start gap-1.5">
                <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                <div className="space-y-1">
                  <p className="text-size-badge font-medium text-primary">{t('tipsTitle')}</p>
                  <ul className="space-y-0.5">
                    {tips.map((tip) => (
                      <li
                        key={tip}
                        className="text-size-badge leading-relaxed text-muted-foreground"
                      >
                        · {tip}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
