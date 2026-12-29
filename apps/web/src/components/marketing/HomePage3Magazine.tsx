// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  FileText,
  Info,
  Megaphone,
  RefreshCw,
  Smartphone,
  Sparkles,
  Wrench,
} from 'lucide-react'
import { Loading, Button, Card } from '@ihui/ui-react'
import { apiOrThrow, fetchApi, unwrapApiResultValue as unwrap } from '@/lib/api'
import { formatDateByTemplate } from '@ihui/shared'
import { toMediaImageUrl } from '@/lib/media-proxy'
import { ViewMoreLink } from '@/components/common/view-more-link'
import { usePlatformUpdates } from '@/hooks/use-announcements'
import type { PlatformUpdateKind } from '@/hooks/use-announcements'

interface NewsItem {
  id: string
  title: string
  coverImage?: string | null
  authorName?: string | null
  createdAt?: string
  categoryName?: string | null
}

type TabKey = 'platform' | 'external'

/** 「外部资讯」只展示外部行业新闻;平台动态 Tab 走官方公告与功能更新数据源 */
const EXTERNAL_NEWS_CATEGORIES = [
  '科技前沿',
  '教育创新',
  '金融科技',
  '医疗健康',
  '机器人产业',
  'AI 艺术',
  '创业投资',
  '政策法规',
]

interface CardItem {
  id: string
  title: string
  href?: string
  coverImage?: string | null
  summary?: string
  tag: string
  meta: string
  date?: string
  icon: React.ComponentType<{ className?: string }>
  showTagOnCover?: boolean
}

type PlatformTagKey =
  | 'platformTagFeature'
  | 'platformTagVersion'
  | 'platformTagWarning'
  | 'platformTagMaintenance'
  | 'platformTagNotice'
  | 'platformTagUpdate'

type PlatformHintKey =
  | 'platformHintVersion'
  | 'platformHintFeature'
  | 'platformHintUpdate'
  | 'platformHintWarning'
  | 'platformHintMaintenance'
  | 'platformHintNotice'

const PLATFORM_KIND_VISUALS: Record<
  PlatformUpdateKind,
  {
    tagKey: PlatformTagKey
    hintKey: PlatformHintKey
    icon: React.ComponentType<{ className?: string }>
  }
> = {
  'app-update': {
    tagKey: 'platformTagVersion',
    hintKey: 'platformHintVersion',
    icon: Smartphone,
  },
  feature: { tagKey: 'platformTagFeature', hintKey: 'platformHintFeature', icon: Sparkles },
  update: { tagKey: 'platformTagUpdate', hintKey: 'platformHintUpdate', icon: Megaphone },
  warning: { tagKey: 'platformTagWarning', hintKey: 'platformHintWarning', icon: AlertTriangle },
  maintenance: {
    tagKey: 'platformTagMaintenance',
    hintKey: 'platformHintMaintenance',
    icon: Wrench,
  },
  notice: { tagKey: 'platformTagNotice', hintKey: 'platformHintNotice', icon: Info },
}

function cardLinkClass(interactive: boolean, surface: 'card' | 'muted' = 'card'): string {
  return `group relative flex overflow-hidden rounded-lg border border-line-container ${
    surface === 'muted' ? 'bg-muted' : 'bg-card'
  }${interactive ? ' transition-colors hover:bg-primary/5' : ''}`
}

/** 外部封面图可能因防盗链/源站失效加载失败;失败时降级为中性图标卡,不露出破图与 alt 文本。 */
function useImageFallback(src?: string | null) {
  const key = src ?? ''
  const [failedKey, setFailedKey] = React.useState<string | null>(null)
  const ok = Boolean(key) && failedKey !== key
  const onError = React.useCallback(() => setFailedKey(key), [key])
  return { ok, onError }
}

