// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 统一购买中枢(2026-09-16 立)。
 *
 * 解决的问题:此前"买 API"的入口分散在四处 ——
 * /purchase?tab=topup(充值)、/developer/relay/subscriptions(订阅)、
 * /models/redeem(兑换码)、/developer/relay/keys(给 Key 充值),
 * 用户找不到单一购买入口。本页把"订阅"与"充值"两条主链路收拢到一页双 Tab,
 * 底层支付与记账链路完全复用既有实现(零改动,零风险)。
 */
import * as React from 'react'
import dynamic from 'next/dynamic'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@ihui/ui-react'
import { PageShell } from '@/components/common'

/** 订阅与充值按标签页拆分异步加载，保留首屏服务端渲染，首屏不再同时打包两条支付链路。 */
const SubscribeTab = dynamic(() => import('./SubscribeTab').then((m) => m.SubscribeTab), {
  loading: () => <div className="min-h-[12rem]" aria-busy="true" />,
})
const TopupTab = dynamic(() => import('./TopupTab').then((m) => m.TopupTab), {
  loading: () => <div className="min-h-[12rem]" aria-busy="true" />,
})

type PurchaseTab = 'subscribe' | 'topup'

export default function PurchasePageClient() {
  const t = useTranslations('purchase')
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [tab, setTab] = React.useState<PurchaseTab>(
    searchParams.get('tab') === 'topup' ? 'topup' : 'subscribe',
  )
  React.useEffect(() => {
    setTab(searchParams.get('tab') === 'topup' ? 'topup' : 'subscribe')
  }, [searchParams])

  // 切换 Tab 时同步地址栏，刷新/分享后仍停留在当前标签
  const selectTab = React.useCallback(
    (next: string) => {
      const resolved: PurchaseTab = next === 'topup' ? 'topup' : 'subscribe'
      setTab(resolved)
      const params = new URLSearchParams(searchParams.toString())
      if (resolved === 'topup') params.set('tab', 'topup')
      else params.delete('tab')
      const query = params.toString()
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
    },
    [pathname, router, searchParams],
  )

  return (
    <PageShell className="mx-auto w-full max-w-3xl space-y-4">
      <div>
        <h1 className="page-title">{t('title')}</h1>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      <Tabs value={tab} onValueChange={selectTab}>
        <TabsList>
          <TabsTrigger value="subscribe">{t('tabSubscribe')}</TabsTrigger>
          <TabsTrigger value="topup">{t('tabTopup')}</TabsTrigger>
        </TabsList>
        <TabsContent value="subscribe">
          <SubscribeTab />
        </TabsContent>
        <TabsContent value="topup">
          <TopupTab />
        </TabsContent>
      </Tabs>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
