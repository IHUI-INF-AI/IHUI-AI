// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Network } from 'lucide-react'

import { Loading, Tabs, TabsList, TabsTrigger, TabsContent } from '@ihui/ui-react'

import { isGatewayTab, type GatewayTab } from './types'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'

/** 网关设置三个标签页只在当前选中时加载,首屏默认只拉供应商健康页。 */
const ProvidersHealthTab = dynamic(
  () => import('./ProvidersHealthTab').then((m) => m.ProvidersHealthTab),
  { loading: () => null },
)
const CombosTab = dynamic(() => import('./CombosTab').then((m) => m.CombosTab), {
  loading: () => null,
})
const CompactionTab = dynamic(() => import('./CompactionTab').then((m) => m.CompactionTab), {
  loading: () => null,
})

export default function GatewayDashboardPage() {
  const t = useTranslations('settings.gateway')
  const tc = useTranslations('common')
  // 登录态门：确认中先显加载，确未登录显本页专属引导，未登录不挂载数据页签
  const { ready, allow } = useAuthGate()
  const router = useRouter()
  const searchParams = useSearchParams()

  const [tab, setTab] = React.useState<GatewayTab>(() => {
    const q = searchParams.get('tab')
    return isGatewayTab(q) ? q : 'providers'
  })

  const onTabChange = React.useCallback(
    (next: string) => {
      if (!isGatewayTab(next)) return
      setTab(next)
      const params = new URLSearchParams(searchParams.toString())
      params.set('tab', next)
      router.replace(`/settings/gateway?${params.toString()}`, { scroll: false })
    },
    [router, searchParams],
  )

  if (!ready) {
    return (
      <PageShell className="max-w-[1152px] mx-auto w-full space-y-4">
        <header className="space-y-1">
          <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
            <Network className="h-5 w-5 text-primary" />
            {t('title')}
          </h1>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
        </header>
        <p className="flex items-center justify-center gap-2 py-10 text-center text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {tc('loading')}
        </p>
      </PageShell>
    )
  }

  return (
    <PageShell className="max-w-[1152px] mx-auto w-full space-y-4">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
          <Network className="h-5 w-5 text-primary" />
          {t('title')}
        </h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      {!allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : (
        <Tabs value={tab} onValueChange={onTabChange} className="w-full">
          <TabsList>
            <TabsTrigger value="providers">{t('tabs.providers')}</TabsTrigger>
            <TabsTrigger value="combos">{t('tabs.combos')}</TabsTrigger>
            <TabsTrigger value="compaction">{t('tabs.compaction')}</TabsTrigger>
          </TabsList>
          <TabsContent value="providers">
            {tab === 'providers' ? <ProvidersHealthTab /> : null}
          </TabsContent>
          <TabsContent value="combos">{tab === 'combos' ? <CombosTab /> : null}</TabsContent>
          <TabsContent value="compaction">
            {tab === 'compaction' ? <CompactionTab /> : null}
          </TabsContent>
        </Tabs>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
