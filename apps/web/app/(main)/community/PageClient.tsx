// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  Bot,
  ChevronRight,
  Clock3,
  ImageIcon,
  Loader2,
  Mic,
  Plus,
  Search,
  Sparkle,
} from 'lucide-react'
import { toast } from 'sonner'
import { COMMUNITY_BANNER_FALLBACK_TONES } from '@ihui/shared/ui/community-banner-spec'

import { AgentGrid } from '../agents/AgentGrid'
import { fetchAgents, fetchCategories } from '../agents/helpers'
import type { Agent } from '../agents/types'
import { useAgent } from '@/hooks/use-agent'
import { apiOrThrow as api } from '@/lib/api'
import { toMediaImageUrl } from '@/lib/media-proxy'
import { cn } from '@/lib/utils'
import { TELEGRAM_COMMUNITY_URL } from '@/components/marketing/footer-data'

interface BannerRow {
  id?: string | number
  title?: string
  description?: string
  image?: string
  imageUrl?: string
  cover?: string
  link?: string
  linkUrl?: string
  url?: string
}

interface RecentRow {
  agentId?: string
  id?: string
  name?: string
  avatar?: string
  usedAt?: string
  useCount?: number
}

function normalizeList<T>(payload: unknown, key: string): T[] {
  if (Array.isArray(payload)) return payload as T[]
  if (payload && typeof payload === 'object') {
    const bag = payload as Record<string, unknown>
    if (Array.isArray(bag[key])) return bag[key] as T[]
    if (Array.isArray(bag.list)) return bag.list as T[]
    if (Array.isArray(bag.banner)) return bag.banner as T[]
  }
  return []
}

function AvatarDot({ src, name }: { src?: string | null; name: string }) {
  if (src) {
    return (
      <Image
        src={toMediaImageUrl(src)}
        alt={name}
        width={32}
        height={32}
        unoptimized
        className="h-8 w-8 shrink-0 rounded-full object-cover"
      />
    )
  }
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-caption font-medium text-secondary-foreground">
      {name.slice(0, 1).toUpperCase()}
    </span>
  )
}

const LEGACY_BANNER_HREFS: Record<string, string> = {
  '/recharge': '/wallet/recharge',
  '/activity/sd': '/activities',
  '/course/agent': '/learn',
}

function CommunityBannerCard({
  banner,
  fallbackLabel,
  index,
}: {
  banner: BannerRow
  fallbackLabel: string
  index: number
}) {
  const [imageFailed, setImageFailed] = React.useState(false)
  const img = toMediaImageUrl(banner.image || banner.imageUrl || banner.cover || '')
  const hasImage = !!img && !imageFailed
  // 运营侧历史 banner 仍带着已下线路径；在此做一次只读归一，避免首屏三张卡片分别落到 404。
  // 只映射已知旧链，未知链接原样保留，不改变运营后台的可编辑语义。
  const rawHref = banner.linkUrl || banner.link || banner.url || '/agents'
  const href = LEGACY_BANNER_HREFS[rawHref] ?? rawHref
  const fallbackTone =
    COMMUNITY_BANNER_FALLBACK_TONES[index % COMMUNITY_BANNER_FALLBACK_TONES.length]

  return (
    <Link
      href={href}
      className="group relative flex h-32 w-60 shrink-0 flex-col justify-end overflow-hidden rounded-lg border border-border bg-muted"
      style={{
        backgroundColor: fallbackTone,
        ...(hasImage ? {} : { borderColor: 'rgba(255,255,255,0.18)' }),
      }}
    >
      {!hasImage ? (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute -right-6 -top-7 h-24 w-24 rounded-full border border-white/15"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute right-9 top-7 h-12 w-12 rounded-full border border-white/10"
          />
          <Sparkle
            aria-hidden
            fill="currentColor"
            strokeWidth={0}
            className="pointer-events-none absolute right-3 top-1 z-10 h-9 w-9 text-white/15"
          />
        </>
      ) : null}
      {/* 只有真的解码成功才走「图 + 白字 + 底部压暗」;代理 502 / CSP 拦截时
          onError 把这张卡切成品牌深色底 + 白字 + 同心圆纹理,不再留下半截黑色遮罩。 */}
      {hasImage ? (
        <Image
          src={img}
          alt=""
          fill
          unoptimized
          loading="eager"
          sizes="240px"
          onError={() => setImageFailed(true)}
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : null}
      {hasImage ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(to top, rgba(0,0,0,0.66) 0%, rgba(0,0,0,0.34) 46%, rgba(0,0,0,0.06) 100%)',
          }}
        />
      ) : null}
      <span className="absolute inset-x-0 bottom-0 px-3 pb-2 pt-2">
        <span className="block truncate text-body font-semibold text-white">
          {banner.title || fallbackLabel}
        </span>
        {banner.description ? (
          <span className="mt-0.5 block truncate text-caption text-white/80">
            {banner.description}
          </span>
        ) : null}
      </span>
    </Link>
  )
}

