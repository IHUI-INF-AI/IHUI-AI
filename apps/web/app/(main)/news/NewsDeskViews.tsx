// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import dynamic from 'next/dynamic'

/** 子频道异步包加载占位:服务端渲染由 next/dynamic 预解析,仅客户端切换瞬间可能短暂出现。 */
function DeskLoading() {
  return <div className="min-h-[min(60vh,100%)]" aria-hidden="true" />
}

/**
 * 情报台客户端视图动态入口(单一集中点)。
 *
 * `/news/ai-news` 通过 searchParams.desk 复用同一张页面承载热门/日报/模型榜等十余个
 * 子频道。若全部静态 import,Next 会把 127 个客户端组件全部打进同一张路由入口包
 * (实测 1.7MB raw),访客即使只看默认资讯流也要下载整套榜单/引擎/Agent 面板。
 * 统一经 next/dynamic 拆成按分支加载的异步包;SSR 仍由 Next 预解析并直出内容,
 * 只有当前访问分支对应的分包会进入 HTML,其它分支不再随首屏下载。
 */
export const LazyNewsHomeDesk = dynamic(
  () => import('./NewsHomeDesk').then((m) => m.NewsHomeDesk),
  { loading: DeskLoading },
)
export const LazyNewsHotDesk = dynamic(
  () => import('./desks/NewsHotDesk').then((m) => m.NewsHotDesk),
  { loading: DeskLoading },
)
export const LazyNewsTopicsDesk = dynamic(
  () => import('./desks/NewsTopicsDesk').then((m) => m.NewsTopicsDesk),
  { loading: DeskLoading },
)
export const LazyNewsDailyDesk = dynamic(
  () => import('./desks/NewsDailyDesk').then((m) => m.NewsDailyDesk),
  { loading: DeskLoading },
)
export const LazyNewsSubscriptionsDesk = dynamic(
  () => import('./desks/NewsSubscriptionsDesk').then((m) => m.NewsSubscriptionsDesk),
  { loading: DeskLoading },
)
export const LazyNewsStoriesDesk = dynamic(
  () => import('./desks/NewsStoriesDesk').then((m) => m.NewsStoriesDesk),
  { loading: DeskLoading },
)
export const LazyNewsEngineDesk = dynamic(
  () => import('./desks/NewsEngineDesk').then((m) => m.NewsEngineDesk),
  { loading: DeskLoading },
)
export const LazyNewsResetDesk = dynamic(
  () => import('./desks/NewsResetDesk').then((m) => m.NewsResetDesk),
  { loading: DeskLoading },
)
export const LazyNewsAgentDesk = dynamic(
  () => import('./desks/NewsAgentDesk').then((m) => m.NewsAgentDesk),
  { loading: DeskLoading },
)
export const LazyNewsFreeTokensDesk = dynamic(
  () => import('./desks/NewsFreeTokensDesk').then((m) => m.NewsFreeTokensDesk),
  { loading: DeskLoading },
)
export const LazyNewsModelCenter = dynamic(
  () => import('./desks/NewsModelCenter').then((m) => m.NewsModelCenter),
  { loading: DeskLoading },
)
export const LazyNewsModelDeskView = dynamic(
  () => import('./desks/NewsModelDeskView').then((m) => m.NewsModelDeskView),
  { loading: DeskLoading },
)
export const LazyStoryClient = dynamic(() => import('./StoryClient').then((m) => m.StoryClient), {
  loading: DeskLoading,
})
