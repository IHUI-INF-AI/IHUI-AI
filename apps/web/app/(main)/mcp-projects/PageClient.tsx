// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useState } from 'react'
import dynamic from 'next/dynamic'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Boxes } from 'lucide-react'

import {
  Loading,
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import type { McpResource } from '@/components/mcp/mcp-resource-viewer'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'

/** 各 MCP 标签页管理器按激活标签按需加载,首屏只下发当前 servers 面板。 */
const McpManager = dynamic(() => import('@/components/mcp/mcp-manager').then((m) => m.McpManager), {
  loading: () => null,
})
const McpQuickCall = dynamic(
  () => import('@/components/mcp/mcp-quick-call').then((m) => m.McpQuickCall),
  { loading: () => null },
)
const McpUseManager = dynamic(
  () => import('@/components/mcp/mcp-use-manager').then((m) => m.McpUseManager),
  { loading: () => null },
)
const McpPromptManager = dynamic(
  () => import('@/components/mcp/mcp-prompt-manager').then((m) => m.McpPromptManager),
  { loading: () => null },
)
const McpResourceViewer = dynamic(
  () => import('@/components/mcp/mcp-resource-viewer').then((m) => m.McpResourceViewer),
  { loading: () => null },
)
const McpDataStructure = dynamic(
  () => import('@/components/mcp/mcp-data-structure').then((m) => m.McpDataStructure),
  { loading: () => null },
)

export default function McpProjectsPageClient() {
  const t = useTranslations('common.mcp')
  const tm = useTranslations('mcp')
  const tc = useTranslations('common')
  const { allow } = useAuthGate()

  return (
    <PageShell className="mx-auto w-full max-w-5xl space-y-4">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-title">
          <Boxes className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      {!allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : (
        <Tabs defaultValue="servers">
          <TabsList className="flex w-full flex-wrap gap-1">
            <TabsTrigger value="servers">{tm('managerTitle')}</TabsTrigger>
            <TabsTrigger value="tools">{tm('quickCallTitle')}</TabsTrigger>
            <TabsTrigger value="resources">{tc('resources')}</TabsTrigger>
            <TabsTrigger value="prompts">{tm('promptTitle')}</TabsTrigger>
            <TabsTrigger value="usage">{tm('useTitle')}</TabsTrigger>
          </TabsList>
          <TabsContent value="servers">
            <McpManager />
          </TabsContent>
          <TabsContent value="tools">
            <McpQuickCall />
          </TabsContent>
          <TabsContent value="resources">
            <McpResourceBrowser />
          </TabsContent>
          <TabsContent value="prompts">
            <McpPromptManager />
          </TabsContent>
          <TabsContent value="usage">
            <McpUseManager />
          </TabsContent>
        </Tabs>
      )}
    </PageShell>
  )
}

function McpResourceBrowser() {
  const tm = useTranslations('mcp')
  const [selectedUri, setSelectedUri] = useState('')

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const {
    data: resources = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['mcp', 'resources'],
    queryFn: async () => {
      const res = await fetchApi<McpResource[]>('/api/ai/mcp/resources')
      if (res.success && res.data) return res.data
      throw new Error(res.error || tm('loadFailed'))
    },
    enabled: allow,
  })

  const selected = resources.find((r) => r.uri === selectedUri)

  let jsonData: unknown = undefined
  if (selected?.content) {
    try {
      jsonData = JSON.parse(selected.content)
    } catch {
      jsonData = undefined
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loading iconOnly size="md" className="h-6 w-6 text-muted-foreground" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="rounded-lg bg-card p-6 text-center">
        <p className="text-body text-destructive">
          {error instanceof Error && toUserFriendlyMessage(error) ? toUserFriendlyMessage(error) : tm('loadFailed')}
        </p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => void refetch()}>
          {tm('retry')}
        </Button>
      </div>
    )
  }

  if (resources.length === 0) {
    return (
      <p className="ui-card rounded-lg border border-line-container border-dashed p-12 text-center text-body text-muted-foreground">
        {tm('noContent')}
      </p>
    )
  }

  return (
    <div className="px-4 py-4 space-y-4">
      <Select value={selectedUri} onValueChange={setSelectedUri}>
        <SelectTrigger>
          <SelectValue placeholder={tm('selectPlaceholder')} />
        </SelectTrigger>
        <SelectContent>
          {resources.map((r) => (
            <SelectItem key={r.uri} value={r.uri}>
              {r.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {!selected && (
        <p className="text-center text-label text-muted-foreground">{tm('selectResource')}</p>
      )}

      {selected && (
        <div className="space-y-4">
          <McpResourceViewer resource={selected} />
          {jsonData !== undefined && <McpDataStructure data={jsonData} name={selected.name} />}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