function CardCover({
  item,
  sizes,
  iconClass,
  hasImage = true,
  onImageError,
}: {
  item: CardItem
  sizes: string
  iconClass: string
  hasImage?: boolean
  onImageError?: () => void
}) {
  if (item.coverImage && hasImage) {
    return (
      <Image
        src={toMediaImageUrl(item.coverImage)}
        alt=""
        fill
        unoptimized
        loading="eager"
        referrerPolicy="no-referrer"
        onError={onImageError}
        className="object-cover transition-transform duration-500 group-hover:scale-105"
        sizes={sizes}
      />
    )
  }
  const Icon = item.icon
  return (
    <div className="flex h-full w-full items-center justify-center bg-muted">
      <Icon className={iconClass} aria-hidden="true" />
    </div>
  )
}

function HeroCard({ item }: { item: CardItem }) {
  const Icon = item.icon
  const image = useImageFallback(item.coverImage)
  const body = image.ok ? (
    <>
      <div className="absolute inset-0">
        <CardCover
          item={item}
          sizes="(min-width: 1024px) 60vw, 100vw"
          iconClass="h-12 w-12"
          hasImage={image.ok}
          onImageError={image.onError}
        />
        <div className="absolute inset-0 bg-black/50 transition-colors group-hover:bg-black/60" />
      </div>
      <div className="relative z-10 mt-auto flex flex-col gap-1.5 p-3">
        <span className="inline-flex w-fit items-center ui-card rounded-lg bg-card px-2.5 py-1 text-label font-semibold uppercase tracking-wider text-foreground">
          {item.tag}
        </span>
        <h3 className="line-clamp-2 text-lg font-bold leading-tight text-white min-[1024px]:text-heading">
          {item.title}
        </h3>
        <div className="flex items-center gap-2 text-label text-white/85">
          <span className="truncate">{item.meta}</span>
          {item.date && (
            <>
              <span className="text-white/40">·</span>
              <time className="flex-shrink-0 text-white/70">
                {formatDateByTemplate(item.date, 'YYYY-MM-DD')}
              </time>
            </>
          )}
        </div>
      </div>
    </>
  ) : (
    <div className="relative z-10 flex h-full w-full flex-col p-4">
      <Icon
        className="pointer-events-none absolute -right-2 top-1/2 h-32 w-32 -translate-y-1/2 text-foreground/5"
        aria-hidden="true"
      />
      <div className="relative flex items-start justify-between gap-2">
        <span className="inline-flex w-fit items-center rounded-lg bg-card px-2.5 py-1 text-label font-semibold tracking-wider text-foreground/80">
          {item.tag}
        </span>
      </div>
      <div className="relative mt-auto flex flex-col gap-2">
        <h3 className="line-clamp-3 text-lg font-bold leading-tight text-foreground min-[1024px]:text-heading">
          {item.title}
        </h3>
        {item.summary && (
          <p className="line-clamp-2 text-label leading-relaxed text-muted-foreground">
            {item.summary}
          </p>
        )}
        <div className="flex items-center gap-2 text-label text-muted-foreground">
          <span className="truncate">{item.meta}</span>
          {item.date && (
            <>
              <span className="text-muted-foreground/40">·</span>
              <time className="flex-shrink-0 text-muted-foreground/70">
                {formatDateByTemplate(item.date, 'YYYY-MM-DD')}
              </time>
            </>
          )}
        </div>
      </div>
    </div>
  )
  const className = `${cardLinkClass(Boolean(item.href), image.ok ? 'card' : 'muted')} h-full min-h-[220px]`
  return item.href ? (
    <Link href={item.href} prefetch={false} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}

function SideCard({ item }: { item: CardItem }) {
  const image = useImageFallback(item.coverImage)
  const body = (
    <>
      <div className="relative h-24 w-full overflow-hidden bg-muted">
        <CardCover
          item={item}
          sizes="(min-width: 1024px) 40vw, 100vw"
          iconClass="h-8 w-8"
          hasImage={image.ok}
          onImageError={image.onError}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 p-2.5">
        <span className="inline-flex w-fit items-center rounded bg-muted px-1.5 py-[calc(var(--spacing-2xs)_-_1px)] text-label font-semibold uppercase tracking-wider text-foreground/80">
          {item.tag}
        </span>
        <h3 className="line-clamp-2 text-label font-semibold leading-snug">{item.title}</h3>
        <div className="mt-auto flex items-center justify-between gap-1.5">
          <p className="truncate text-label text-muted-foreground">{item.meta}</p>
          {item.date && (
            <time className="flex-shrink-0 text-label text-muted-foreground/70">
              {formatDateByTemplate(item.date, 'YYYY-MM-DD')}
            </time>
          )}
        </div>
      </div>
    </>
  )
  const className = `${cardLinkClass(Boolean(item.href))} flex-1 flex-col`
  return item.href ? (
    <Link href={item.href} prefetch={false} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}

function MiniCard({ item }: { item: CardItem }) {
  const image = useImageFallback(item.coverImage)
  const body = (
    <>
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
        <CardCover
          item={item}
          sizes="(min-width: 1024px) 25vw, 50vw"
          iconClass="h-6 w-6"
          hasImage={image.ok}
          onImageError={image.onError}
        />
        {item.showTagOnCover && (
          <span className="absolute left-1.5 top-1.5 rounded bg-card/90 px-1.5 py-[calc(var(--spacing-2xs)_-_1px)] text-label font-semibold tracking-wider text-foreground/80">
            {item.tag}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 p-2">
        <h4 className="line-clamp-2 text-label font-semibold leading-snug">{item.title}</h4>
        <div className="mt-auto flex items-center justify-between gap-1">
          <p className="truncate text-label text-muted-foreground">{item.meta}</p>
          {item.date && (
            <time className="flex-shrink-0 text-label text-muted-foreground/70">
              {formatDateByTemplate(item.date, 'YYYY-MM-DD')}
            </time>
          )}
        </div>
      </div>
    </>
  )
  const className = `${cardLinkClass(Boolean(item.href))} flex-col`
  return item.href ? (
    <Link href={item.href} prefetch={false} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}

function Skeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-[1.6fr_1fr]">
        <div className="h-[300px] animate-pulse rounded-xl bg-muted min-[768px]:h-[340px]" />
        <div className="flex flex-col gap-4">
          <div className="h-[160px] animate-pulse rounded-lg bg-muted" />
          <div className="h-[160px] animate-pulse rounded-lg bg-muted" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-md bg-muted" />
        ))}
      </div>
    </div>
  )
}

