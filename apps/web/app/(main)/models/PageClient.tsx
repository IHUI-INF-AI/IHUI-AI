// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import { useMemo } from 'react'
import dynamic from 'next/dynamic'
import { useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@ihui/ui-react'
import { ModelsHeader } from './ModelsHeader'
import { ModelsNav } from './ModelsNav'
import { PROVIDERS, fetchModels, fetchRelayPeakWindows, isFreeModel } from './helpers'
import type { Provider } from './types'
import { PageShell } from '@/components/common'

/** 模型广场主体卡片网格与 AI 资讯条带按需分包，首屏先出统计头与厂商导航。 */
const ModelsMarketplace = dynamic(
  () => import('./ModelsMarketplace').then((m) => m.ModelsMarketplace),
  { loading: () => null },
)
const AiNewsStrip = dynamic(() => import('./AiNewsStrip').then((m) => m.AiNewsStrip), {
  loading: () => null,
})

/**
 * A 套壳:output:export 不支持 searchParams: Promise + await fetchModels() SSR
 * 改为客户端组件:useSearchParams + useQuery(fetchModels)
 */
export default function ModelsPageClient() {
  const searchParams = useSearchParams()
  const providerParam = searchParams.get('provider')

  const {
    data: MODELS = [],
    error,
    refetch,
    isPending,
  } = useQuery({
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
   * 一律显示成「共 0 / 0 个模型」「未找到匹配的模型」,用户看不出到底出了什么事。
   * 2026-12-15 二次修:模型目录已改为**匿名可读**(后端 GET /api/llm/models 公开),
   * 所以这里不再出现"需要登录才能看"的文案 —— 浏览不需要账号,只有「立即体验 / 获取 API Key」
   * 这类动作才引导登录。失败态统一按"真故障"给重试。
   */
  const errText = errorMessageOr(error, String(error ?? ''))

  // 分时(高峰/低谷)定价规则(2026-09-16 立):独立 queryKey,失败降级空数组不阻塞模型列表
  const { data: peakWindows = [] } = useQuery({
    queryKey: ['models', 'peak-windows'],
    queryFn: fetchRelayPeakWindows,
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  })

  const { active, list } = useMemo(() => {
    // 2026-12-16 修:上游目录里会冒出没登记在 PROVIDERS 的新 provider_code(gemini/llm7/
    // pollinations/swiftapi_image 等),旧判据只认 PROVIDERS,导致 ?provider= 这类模型
    // 回退成「全部」且导航里没有入口。现在只要目录里真有这个 provider 也认。
    const inCatalog =
      providerParam !== null &&
      providerParam !== undefined &&
      MODELS.some((m) => m.provider === providerParam)
    const active: Provider | 'all' =
      providerParam && ((PROVIDERS as string[]).includes(providerParam) || inCatalog)
        ? (providerParam as Provider)
        : 'all'
    const list = active === 'all' ? MODELS : MODELS.filter((m) => m.provider === active)
    return { active, list }
  }, [MODELS, providerParam])

  // 目录里出现但静态分组未登记的 provider → 交给导航渲染为「其他」组,避免有模型却无入口
  const extraProviders = useMemo(
    () =>
      Array.from(new Set(MODELS.map((m) => m.provider as string))).filter(
        (p) => !(PROVIDERS as string[]).includes(p),
      ),
    [MODELS],
  )

  // 各厂商可用模型数(2026-12-16 立):给厂商导航挂真实数量,只读全量目录,不随 provider 筛选变化
  const providerCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const m of MODELS) {
      const key = m.provider as string
      counts[key] = (counts[key] ?? 0) + 1
    }
    return counts
  }, [MODELS])

  const total = list.length
  // 免费判据单源:与 ModelsMarketplace 的「免费」快筛共用 isFreeModel,避免统计卡与筛选结果对不上
  const freeCount = list.filter(isFreeModel).length
  const providerCount = new Set(list.map((m) => m.provider)).size
  const highlightCount = list.filter((m) => m.highlight).length

  return (
    <PageShell className="space-y-4">
      {error && (
        <div className="flex flex-wrap items-center gap-2 rounded-md bg-destructive/5 p-3 text-body text-destructive">
          <span>模型列表加载失败,请稍后重试</span>
          {errText.length > 0 && (
            <span className="text-caption text-destructive/80">{errText.slice(0, 120)}</span>
          )}
          <Button size="2xs" variant="outline" onClick={() => void refetch()}>
            重试
          </Button>
        </div>
      )}
      <ModelsHeader
        total={total}
        freeCount={freeCount}
        providerCount={providerCount}
        highlightCount={highlightCount}
      />
      {/* 2026-08-05 接入:AI 资讯条带(数据源 /api/news/feed → ai_world_items 每日更新,news_articles 为空时自动兜底) */}
      <AiNewsStrip initialNews={[]} />
      <ModelsNav
        active={active}
        extraProviders={extraProviders}
        providerCounts={providerCounts}
        totalCount={MODELS.length}
      />
      <ModelsMarketplace
        list={list}
        peakWindows={peakWindows}
        providerFiltered={active !== 'all' && !error}
        loading={isPending}
      />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
