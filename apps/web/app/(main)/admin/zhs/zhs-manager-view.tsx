// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Bot, Boxes, CalendarClock, Users } from 'lucide-react'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@ihui/ui-react'

import { ZhsActivityView } from './views/activity-view'
import { ZhsAgentView } from './views/agent-view'
import { ZhsUserView } from './views/user-view'
import { AdminPageTitle, AdminPageContainer } from '@/components/common'

export type ZhsManagerTab = 'activity' | 'agent' | 'user'

const TAB_VALUES: ZhsManagerTab[] = ['activity', 'agent', 'user']

export function isZhsManagerTab(value: string | undefined): value is ZhsManagerTab {
  return value !== undefined && TAB_VALUES.includes(value as ZhsManagerTab)
}

/**
 * 智汇管理中心(2026-12-12 立)
 *
 * 立因:智汇活动、智汇智能体、智汇用户三张表此前各占一个侧栏入口,页面骨架、筛选、
 * 分页与弹窗流程同构;收成一个带页签的中心后,侧栏只留一条入口,旧路由 301 到对应页签。
 */
export function ZhsManagerView({ initialTab }: { initialTab?: string }) {
  const [tab, setTab] = React.useState<ZhsManagerTab>(
    isZhsManagerTab(initialTab) ? initialTab : 'activity',
  )

  const changeTab = (value: string) => {
    if (!isZhsManagerTab(value)) return
    setTab(value)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.set('tab', value)
      window.history.replaceState(null, '', url.toString())
    }
  }

  return (
    <AdminPageContainer>
      <div>
        <AdminPageTitle className="flex items-center gap-2 page-title">
          <Boxes className="h-6 w-6 text-primary" />
          智汇管理
        </AdminPageTitle>
        <p className="page-subtitle">智汇活动、智能体与用户统一管理</p>
      </div>

      <Tabs value={tab} onValueChange={changeTab}>
        <TabsList>
          <TabsTrigger value="activity" className="gap-1.5">
            <CalendarClock className="h-4 w-4" />
            智汇活动
          </TabsTrigger>
          <TabsTrigger value="agent" className="gap-1.5">
            <Bot className="h-4 w-4" />
            智汇智能体
          </TabsTrigger>
          <TabsTrigger value="user" className="gap-1.5">
            <Users className="h-4 w-4" />
            智汇用户
          </TabsTrigger>
        </TabsList>

        <TabsContent value="activity" className="pt-3">
          <ZhsActivityView />
        </TabsContent>
        <TabsContent value="agent" className="pt-3">
          <ZhsAgentView />
        </TabsContent>
        <TabsContent value="user" className="pt-3">
          <ZhsUserView />
        </TabsContent>
      </Tabs>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