export function HomePage3Magazine() {
  const t = useTranslations('marketing.magazine')
  const tc = useTranslations('common')
  const [activeTab, setActiveTab] = React.useState<TabKey>('platform')
  const isPlatform = activeTab === 'platform'

  // 平台动态 = 智汇AI 官方公告 + 版本更新/功能上新(自动动态);与外部新闻彻底分源。
  const platform = usePlatformUpdates()

  // 2026-08-12 新增:拉取 status 端点拿"今日生成 / 最后更新时间"用于 header 文案。
  // 仅外部资讯 Tab 需要,失败时静默降级(不显示),不影响主列表展示。
  const { data: status } = useQuery<{
    lastGeneratedAt: string | null
    draftLast24h: number
    publishedLast24h: number
  }>({
    queryKey: ['marketing', 'magazine', 'status'],
    queryFn: async () =>
      unwrap<{
        lastGeneratedAt: string | null
        draftLast24h: number
        publishedLast24h: number
      }>(await fetchApi('/api/admin/news/status')),
    retry: 1,
    staleTime: 3 * 60 * 1000,
    refetchInterval: 3 * 60 * 1000,
    refetchOnWindowFocus: true,
    // 默认展示「平台动态」，外部资讯状态与资讯池只有切到外部 Tab 才需要；
    // 首屏不再白白下载 200KB+ 资讯列表与请求后台状态接口。
    enabled: !isPlatform,
  })

  const {
    data: allItems = [],
    isLoading: newsLoading,
    isError: newsError,
    isRefetching: newsRefetching,
    refetch: newsRefetch,
  } = useQuery<NewsItem[]>({
    queryKey: ['marketing', 'magazine'],
    queryFn: async () => {
      // pageSize=100 拉满:外部资讯分类多,需要足够大的资讯池避免小分类被截断
      // 2026-12-21:失败必须抛错而不是返回 [],否则后台 5 分钟刷新偶尔超时会把已展示的资讯
      // 清成"暂无内容";抛错后 React Query 重试并借 placeholderData 保留上次成功列表。
      const data = await apiOrThrow<{ list: NewsItem[] }>('/api/news/articles?pageSize=100')
      return data.list ?? []
    },
    // 2026-08-12 改(用户反馈"div 没内容显示"根因):
    // 之前 retry: false + 无 refetchOnReconnect,导致首次访问时如果 api server
    // 没起来(典型场景:用户先开 web dev server 8801,api server 8802 还没起),
    // fetchApi 失败 → allItems = [] → "暂无内容"占位 → 用户刷新看不到数据恢复。
    // 改成 retry: 2 + refetchOnReconnect + refetchOnWindowFocus,等 api 起来后
    // (网络重连 / 窗口切回)能自动重新拉取,无需用户手动 hard refresh。
    // 2026-08-21 根治(空数据不复位 Bug2):
    // - placeholderData: 重试/低优先级 refetch 失败时保留上一次成功数据(stale-while-revalidate),
    //   不因刷新失败把已展示数据闪回"暂无内容"占位。
    // - isError + 重试按钮:仅当从未成功过(api server 未起 / 网络失败,retry 耗尽)时,
    //   展示明确错误提示 + 手动"重试",替代误导性的"暂无内容";api 恢复后点重试即可恢复数据。
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
    placeholderData: (prev) => prev,
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
    enabled: !isPlatform,
  })

  const formatRelTime = (diffMin: number) =>
    diffMin < 1
      ? t('agoJustNow')
      : diffMin < 60
        ? t('agoMinutes', { count: diffMin })
        : diffMin < 60 * 24
          ? t('agoHours', { count: Math.floor(diffMin / 60) })
          : t('agoDays', { count: Math.floor(diffMin / 60 / 24) })

  const newsHeaderMeta = React.useMemo(() => {
    if (!status) return null
    const todayTotal = (status.draftLast24h ?? 0) + (status.publishedLast24h ?? 0)
    const last = status.lastGeneratedAt ? new Date(status.lastGeneratedAt) : null
    if (!last || Number.isNaN(last.getTime())) return null
    const diffMin = Math.max(0, Math.floor((Date.now() - last.getTime()) / 60000))
    return { todayTotal, diffMin }
  }, [status])

  const platformHeaderMeta = React.useMemo(() => {
    if (platform.items.length === 0) return null
    const latest = platform.items.reduce((max, item) => {
      const ts = item.publishedAt ? Date.parse(item.publishedAt) : Number.NaN
      return Number.isFinite(ts) && ts > max ? ts : max
    }, 0)
    return {
      count: platform.items.length,
      diffMin: latest > 0 ? Math.max(0, Math.floor((Date.now() - latest) / 60000)) : null,
    }
  }, [platform.items])

  const externalItems = React.useMemo(
    () =>
      allItems.filter(
        (item) =>
          item.categoryName !== null &&
          item.categoryName !== undefined &&
          EXTERNAL_NEWS_CATEGORIES.includes(item.categoryName),
      ),
    [allItems],
  )

  const newsCards = React.useMemo<CardItem[]>(
    () =>
      externalItems.map((item, index) => ({
        id: item.id,
        title: item.title,
        href: `/news/${item.id}`,
        coverImage: item.coverImage,
        tag: index === 0 ? t('tagHot') : t('tagNews'),
        meta: item.authorName || item.title,
        date: item.createdAt,
        icon: FileText,
      })),
    [externalItems, t],
  )

  const platformCards = React.useMemo<CardItem[]>(
    () =>
      platform.items.map((item) => {
        const visual = PLATFORM_KIND_VISUALS[item.kind]
        return {
          id: item.id,
          title: item.title,
          href: item.href,
          summary: item.summary ?? t(visual.hintKey),
          tag: t(visual.tagKey),
          meta: t('platformAuthor'),
          date: item.publishedAt,
          icon: visual.icon,
          showTagOnCover: true,
        }
      }),
    [platform.items, t],
  )

  const activeCards = isPlatform ? platformCards : newsCards
  const activeLoading = isPlatform ? platform.isLoading : newsLoading
  const activeError = isPlatform ? platform.isError : newsError
  const activeRefetching = isPlatform ? platform.isRefetching : newsRefetching
  const activeRefetch = () => {
    if (isPlatform) platform.refetch()
    else void newsRefetch()
  }

  const hero = activeCards[0]
  // 高信息密度布局:1 张头条 + 2 张侧栏卡 + 最多 4 张底部小卡;不足时按实际条数自适应。
  const sideItems = activeCards.slice(1, 3)
  const listItems = activeCards.slice(3, 7)
  const miniGridCols =
    listItems.length >= 4
      ? 'grid-cols-2 min-[640px]:grid-cols-4'
      : listItems.length === 3
        ? 'grid-cols-1 min-[640px]:grid-cols-3'
        : 'grid-cols-1 min-[640px]:grid-cols-2'

  const tabClass = (key: TabKey) =>
    activeTab === key
      ? 'rounded-md bg-card px-4 py-1.5 text-sm font-semibold text-foreground shadow-elevation-sm'
      : 'rounded-md px-4 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground'

  // 2026-07-20 改(自适应 v4,根因):根容器改 flex flex-1 flex-col,让它在 page4
  // wrapper (flex-1 min-h-0) 内撑开 = 视口 - footer 自然高度。
  // - 中间 Card / grid 区域继承 flex-1,占满 magazine 容器剩余空间;
  // - 「更多」链接(共享 ViewMoreLink)用 mt-auto 贴底,跟 footer 顶边无缝衔接;
  // - 之前缺 flex-1,根容器高度 = 内容自然高度 (~140px),container 撑到
  //   ~500px,导致 Card 下方 ~360px 大空白 (用户反馈"大量空余空间" 根因)。
  // 2026-08-12 改(根治 section 嵌套违规):根容器从 <section> 改为 <div>。
  // - 此前根是 <section> 时,外层 MagazineSection 根也是 <section>(HTML5 不允许 section 嵌套),
  //   浏览器对嵌套 section 的 scroll-snap 计算/aria 树构建会异常,导致 page-7 内部内容
  //   "跑"到最后一个分页(实际是嵌套 section 被 snap 视为独立分页单元,scrollIntoView 命中后
  //   继续向下滚到嵌套 section 的某个位置);
  // - 改为 <div> 后,scroll-snap 唯一识别外层 page-7,所有内容严格归属 page-7;
  // - <section> 嵌套属于内容分组,根容器用 <div> 不影响语义(magazine 已由外层
  //   MagazineSection 的 <section id="home-page-7"> 提供 a11y 标签)。
  return (
    <div className="flex flex-1 flex-col space-y-4">
      <header className="flex flex-col items-center gap-3 text-center">
        <div className="flex flex-col items-center gap-1">
          <p className="font-edix text-size-badge font-semibold uppercase tracking-[0.25em] text-muted-foreground">
            {t('titleEn')}
          </p>
          <h2 className="page-title justify-center min-[768px]:text-3xl">{t('title')}</h2>
          <p className="text-label text-muted-foreground min-[768px]:text-body">{t('subtitle')}</p>
          {/* 平台动态:官方公告与功能上新条数 + 最近更新时间;外部资讯:今日精选 + 最后更新 */}
          {isPlatform && platformHeaderMeta ? (
            <p className="flex items-center gap-1.5 text-label text-muted-foreground/70">
              <span className="inline-flex h-1.5 w-1.5 rounded-full bg-foreground/50" />
              <span>{t('platformCount', { count: platformHeaderMeta.count })}</span>
              {platformHeaderMeta.diffMin !== null && (
                <>
                  <span className="text-muted-foreground/40">·</span>
                  <span>
                    {t('lastUpdated', { time: formatRelTime(platformHeaderMeta.diffMin) })}
                  </span>
                </>
              )}
            </p>
          ) : !isPlatform && newsHeaderMeta ? (
            <p className="flex items-center gap-1.5 text-label text-muted-foreground/70">
              <span className="inline-flex h-1.5 w-1.5 rounded-full bg-foreground/50" />
              <span>{t('todayCount', { count: newsHeaderMeta.todayTotal })}</span>
              <span className="text-muted-foreground/40">·</span>
              <span>{t('lastUpdated', { time: formatRelTime(newsHeaderMeta.diffMin) })}</span>
            </p>
          ) : null}
        </div>
        <div
          className="inline-flex gap-0.5 rounded-lg bg-muted p-0.5"
          role="group"
          aria-label={t('title')}
        >
          <Button
            variant="bare"
            size="auto"
            type="button"
            aria-pressed={activeTab === 'platform'}
            data-testid="magazine-tab-platform"
            onClick={() => setActiveTab('platform')}
            className={tabClass('platform')}
          >
            {t('tabPlatform')}
          </Button>
          <Button
            variant="bare"
            size="auto"
            type="button"
            aria-pressed={activeTab === 'external'}
            data-testid="magazine-tab-external"
            onClick={() => setActiveTab('external')}
            className={tabClass('external')}
          >
            {t('tabExternal')}
          </Button>
        </div>
      </header>

      {activeLoading ? (
        <Skeleton />
      ) : activeError && activeCards.length === 0 ? (
        <Card className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 text-body text-muted-foreground">
          <p>{t('error')}</p>
          <Button
            variant="outline"
            type="button"
            onClick={activeRefetch}
            disabled={activeRefetching}
            data-testid="magazine-retry"
            className="inline-flex items-center gap-1.5 rounded-md border border-line-container px-3 py-1.5 text-label font-medium transition-colors hover:bg-accent hover:text-foreground disabled:opacity-60"
          >
            {activeRefetching ? (
              <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {t('retry')}
          </Button>
        </Card>
      ) : activeCards.length === 0 ? (
        <Card className="flex min-h-0 flex-1 items-center justify-center text-body text-muted-foreground">
          {t('empty')}
        </Card>
      ) : activeCards.length < 3 ? (
        <div className="flex flex-1 flex-col gap-3">
          <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-4">
            {activeCards.map((item) => (
              <MiniCard key={item.id} item={item} />
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-center gap-4">
          <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-[1.6fr_1fr]">
            {hero && <HeroCard item={hero} />}
            <div className="flex flex-col gap-4">
              {sideItems.map((item) => (
                <SideCard key={item.id} item={item} />
              ))}
            </div>
          </div>
          {listItems.length > 0 && (
            <div className={`grid gap-3 ${miniGridCols}`}>
              {listItems.map((item) => (
                <MiniCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2026-07-20 改:mt-auto 推到底部,贴齐 magazine 容器底边 = footer 顶边,
          配合根容器 flex-1,空数据时 Card 已占满中间空间,链接紧跟 Card 下方
          不再悬空。 */}
      <div className="mt-auto flex justify-end pt-2">
        <ViewMoreLink label={tc('more')} href={isPlatform ? '/news/announcements' : '/news'} />
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
