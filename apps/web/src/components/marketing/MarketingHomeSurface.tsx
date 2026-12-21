// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { HomeSections, TOTAL_PAGES } from '@/components/marketing/HomeSections'
import { getEnabledSectionCount } from '@/components/marketing/home-schema'
import { PageIndicator } from '@/components/marketing/PageIndicator'
import { PreviewBanner } from '@/components/marketing/PreviewBanner'
import { useFullPageScroll } from '@/hooks/use-full-page-scroll'
import { useHomeSchema } from '@/hooks/use-home-schema'

interface MarketingHomeSurfaceProps {
  /**
   * 外层滚动容器标签。
   * - 营销首页 / 用 'main'(页面根节点唯一 main);
   * - /chat 深链嵌在 (main) 路由组的 MainShell 里,外层已有 main,用 'div' 避免嵌套 main。
   * - fill=true 时由 flex 父容器分配高度,避免再叠加一句 calc(100vh - 58px) 把外层撑出 8px 滚动;
   *   营销首页 / 仍用原来的固定 calc 高度保持既有视觉逐像素不变。
   */
  as?: 'main' | 'div'
  fill?: boolean
}

/**
 * 营销首页主体(2026-12-21 抽取为单一真相源)。
 *
 * 原来只在 app/(marketing)/page.tsx 里实现;登录用户发送消息后 URL 会同步成
 * /chat?conversationId=..., 若 /chat 主工作区没有首页内容,标签栏"首页"下就会
 * 退回旧教育总览或空白。这里抽取后:
 * - (marketing)/page.tsx 继续渲染同一份首页;
 * - (main)/chat/page.tsx 在会话深链态也渲染同一份首页,不再 import DashboardPage。
 */
export function MarketingHomeSurface({
  as: Root = 'main',
  fill = false,
}: MarketingHomeSurfaceProps) {
  const schema = useHomeSchema()
  const { section, total, setTotal, scrollTo } = useFullPageScroll(TOTAL_PAGES)

  React.useEffect(() => {
    setTotal(getEnabledSectionCount(schema))
  }, [schema, setTotal])

  return (
    <>
      <PreviewBanner />
      <Root
        id="home-scroll-container"
        className={
          fill
            ? 'snap-y snap-proximity min-h-0 flex-1 overflow-x-hidden overflow-y-scroll'
            : 'snap-y snap-proximity overflow-x-hidden overflow-y-scroll'
        }
        style={fill ? undefined : { height: 'calc(100vh - 58px)' }}
      >
        <HomeSections schema={schema} />
      </Root>
      <PageIndicator current={section} total={total} onClick={scrollTo} />
    </>
  )
}
