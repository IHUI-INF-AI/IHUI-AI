// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'

import { Button, SearchInput } from '@ihui/ui-react'

import { fetchAiWorldItems } from './helpers'
import type { ItemKind } from './types'
import { ItemCard } from './ItemCard'
import { AiAssistButton } from '@/components/ai/ai-assist'

interface Props {
  kind: ItemKind
  category?: string
  layout?: 'grid' | 'list'
  pageSize?: number
  showSearch?: boolean
  showOrder?: boolean
  defaultOrder?: OrderKey
  emptyHint?: string
}

type OrderKey = 'latest' | 'hot' | 'published' | 'trending'
type RegionKey = 'all' | 'cn' | 'global'

const REGION_OPTIONS: Array<{ key: RegionKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'cn', label: '国内' },
  { key: 'global', label: '海外' },
]

const ORDER_OPTIONS: Array<{ key: OrderKey; label: string }> = [
  { key: 'latest', label: '最新' },
  { key: 'hot', label: '热门' },
  { key: 'published', label: '发布时间' },
  { key: 'trending', label: '热度榜' },
]

const TOOL_ORDER_OPTIONS: Array<{ key: OrderKey; label: string }> = [
  { key: 'trending', label: 'Star 榜' },
  { key: 'latest', label: '最新收录' },
  { key: 'hot', label: '热门' },
]

export function ItemList({
  kind,
  category,
  layout = 'grid',
  pageSize = 12,
  showSearch = true,
  showOrder = true,
  defaultOrder = 'latest',
  emptyHint = '暂无数据',
}: Props) {
  const [search, setSearch] = React.useState('')
  const [order, setOrder] = React.useState<OrderKey>(defaultOrder)
  const [region, setRegion] = React.useState<RegionKey>('all')

  React.useEffect(() => {
    setOrder(defaultOrder)
  }, [defaultOrder, kind])

  const orderOptions = kind === 'tool' ? TOOL_ORDER_OPTIONS : ORDER_OPTIONS
  const showRegion = kind === 'app' || kind === 'tool'

  const { data, isLoading, error, isFetchingNextPage, hasNextPage, fetchNextPage } =
    useInfiniteQuery({
      queryKey: ['ai-world-items', kind, category, region, search, order, pageSize],
      queryFn: ({ pageParam }) =>
        fetchAiWorldItems({
          kind,
          category,
          region: region === 'all' ? undefined : region,
          offset: pageParam,
          limit: pageSize,
          search: search.trim() || undefined,
          order,
        }),
      initialPageParam: 0,
      getNextPageParam: (lastPage, allPages) => {
        const loaded = allPages.reduce((sum, page) => sum + page.items.length, 0)
        return loaded < (lastPage.total ?? 0) ? loaded : undefined
      },
    })

  const items = data?.pages.flatMap((page) => page.items) ?? []
  const total = data?.pages[0]?.total ?? 0
  const latestAt = items.reduce((latest, item) => {
    const value = item.trendingUpdatedAt ?? item.fetchedAt
    if (!value) return latest
    const time = new Date(value).getTime()
    return Number.isFinite(time) && time > latest ? time : latest
  }, 0)
  const latestLabel = latestAt
    ? new Intl.DateTimeFormat('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(latestAt))
    : '-'

  return (
    <div className="space-y-3">
      {(showSearch || showOrder || showRegion) && (
        <div className="flex flex-wrap items-center gap-2">
          {showSearch && (
            <SearchInput
              size="lg"
              wrapperClassName="min-w-[140px] min-[640px]:min-w-[200px] flex-1"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索标题或摘要..."
            />
          )}
          {showOrder && (
            <div className="flex items-center gap-1 ui-card rounded-lg border bg-card p-0.5">
              {orderOptions.map((opt) => (
                <Button
                  key={opt.key}
                  variant={order === opt.key ? 'secondary' : 'ghost'}
                  size="xs"
                  className="px-2.5 text-label"
                  onClick={() => setOrder(opt.key)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          )}
          {showRegion && (
            <div className="flex items-center gap-1 ui-card rounded-lg border bg-card p-0.5">
              {REGION_OPTIONS.map((opt) => (
                <Button
                  key={opt.key}
                  variant={region === opt.key ? 'secondary' : 'ghost'}
                  size="xs"
                  className="px-2.5 text-label"
                  onClick={() => setRegion(opt.key)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          加载中...
        </div>
      ) : error ? (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-body text-destructive">
          {(error as Error).message}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed py-8 text-body text-muted-foreground">
          <p>{emptyHint}</p>
          <AiAssistButton ctx={{ channel: 'list', errorCode: `ai_world.${kind}_empty` }} />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-label text-muted-foreground">
            <span>
              共 {total}{' '}
              {kind === 'tool'
                ? '个工具'
                : kind === 'app'
                  ? '款应用'
                  : kind === 'paper'
                    ? '篇论文'
                    : kind === 'project'
                      ? '个项目'
                      : '条'}
            </span>
            <span>
              {kind === 'tool' ? 'GitHub Stars' : '数据'} 更新于 {latestLabel}
            </span>
          </div>
          <div
            className={
              layout === 'grid'
                ? 'grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3'
                : 'space-y-2'
            }
          >
            {items.map((item, index) => (
              <ItemCard
                key={item.id}
                item={item}
                layout={layout}
                rank={kind === 'tool' && order === 'trending' ? index + 1 : undefined}
              />
            ))}
          </div>
          {hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
              >
                {isFetchingNextPage && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isFetchingNextPage ? '加载中...' : '加载更多'}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
