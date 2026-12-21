// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { FileText, Loader2, RefreshCw } from 'lucide-react'
import { Button, Card } from '@ihui/ui-react'
import { apiOrThrow, fetchApi, unwrapApiResultValue as unwrap } from '@/lib/api'
import { formatDateByTemplate } from '@ihui/shared'
import { toMediaImageUrl } from '@/lib/media-proxy'
import { ViewMoreLink } from '@/components/common/view-more-link'

interface NewsItem {
  id: string
  title: string
  coverImage?: string | null
  authorName?: string | null
  createdAt?: string
  categoryName?: string | null
}

type TabKey = 'platform' | 'external'

const TAB_CATEGORY_MAP: Record<TabKey, string[]> = {
  platform: ['AI 模型发布', 'AI 学术前沿', 'AI 产业动态', 'AI 安全与治理'],
  external: [
    '科技前沿',
    '教育创新',
    '金融科技',
    '医疗健康',
    '机器人产业',
    'AI 艺术',
    '创业投资',
    '政策法规',
  ],
}

function HeroCard({ item, tag }: { item: NewsItem; tag: string }) {
  return (
    <Link
      href={`/news/${item.id}`}
      prefetch={false}
      className="group relative flex h-full min-h-[220px] overflow-hidden rounded-lg border border-line-container bg-card transition-colors hover:bg-primary/5 min-[768px]:min-h-[300px]"
    >
      <div className="absolute inset-0">
        {item.coverImage ? (
          <Image
            src={toMediaImageUrl(item.coverImage)}
            alt={item.title}
            fill
            unoptimized
            loading="eager"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(min-width: 1024px) 60vw, 100vw"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-muted">
            <FileText className="h-12 w-12 text-muted-foreground/30" />
          </div>
        )}
        <div className="absolute inset-0 bg-black/50 transition-colors group-hover:bg-black/60" />
      </div>
      <div className="relative z-10 mt-auto flex flex-col gap-1.5 p-3">
        <span className="inline-flex w-fit items-center ui-card rounded-lg bg-card px-2.5 py-1 text-label font-semibold uppercase tracking-wider text-foreground">
          {tag}
        </span>
        <h3 className="line-clamp-2 text-lg font-bold leading-tight text-white min-[1024px]:text-heading">
          {item.title}
        </h3>
        <div className="flex items-center gap-2 text-label text-white/85">
          <span className="truncate">{item.authorName || item.title}</span>
          {item.createdAt && (
            <>
              <span className="text-white/40">·</span>
              <time className="flex-shrink-0 text-white/70">
                {formatDateByTemplate(item.createdAt, 'YYYY-MM-DD')}
              </time>
            </>
          )}
        </div>
      </div>
    </Link>
  )
}

