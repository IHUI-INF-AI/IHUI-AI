// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import {
  Boxes,
  BadgeCheck,
  Wrench,
  FileText,
  Sparkles,
  ShieldCheck,
  Globe,
  CheckCircle2,
  AlertTriangle,
  Power,
  PowerOff,
  Loader2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import {
  getCapabilities,
  enableCapability,
  disableCapability,
  type Capability,
  type CapabilityHealth,
  type CapabilityKind,
  type CapabilityListResponse,
} from '@ihui/api-client/endpoints/mcp'
import { Badge } from '@/components/data'
import { Button, Tabs, TabsList, TabsTrigger, NativeSelect } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { PageShell } from '@/components/common'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { CapabilitiesOverview } from './CapabilitiesOverview'

/** 能力市场每页条数;后端接口上限 100,这里与资源更新中心保持 24 条便于浏览。 */
const PAGE_SIZE = 24

/** 能力类型 → 图标 */
const KIND_ICON: Record<CapabilityKind, LucideIcon> = {
  tool: Wrench,
  resource: FileText,
  prompt: Sparkles,
}

/** 健康状态 → 徽章样式 */
function healthBadge(health: CapabilityHealth): {
  variant: 'success' | 'warning' | 'danger'
  icon: LucideIcon
} {
  if (health === 'healthy') return { variant: 'success', icon: CheckCircle2 }
  if (health === 'degraded') return { variant: 'warning', icon: Globe }
  return { variant: 'danger', icon: AlertTriangle }
}

/**
 * 能力市场页 — P2-8 供给侧(2026-09 立)
 *
 * 定位:把平台自研 MCP server 的能力(tool/resource/prompt)作为可浏览 / 可检索 /
 * 可启用的一站式市场暴露,agent 侧一键启用即加入对外暴露的能力集。
 * 接口:GET  /api/mcp/capabilities(分页 + 分类 + 关键词,一个接口渲染整页)
 *       POST /api/mcp/capabilities/{id}/enable | /disable(按权限模型校验 admin 专属)
 *       (均经 next rewrites → ai-service 8803)。
 */
export default function CapabilityMarketPageClient() {
  const t = useTranslations('capabilityMarket')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const [q, setQ] = React.useState('')
  const [debouncedQ, setDebouncedQ] = React.useState('')
  const [category, setCategory] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [actingId, setActingId] = React.useState<string | null>(null)
  // 2026-12-14 合并:能力总览原为独立路由 /capabilities,与能力市场同族同义,
  // 收成同一页的两个标签;默认停在可操作的能力市场。
  const [tab, setTab] = React.useState<'market' | 'overview'>('market')

  // 搜索输入 280ms 防抖,清空立即生效,避免逐字请求后端。
  React.useEffect(() => {
    const value = q.trim()
    const timer = window.setTimeout(() => setDebouncedQ(value), value ? 280 : 0)
    return () => window.clearTimeout(timer)
  }, [q])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['capability-market', 'list', { q: debouncedQ, category, page }],
    // 总览标签是静态目录,不需要拉市场接口;切回市场时再取。
    enabled: tab === 'market',
    queryFn: async (): Promise<CapabilityListResponse> => {
      const r = await getCapabilities({
        page,
        page_size: PAGE_SIZE,
        category,
        q: debouncedQ,
      })
      if (!r.success || !r.data) throw new Error(r.error ?? 'load failed')
      return r.data
    },
  })

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['capability-market', 'list'] })
  }

  /** 启用 / 停用切换(幂等) */
  const handleToggle = async (c: Capability) => {
    if (actingId) return
    setActingId(c.id)
    const enable = !c.enabled
    try {
      const r = enable ? await enableCapability(c.id) : await disableCapability(c.id)
      if (r.success) {
        toast.success(
          enable ? t('enableSuccess', { name: c.name }) : t('disableSuccess', { name: c.name }),
        )
        refresh()
      } else if (r.status === 403) {
        toast.error(t('adminOnly'))
      } else {
        toast.error(r.error ?? t('actionFailed'))
      }
    } catch {
      toast.error(t('actionFailed'))
    } finally {
      setActingId(null)
    }
  }

  const items = data?.items ?? []
  const categories = data?.categories ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-5">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          {tab === 'market' ? (
            <Boxes className="h-6 w-6 text-primary" />
          ) : (
            <BadgeCheck className="h-6 w-6 text-primary" />
          )}
          <h1 className="page-title">{tab === 'market' ? t('title') : '能力总览'}</h1>
          {tab === 'market' && !isLoading && !error && (
            <Badge variant="primary">{t('count', { count: total })}</Badge>
          )}
        </div>
        <p className="text-label text-muted-foreground">
          {tab === 'market'
            ? t('subtitle')
            : '按 IHUI 落位路径整理的能力清单，成熟度按 A/B/C 标注。'}
        </p>
      </header>

      <Tabs value={tab} onValueChange={(v) => setTab(v as 'market' | 'overview')}>
        <TabsList variant="bar">
          <TabsTrigger value="market">能力市场</TabsTrigger>
          <TabsTrigger value="overview">能力总览</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === 'market' ? (
        <>
          {/* 过滤栏:关键词搜索 + 分类下拉 */}
          <div className="flex flex-col gap-2 min-[640px]:flex-row min-[640px]:items-center">
            <SearchInput
              size="lg"
              wrapperClassName="flex-1"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(1)
              }}
              placeholder={t('searchPlaceholder')}
              autoComplete="off"
            />
            <NativeSelect
              value={category}
              onChange={(e) => {
                setCategory(e.target.value)
                setPage(1)
              }}
              className="rounded-md bg-card px-3 py-2 text-body text-foreground"
              aria-label={t('category')}
            >
              <option value="">{t('allCategories')}</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </NativeSelect>
          </div>

          {isLoading && (
            <div className="flex items-center justify-center gap-2 py-8 text-body text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{t('loading')}</span>
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive/10 p-3 text-body text-destructive"
            >
              <span>{t('loadFailed')}</span>
              <Button size="sm" variant="outline" onClick={() => void refetch()}>
                {tc('retry')}
              </Button>
            </div>
          )}
          {!isLoading && !error && items.length === 0 && (
            <div className="flex flex-col items-center gap-2 rounded-lg bg-card p-6 text-center text-body text-muted-foreground">
              <span>{tc('capabilityEmpty')}</span>
              <AiAssistButton ctx={{ channel: 'list', errorCode: 'capability-market.empty' }} />
            </div>
          )}
          {!isLoading && !error && items.length > 0 && (
            <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
              {items.map((c) => (
                <CapabilityCard
                  key={c.id}
                  cap={c}
                  acting={actingId === c.id}
                  onToggle={() => void handleToggle(c)}
                />
              ))}
            </div>
          )}
          {!isLoading && !error && total > PAGE_SIZE && (
            <div className="flex items-center justify-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage(Math.max(1, page - 1))}
              >
                {tc('prevPage')}
              </Button>
              <span className="text-label text-muted-foreground">
                {tc('pageOf', { page, total: totalPages })}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                {tc('nextPage')}
              </Button>
            </div>
          )}
        </>
      ) : (
        <CapabilitiesOverview />
      )}
    </PageShell>
  )
}

