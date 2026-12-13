// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { AudioLines, Boxes, FileImage, MessageSquare } from 'lucide-react'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@ihui/ui-react'

import { UserAgentAudioView } from './views/audio-view'
import { UserAgentContextView } from './views/context-view'
import { UserAgentImageView } from './views/image-view'
import { AdminPageTitle, AdminPageContainer } from '@/components/common'

export type UserAgentAssetTab = 'audio' | 'context' | 'image'

const TAB_VALUES: UserAgentAssetTab[] = ['audio', 'context', 'image']

export function isUserAgentAssetTab(value: string | undefined): value is UserAgentAssetTab {
  return value !== undefined && TAB_VALUES.includes(value as UserAgentAssetTab)
}

/**
 * 用户智能体资产中心(2026-12-12 立)
 *
 * 立因:音频、对话上下文、图片三张表此前各占一个侧栏入口,页面结构、筛选、表格、弹窗
 * 几乎逐行同构,后台侧栏却要为此挂三条。这里收成一个带页签的资产中心,旧路由 301 到对应页签,
 * 侧栏只留一条入口。
 */
export function UserAgentAssetsView({ initialTab }: { initialTab?: string }) {
  const [tab, setTab] = React.useState<UserAgentAssetTab>(
    isUserAgentAssetTab(initialTab) ? initialTab : 'audio',
  )

  const changeTab = (value: string) => {
    if (!isUserAgentAssetTab(value)) return
    setTab(value)
    // 页签可分享、可刷新后保持;不触发 Next 路由重渲染。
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
          用户智能体资产
        </AdminPageTitle>
        <p className="page-subtitle">音频、对话上下文与图片记录统一管理</p>
      </div>

      <Tabs value={tab} onValueChange={changeTab}>
        <TabsList>
          <TabsTrigger value="audio" className="gap-1.5">
            <AudioLines className="h-4 w-4" />
            音频记录
          </TabsTrigger>
          <TabsTrigger value="context" className="gap-1.5">
            <MessageSquare className="h-4 w-4" />
            对话上下文
          </TabsTrigger>
          <TabsTrigger value="image" className="gap-1.5">
            <FileImage className="h-4 w-4" />
            图片记录
          </TabsTrigger>
        </TabsList>

        <TabsContent value="audio" className="pt-3">
          <UserAgentAudioView />
        </TabsContent>
        <TabsContent value="context" className="pt-3">
          <UserAgentContextView />
        </TabsContent>
        <TabsContent value="image" className="pt-3">
          <UserAgentImageView />
        </TabsContent>
      </Tabs>
    </AdminPageContainer>
  )
}
