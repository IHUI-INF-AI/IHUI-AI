// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Users, Link2, CalendarDays } from 'lucide-react'

import { eduParentChildren } from '@ihui/api-client'

import { AuthGatePrompt } from '@/components/common'
import { FeaturePageShell } from '@/components/layout'
import { useAuthGate } from '@/hooks/use-auth-gate'

import { Loading, Tabs, TabsList, TabsTrigger, TabsContent } from '@ihui/ui-react'

/* ─── Types ─── */
import { type ChildInfo } from './parent-shared'
import { ChildrenListView, ChildDetailView, BindingsManagement } from './parent-views'

export default function ParentPortalPage() {
  const t = useTranslations('eduParent')
  const [activeTab, setActiveTab] = React.useState('children')
  const [selectedChildId, setSelectedChildId] = React.useState<string | null>(null)
  const [childSubTab, setChildSubTab] = React.useState('courses')

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  // (主查询加 enabled;子视图查询随 Tabs 不渲染而不会挂载,同样被门住)
  const { ready, allow } = useAuthGate()

  /* ── Children Query ── */
  const childrenQuery = useQuery({
    queryKey: ['parent', 'children'],
    queryFn: async () => {
      const r = await eduParentChildren<{ children: ChildInfo[] }>()
      return unwrapApiResult(r)
    },
    enabled: allow,
  })

  const children = childrenQuery.data?.children ?? []
  const confirmedChildren = children.filter((c) => c.status === 'confirmed')
  const selectedChild = confirmedChildren.find((c) => c.studentId === selectedChildId)

  const handleBackToChildren = () => {
    setSelectedChildId(null)
    setChildSubTab('courses')
  }

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 自动带上「教育」返回 chip(取 eduHub.title,与域入口页大标题恒等)。
    <FeaturePageShell
      title={t('pageTitle')}
      description={t('pageSubtitle')}
      icon={CalendarDays}
      domain="edu"
    >
      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('checkingAuth')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('needLogin')} />
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="children">
              <Users className="mr-1.5 h-4 w-4" />
              {t('tabMyChildren')}
            </TabsTrigger>
            <TabsTrigger value="bindings">
              <Link2 className="mr-1.5 h-4 w-4" />
              {t('tabBindings')}
            </TabsTrigger>
          </TabsList>

          {/* ════════════════ Tab: 我的孩子 ════════════════ */}
          <TabsContent value="children" className="space-y-4">
            {selectedChildId && selectedChild ? (
              <ChildDetailView
                child={selectedChild}
                childSubTab={childSubTab}
                onSubTabChange={setChildSubTab}
                onBack={handleBackToChildren}
              />
            ) : (
              <ChildrenListView
                items={confirmedChildren}
                isLoading={childrenQuery.isLoading}
                error={childrenQuery.error}
                onRetry={() => childrenQuery.refetch()}
                onSelectChild={(id) => setSelectedChildId(id)}
              />
            )}
          </TabsContent>

          {/* ════════════════ Tab: 绑定管理 ════════════════ */}
          <TabsContent value="bindings" className="space-y-4">
            <BindingsManagement />
          </TabsContent>
        </Tabs>
      )}
    </FeaturePageShell>
  )
}

/* ─── Children List View ─── */