/** 单条能力卡片:类型图标 / 分类 / 健康 / 权限 / 描述 / 参数数 + 启用开关 */
function CapabilityCard({
  cap,
  acting,
  onToggle,
}: {
  cap: Capability
  acting: boolean
  onToggle: () => void
}) {
  const t = useTranslations('capabilityMarket')
  const Icon = KIND_ICON[cap.kind] ?? Wrench
  const hb = healthBadge(cap.health)

  return (
    <div className="flex flex-col gap-2.5 ui-card rounded-lg border bg-card p-3 transition-colors hover:border-line-container-strong">
      <div className="flex items-start gap-2.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate section-title-sm leading-tight text-foreground">
              {cap.name}
            </span>
            <Badge variant={cap.kind === 'tool' ? 'primary' : 'default'}>
              {cap.kind === 'tool'
                ? t('kindTool')
                : cap.kind === 'resource'
                  ? t('kindResource')
                  : t('kindPrompt')}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-size-caption text-muted-foreground">
            <span>
              {t('category')}: {cap.category}
            </span>
            <Badge variant={hb.variant}>
              <hb.icon className="h-3 w-3" />
              {cap.health === 'healthy'
                ? t('healthy')
                : cap.health === 'degraded'
                  ? t('degraded')
                  : t('unhealthy')}
            </Badge>
            {cap.permission === 'admin' ? (
              <Badge variant="warning">
                <ShieldCheck className="h-3 w-3" />
                {t('adminOnly')}
              </Badge>
            ) : (
              <Badge variant="default">{t('allUsers')}</Badge>
            )}
            {cap.requires_network && (
              <span className="inline-flex items-center gap-0.5">
                <Globe className="h-3 w-3" />
                {t('networkRequired')}
              </span>
            )}
          </div>
        </div>
      </div>
      <p className="line-clamp-2 text-label leading-relaxed text-muted-foreground">
        {cap.description}
      </p>
      <div className="text-size-caption text-muted-foreground">
        {cap.params.length > 0 ? t('paramCount', { count: cap.params.length }) : t('noParams')}
      </div>
      <Button
        variant={cap.enabled ? 'outline' : 'default'}
        onClick={onToggle}
        disabled={acting}
        className="mt-auto w-full"
      >
        {acting ? (
          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
        ) : cap.enabled ? (
          <>
            <PowerOff className="mr-1.5 h-3.5 w-3.5" />
            {t('disable')}
          </>
        ) : (
          <>
            <Power className="mr-1.5 h-3.5 w-3.5" />
            {t('enable')}
          </>
        )}
      </Button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