export default function CommunityPageClient() {
  const t = useTranslations('community')
  const ta = useTranslations('agent')
  const tc = useTranslations('common')
  const tf = useTranslations('footer')

  const [keyword, setKeyword] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [activeCategoryId, setActiveCategoryId] = React.useState<string | null>(null)

  React.useEffect(() => {
    const tm = setTimeout(() => setDebounced(keyword.trim()), 300)
    return () => clearTimeout(tm)
  }, [keyword])

  const categoriesQuery = useQuery({
    queryKey: ['community', 'categories'],
    queryFn: fetchCategories,
  })

  const agentsQuery = useQuery({
    queryKey: ['community', 'agents', debounced, activeCategoryId],
    queryFn: () =>
      fetchAgents({ page: 1, keyword: debounced, categoryId: activeCategoryId ?? 'all' }),
  })

  const bannerQuery = useQuery({
    queryKey: ['community', 'banners'],
    queryFn: async () => {
      const raw = await api<unknown>('/api/content/banner/list?position=home&status=1')
      return normalizeList<BannerRow>(raw, 'list').filter((b) => b.image || b.imageUrl || b.cover)
    },
  })

  const recentQuery = useQuery({
    queryKey: ['community', 'recent'],
    queryFn: async () => {
      const raw = await api<unknown>('/api/agents/use-history')
      return normalizeList<RecentRow>(raw, 'list').slice(0, 8)
    },
    retry: false,
  })

  const { agents: myAgents, loading: myLoading, fetchAgents: fetchMyAgents } = useAgent()

  React.useEffect(() => {
    void fetchMyAgents()
  }, [fetchMyAgents])

  const categories = categoriesQuery.data?.list ?? []
  const agents: Agent[] = agentsQuery.data?.list ?? []
  const banners = bannerQuery.data ?? []
  const recent = recentQuery.data ?? []

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-4">
      <header className="space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-display font-bold text-foreground">{t('title')}</h1>
            <p className="mt-1 text-body text-muted-foreground">{t('subtitle')}</p>
          </div>
          <Link
            href="/plaza/new"
            className="ui-control mt-1 inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-body text-foreground transition-colors hover:bg-secondary/60"
          >
            <Plus className="h-4 w-4" />
            {t('posts')}
          </Link>
        </div>
        {/* 对齐小程序 pages/community 的 InputArea:右侧两个入口只提示「完整版使用」,
            不假装可点(小程序端同一句提示,web 端不另造交互) */}
        <div className="flex items-center gap-2">
          <div className="relative block min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="ui-control h-10 w-full rounded-md border border-border bg-card pl-10 pr-16 text-body text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <span className="absolute right-1 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
              <button
                type="button"
                onClick={() => toast.info(t('voiceHint'))}
                title={t('voiceHint')}
                aria-label={t('voiceHint')}
                className="flex h-10 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <Mic className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => toast.info(t('imageHint'))}
                title={t('imageHint')}
                aria-label={t('imageHint')}
                className="flex h-10 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <ImageIcon className="h-4 w-4" />
              </button>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setKeyword((k) => k.trim())}
            aria-label={t('searchPlaceholder')}
            className="ui-control flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-opacity hover:opacity-90"
          >
            <Search className="h-4 w-4" />
          </button>
        </div>
      </header>

      <a
        href={TELEGRAM_COMMUNITY_URL}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="community-telegram-entry"
        className="flex items-center justify-between gap-3 rounded-lg bg-cta px-4 py-3 text-cta-foreground transition-opacity hover:opacity-90"
      >
        <span className="flex min-w-0 items-center gap-3">
          <Image
            src="/footer/tuiguangpingtai/telegram-72.png"
            alt=""
            width={20}
            height={20}
            className="h-5 w-5 shrink-0 object-contain dark:invert"
          />
          <span className="min-w-0">
            <span className="block truncate text-body font-semibold">
              {tf('telegramCommunityTitle')}
            </span>
            <span className="block truncate text-caption opacity-70">
              {tf('telegramCommunityDesc')}
            </span>
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 opacity-70" aria-hidden="true" />
      </a>

      {banners.length > 0 ? (
        <section aria-label={t('banners')} className="flex gap-3 overflow-x-auto pb-1">
          {banners.slice(0, 6).map((b, i) => (
            <CommunityBannerCard
              key={b.id ?? i}
              banner={b}
              fallbackLabel={t('banners')}
              index={i}
            />
          ))}
        </section>
      ) : null}

      {categories.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-heading font-semibold text-foreground">{t('categories')}</h2>
          <div className="flex flex-wrap gap-2">
            {categories.slice(0, 12).map((c) => {
              const active = activeCategoryId === c.categoryId
              return (
                <button
                  key={c.categoryId}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setActiveCategoryId((prev) => (prev === c.categoryId ? null : c.categoryId))
                  }
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-body transition-colors',
                    active
                      ? 'border-stroke-selected bg-cta text-cta-foreground'
                      : 'border-stroke-default bg-card text-foreground hover:bg-secondary/60',
                  )}
                >
                  {/* 分类接口的 icon 是语义名(code/edit/...),不是图片 URL;
                      旧实现塞进 <img> 会留下 16px 空白占位,这里只渲染文字,与小程序一致 */}
                  {c.name}
                </button>
              )
            })}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-heading font-semibold text-foreground">{t('recent')}</h2>
          <Link
            href="/agents"
            className="inline-flex items-center gap-1 text-body text-muted-foreground hover:text-foreground"
          >
            {tc('more')}
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        {recentQuery.isLoading ? (
          <div className="flex items-center text-body text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {ta('loading')}
          </div>
        ) : recent.length > 0 ? (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {recent.map((r, i) => {
              const id = String(r.agentId || r.id || '')
              const name = r.name || t('unknownAgent')
              return (
                <Link
                  key={id || i}
                  href={id ? `/agents/${id}` : '/agents'}
                  className="flex w-56 shrink-0 items-center gap-2 rounded-lg border border-border bg-card p-2 transition-colors hover:bg-secondary/40"
                >
                  <AvatarDot src={r.avatar} name={name} />
                  <span className="min-w-0">
                    <span className="block truncate text-body text-foreground">{name}</span>
                    <span className="flex items-center gap-1 text-caption text-muted-foreground">
                      <Clock3 className="h-3 w-3" />
                      {t('recentHint')}
                    </span>
                  </span>
                </Link>
              )
            })}
          </div>
        ) : (
          <p className="text-body text-muted-foreground">{t('recentEmpty')}</p>
        )}
      </section>

      {myLoading || myAgents.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-heading font-semibold text-foreground">{t('myAgents')}</h2>
            <Link
              href="/agents/my"
              className="inline-flex items-center gap-1 text-body text-muted-foreground hover:text-foreground"
            >
              {tc('more')}
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          {myLoading ? (
            <div className="flex items-center text-body text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {ta('loading')}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {myAgents.slice(0, 8).map((a) => (
                <Link
                  key={a.id}
                  href={`/agents/${a.id}`}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-body text-foreground transition-colors hover:bg-secondary/60"
                >
                  <Bot className="h-4 w-4 text-muted-foreground" />
                  {a.name}
                </Link>
              ))}
            </div>
          )}
        </section>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-heading font-semibold text-foreground">{t('recommended')}</h2>
          <Link
            href="/agents"
            className="inline-flex items-center gap-1 text-body text-muted-foreground hover:text-foreground"
          >
            {tc('more')}
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        <AgentGrid agents={agents} isLoading={agentsQuery.isLoading} error={agentsQuery.error} />
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