function SideCard({ item, tag }: { item: NewsItem; tag: string }) {
  return (
    <Link
      href={`/news/${item.id}`}
      prefetch={false}
      className="group flex flex-1 flex-col overflow-hidden rounded-lg border border-line-container bg-card transition-colors hover:bg-primary/5"
    >
      <div className="relative h-24 w-full overflow-hidden bg-muted min-[768px]:h-40">
        {item.coverImage ? (
          <Image
            src={toMediaImageUrl(item.coverImage)}
            alt={item.title}
            fill
            unoptimized
            loading="eager"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(min-width: 1024px) 40vw, 100vw"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-muted">
            <FileText className="h-8 w-8 text-muted-foreground/30" />
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 p-2.5">
        <span className="inline-flex w-fit items-center rounded bg-muted px-1.5 py-px text-label font-semibold uppercase tracking-wider text-foreground/80">
          {tag}
        </span>
        <h3 className="line-clamp-2 text-label font-semibold leading-snug">{item.title}</h3>
        <div className="mt-auto flex items-center justify-between gap-1.5">
          <p className="truncate text-label text-muted-foreground">
            {item.authorName || item.title}
          </p>
          {item.createdAt && (
            <time className="flex-shrink-0 text-label text-muted-foreground/70">
              {formatDateByTemplate(item.createdAt, 'YYYY-MM-DD')}
            </time>
          )}
        </div>
      </div>
    </Link>
  )
}

function MiniCard({ item }: { item: NewsItem }) {
  return (
    <Link
      href={`/news/${item.id}`}
      prefetch={false}
      className="group flex flex-col overflow-hidden rounded-lg border border-line-container bg-card transition-colors hover:bg-primary/5"
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
        {item.coverImage ? (
          <Image
            src={toMediaImageUrl(item.coverImage)}
            alt={item.title}
            fill
            unoptimized
            loading="eager"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(min-width: 1024px) 25vw, 50vw"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-muted">
            <FileText className="h-6 w-6 text-muted-foreground/30" />
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 p-2">
        <h4 className="line-clamp-2 text-label font-semibold leading-snug">{item.title}</h4>
        <div className="mt-auto flex items-center justify-between gap-1">
          <p className="truncate text-label text-muted-foreground">
            {item.authorName || item.title}
          </p>
          {item.createdAt && (
            <time className="flex-shrink-0 text-label text-muted-foreground/70">
              {formatDateByTemplate(item.createdAt, 'YYYY-MM-DD')}
            </time>
          )}
        </div>
      </div>
    </Link>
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

  // 2026-08-12 新增:拉取 status 端点拿"今日生成 / 最后更新时间"用于 header 文案。
  // 失败时静默降级(不显示),不影响主列表展示。3 分钟 stale,1 次重试,避免冷启动抖动。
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
  })

  const {
    data: allItems = [],
    isLoading,
    isError,
    isRefetching,
    refetch,
  } = useQuery<NewsItem[]>({
    queryKey: ['marketing', 'magazine'],
    queryFn: async () => {
      // pageSize=100 拉满(articlesQuerySchema 上限 100):前端按 TAB_CATEGORY_MAP 分类过滤,
      // 若只拉 50 条,排序靠后的小分类(AI 学术前沿 / AI 安全与治理)会被截断,tab 过滤后永远为空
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
  })

  const headerMeta = React.useMemo(() => {
    if (!status) return null
    const todayTotal = (status.draftLast24h ?? 0) + (status.publishedLast24h ?? 0)
    const last = status.lastGeneratedAt ? new Date(status.lastGeneratedAt) : null
    if (!last || Number.isNaN(last.getTime())) return null
    const diffMin = Math.max(0, Math.floor((Date.now() - last.getTime()) / 60000))
    return { todayTotal, diffMin }
  }, [status])

  const relTime = headerMeta
    ? headerMeta.diffMin < 1
      ? t('agoJustNow')
      : headerMeta.diffMin < 60
        ? t('agoMinutes', { count: headerMeta.diffMin })
        : headerMeta.diffMin < 60 * 24
          ? t('agoHours', { count: Math.floor(headerMeta.diffMin / 60) })
          : t('agoDays', { count: Math.floor(headerMeta.diffMin / 60 / 24) })
    : ''

  const items = React.useMemo(() => {
    const categories = TAB_CATEGORY_MAP[activeTab]
    // categoryName 类型为 string | null | undefined(可选属性),必须同时排除 null 与 undefined
    // 才能安全传给 categories.includes(string) —— 不能只写 !== null(会漏 undefined),也不能用 !=(违反 eqeqeq)
    return allItems.filter(
      (item) =>
        item.categoryName !== null &&
        item.categoryName !== undefined &&
        categories.includes(item.categoryName),
    )
  }, [allItems, activeTab])

  const hero = items[0]
  // 2026-08-12 改(方案 B — footer 完整显示在视口内):listItems 0 + sideCount 2 → 1
  // 去掉整行 miniCard + 一张侧边卡,magazine 区域总高 1042px → ≤ 742px,
  // page-7 section ≤ main 视口 742px,footer 在 page-7 视口内完整显示
  // (用户选 B 确认);保留 hero + 1 张侧边卡的核心信息密度。
  const targetList = 0
  const availAfterHero = items.length - 1
  const sideCount = Math.min(1, Math.max(0, availAfterHero - targetList))
  const sideItems = items.slice(1, 1 + sideCount)
  const listItems: typeof items = []

  const tabClass = (key: TabKey) =>
    activeTab === key
      ? 'rounded-md bg-card px-4 py-1.5 text-sm font-medium text-foreground'
      : 'rounded-md px-4 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-card hover:text-foreground'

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
          {/* 2026-08-12 新增:展示"今日精选 X 条 / 最后更新 Y 分钟前"
              headerMeta 来自 /api/admin/news status 端点(LLM 自动生成统计)。
              没数据(status 加载失败/无生成)时整段不渲染,保持视觉简洁。 */}
          {headerMeta && (
            <p className="flex items-center gap-1.5 text-label text-muted-foreground/70">
              <span className="inline-flex h-1.5 w-1.5 rounded-full bg-foreground/50" />
              <span>{t('todayCount', { count: headerMeta.todayTotal })}</span>
              <span className="text-muted-foreground/40">·</span>
              <span>{t('lastUpdated', { time: relTime })}</span>
            </p>
          )}
        </div>
        <div className="inline-flex gap-0.5 rounded-lg bg-muted p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('platform')}
            className={tabClass('platform')}
          >
            {t('tabPlatform')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('external')}
            className={tabClass('external')}
          >
            {t('tabExternal')}
          </button>
        </div>
      </header>

      {isLoading ? (
        <Skeleton />
      ) : isError && items.length === 0 ? (
        <Card className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 text-body text-muted-foreground">
          <p>{t('error')}</p>
          <Button
            variant="outline"
            type="button"
            onClick={() => refetch()}
            disabled={isRefetching}
            data-testid="magazine-retry"
            className="inline-flex items-center gap-1.5 rounded-md border border-line-container px-3 py-1.5 text-label font-medium transition-colors hover:bg-accent hover:text-foreground disabled:opacity-60"
          >
            {isRefetching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {t('retry')}
          </Button>
        </Card>
      ) : items.length === 0 ? (
        <Card className="flex min-h-0 flex-1 items-center justify-center text-body text-muted-foreground">
          {t('empty')}
        </Card>
      ) : items.length < 3 ? (
        <div className="flex flex-1 flex-col gap-3">
          <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-4">
            {items.map((item) => (
              <MiniCard key={item.id} item={item} />
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-center gap-4">
          <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-[1.6fr_1fr]">
            {hero && <HeroCard item={hero} tag={t('tagHot')} />}
            <div className="flex flex-col gap-4">
              {sideItems.map((n) => (
                <SideCard key={n.id} item={n} tag={t('tagNews')} />
              ))}
            </div>
          </div>
          {listItems.length > 0 && (
            <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-4">
              {listItems.map((n) => (
                <MiniCard key={n.id} item={n} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2026-07-20 改:mt-auto 推到底部,贴齐 magazine 容器底边 = footer 顶边,
          配合根容器 flex-1,空数据时 Card 已占满中间空间,链接紧跟 Card 下方
          不再悬空。 */}
      <div className="mt-auto flex justify-end pt-2">
        <ViewMoreLink label={tc('more')} href="/news" />
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
