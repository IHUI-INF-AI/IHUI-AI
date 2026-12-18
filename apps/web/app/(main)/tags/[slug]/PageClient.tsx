// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { apiOrThrow } from '@/lib/api'
import { useTheme } from '@/hooks/use-theme'
import { TagDetailScreen } from '@ihui/rn-app/pilot'
import type { TagDetailResourceItem } from '@ihui/rn-app/pilot'

interface TagDetail {
  id: string
  slug: string
  name: string
  usageCount: number
  description?: string
}

/**
 * `/tags/[slug]` 的 Web 承载器(2026-12-08 收编)。
 *
 * 渲染体交给共享屏 `TagDetailScreen`(分组/资源行/空态/错误态/下拉刷新都在屏内,
 * 且屏的分组键与 Web 旧页 GROUP_KEY 同源)。Web 只保留两件事:
 * 取数(`GET /api/tags/:slug` + `/api/tags/:id/resources`)与资源行跳转
 * (`project` → `/workspace/:id`、`doc` → `/docs`,经屏新增的 `onOpenResource` 槽注入)。
 * RN 不传该槽时资源行不响应,原行为不变。
 */
export default function TagDetailPageClient(): React.JSX.Element {
  const params = useParams<{ slug: string | string[] }>()
  const slug = Array.isArray(params.slug) ? params.slug[0] : params.slug
  const router = useRouter()
  const tRoot = useTranslations()
  const { resolvedTheme } = useTheme()

  const tagQuery = useQuery({
    queryKey: ['tags', 'detail', slug],
    queryFn: () => apiOrThrow<{ tag: TagDetail }>(`/api/tags/${slug}`),
  })
  const tag = tagQuery.data?.tag ?? null

  const resourcesQuery = useQuery({
    queryKey: ['tags', 'resources', tag?.id],
    queryFn: () => apiOrThrow<{ list: TagDetailResourceItem[] }>(`/api/tags/${tag!.id}/resources`),
    enabled: !!tag?.id,
  })
  const list = resourcesQuery.data?.list ?? []

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-4">
      <TagDetailScreen
        t={tRoot}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
        onBack={() => router.push('/tags')}
        loading={tagQuery.isLoading}
        error={tagQuery.isError ? tRoot('tagsPage.fetchFailed') : null}
        tag={tag}
        resources={list}
        resourcesLoading={resourcesQuery.isLoading}
        onRefresh={() => {
          void tagQuery.refetch()
          void resourcesQuery.refetch()
        }}
        onOpenResource={(item) => {
          if (item.resourceType === 'project') router.push(`/workspace/${item.resourceId}`)
          else if (item.resourceType === 'doc') router.push('/docs')
        }}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
