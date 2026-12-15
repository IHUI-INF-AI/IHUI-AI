// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@ihui/ui-react'
import { ModelsHeader } from './ModelsHeader'
import { ModelsNav } from './ModelsNav'
import { ModelsMarketplace } from './ModelsMarketplace'
import { AiNewsStrip } from './AiNewsStrip'
import { PROVIDERS, fetchModels, fetchRelayPeakWindows } from './helpers'
import type { Provider } from './types'
import { PageShell } from '@/components/common'

/**
 * A 套壳:output:export 不支持 searchParams: Promise + await fetchModels() SSR
 * 改为客户端组件:useSearchParams + useQuery(fetchModels)
 */
export default function ModelsPageClient() {
  const searchParams = useSearchParams()
  const providerParam = searchParams.get('provider')

  const { data: MODELS = [], error, refetch } = useQuery({
    queryKey: ['models'],
    queryFn: fetchModels,
    staleTime: 5 * 60 * 1000,
    // 上游模型自动同步(2026-10-09):页面常驻时每 5 分钟后台静默刷新,
    // 同步任务上架/下架模型后无需手动刷新页面
    refetchInterval: 5 * 60 * 1000,
    // 401 是「没登录」不是「临时故障」,重试只会有同样结果,交给用户去登录。
    retry: false,
  })

  /**
   * 2026-12-15 修:此前 fetchModels 吞掉异常返回 [],页面于是把「401 未登录 / 上游超时」
   * 一律显示成「共 0 / 0 个模型」「未找到匹配的模型」,用户看不出该去登录。
   * 现在区分三种状态:未登录(给登录入口)、真实故障(给重试)、确实为空。
   */
  const errText = error instanceof Error ? error.message : String(error ?? '')
  const needLogin = /401|unauthoriz|authentication|未登录|请先登录/i.test(errText)

  // 分时(高峰/低谷)定价规则(2026-09-16 立):独立 queryKey,失败降级空数组不阻塞模型列表
  const { data: peakWindows = [] } = useQuery({
    queryKey: ['models', 'peak-windows'],
    queryFn: fetchRelayPeakWindows,
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  })

  const { active, list } = useMemo(() => {
    const active: Provider | 'all' =
      providerParam && (PROVIDERS as string[]).includes(providerParam)
        ? (providerParam as Provider)
        : 'all'
    const list = active === 'all' ? MODELS : MODELS.filter((m) => m.provider === active)
    return { active, list }
  }, [MODELS, providerParam])

  const total = list.length
  const freeCount = list.filter((m) => m.inputPrice === 0 && !m.relayPublic).length
  const providerCount = new Set(list.map((m) => m.provider)).size
  const highlightCount = list.filter((m) => m.highlight).length

  return (
    <PageShell className="space-y-4">
      {error &&
        (needLogin ? (
          <div className="rounded-md border border-stroke-subtle bg-muted/40 p-3 text-body text-muted-foreground">
            模型市场需要登录后查看。
            <Link className="ml-1 font-medium text-primary underline-offset-4 hover:underline" href="/login">
              去登录
            </Link>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-body text-destructive">
            <span>模型列表加载失败,请稍后重试</span>
            <Button size="2xs" variant="outline" onClick={() => void refetch()}>
              重试
            </Button>
          </div>
        ))}
      <ModelsHeader
        total={total}
        freeCount={freeCount}
        providerCount={providerCount}
        highlightCount={highlightCount}
      />
      {/* 2026-08-05 接入:AI 资讯条带(数据源 /api/news/feed → ai_world_items 每日更新,news_articles 为空时自动兜底) */}
      <AiNewsStrip initialNews={[]} />
      <ModelsNav active={active} />
      <ModelsMarketplace list={list} peakWindows={peakWindows} />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
