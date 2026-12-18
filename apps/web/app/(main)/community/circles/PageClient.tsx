// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
<<<<<<<< HEAD:apps/web/app/(main)/community/circles/PageClient.tsx
import { Circle, Plus } from 'lucide-react'
========
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { selectClass } from './helpers'
import type { ProductSearch } from './types'
>>>>>>>> origin/main:apps/web/app/(main)/admin/shop/products/ProductFilter.tsx

import { apiOrThrow } from '@/lib/api'
import { FeaturePageShell } from '@/components/layout'
import { Button } from '@ihui/ui-react'
import { CircleIndexScreen } from '@ihui/rn-app'

interface CircleRow {
  id: string
  name: string
  description?: string
  coverImage?: string | null
  memberCount: number
  postCount: number
}
interface CirclesData {
  list: CircleRow[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

export default function CirclesPageClient() {
  const t = useTranslations()
  const tCircles = useTranslations('circles')
  const router = useRouter()

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['circles', 1],
    queryFn: () => apiOrThrow<CirclesData>(`/api/circles?page=1&pageSize=${PAGE_SIZE}`),
  })

  const circles = data?.list ?? []

  return (
    <FeaturePageShell
      title={tCircles('title')}
      description={tCircles('subtitle')}
      icon={Circle}
      domain="edu"
      actions={
        <Link href="/community/circles/post">
          <Button>
            <Plus className="h-4 w-4" />
            {tCircles('post.title')}
          </Button>
        </Link>
      }
    >
      <CircleIndexScreen
        t={t}
        title={tCircles('title')}
        items={circles.map((c) => ({
          id: c.id,
          name: c.name,
          description: c.description ?? '',
          coverImage: c.coverImage ?? null,
          memberCount: c.memberCount,
          postCount: c.postCount,
        }))}
        loading={isLoading}
        refreshing={isFetching && !isLoading}
        error={error ? String((error as Error).message) : ''}
        onRefresh={() => refetch()}
        onRetry={() => refetch()}
        onPressItem={(item) => router.push(`/community/circles/${item.id}`)}
        onCreatePost={() => router.push('/community/circles/post')}
        onBack={() => router.push('/community/circles')}
        hideHeader
        hideFab
        numColumns={3}
      />
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
