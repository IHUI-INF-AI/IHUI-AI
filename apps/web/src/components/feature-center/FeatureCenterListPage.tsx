// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, Search } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Card, CardContent, Input, SelectableChip } from '@ihui/ui-react'
import { ErrorState } from '@/components/common/ErrorState'

import { FeatureCard } from './FeatureCard'
import { FeatureCenterHeader } from './FeatureCenterHeader'
import { FeatureCenterNav } from './FeatureCenterNav'
import { VirtualList } from './VirtualList'

export interface FeatureCenterListItem {
  id: string
  name: string
  description: string
}

export interface FeatureCenterCategory {
  value: string
  key?: string
  label?: string
}

export interface FeatureCenterListPageProps<T extends FeatureCenterListItem> {
  namespace: string
  queryKey: string
  fetchItems: () => Promise<T[]>
  categories: readonly FeatureCenterCategory[]
  badge: (item: T) => string
  footer: (item: T) => React.ReactNode
  /** 分类字段取值，默认 item.category */
  filterValue?: (item: T) => string
  itemHeight?: number
}

/**
 * 功能中心列表页共用骨架：标题、子导航、关键词搜索、分类筛选、加载/空态、
 * 虚拟列表全部收口；智能体、接口、模型与 SDK 页只提供数据源和卡片徽标/页脚。
 */
export function FeatureCenterListPage<T extends FeatureCenterListItem>({
  namespace,
  queryKey,
  fetchItems,
  categories,
  badge,
  footer,
  filterValue,
  itemHeight = 180,
}: FeatureCenterListPageProps<T>) {
  const t = useTranslations(namespace)
  const { data, isLoading, error, refetch } = useQuery({ queryKey: [queryKey], queryFn: fetchItems })
  const [keyword, setKeyword] = React.useState('')
  const [category, setCategory] = React.useState('全部')

  const list = React.useMemo(() => {
    const getFilterValue =
      filterValue ?? ((item: T) => (item as T & { category?: string }).category ?? '')
    const all = data ?? []
    return all.filter((item) => {
      const matchKeyword =
        !keyword ||
        item.name.toLowerCase().includes(keyword.toLowerCase()) ||
        item.description.toLowerCase().includes(keyword.toLowerCase())
      const matchCategory = category === '全部' || getFilterValue(item) === category
      return matchKeyword && matchCategory
    })
  }, [data, keyword, category, filterValue])

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-6xl space-y-4">
      <FeatureCenterHeader title={t('title')} description={t('description')} />
      <FeatureCenterNav />

      <div className="flex flex-col gap-3 min-[640px]:flex-row min-[640px]:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={t('searchPlaceholder')}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <SelectableChip
              key={c.value}
              variant="cta"
              className="py-1"
              selected={category === c.value}
              onClick={() => setCategory(c.value)}
            >
              {c.key ? t(c.key) : (c.label ?? c.value)}
            </SelectableChip>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message="功能列表加载失败"
          hint={(error as Error).message}
          onRetry={() => void refetch()}
        />
      ) : list.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-body text-muted-foreground">
            {t('noMatch')}
          </CardContent>
        </Card>
      ) : (
        <VirtualList items={list} itemKey={(item) => item.id} itemHeight={itemHeight}>
          {(item) => (
            <FeatureCard
              title={item.name}
              description={item.description}
              badge={badge(item)}
              footer={footer(item)}
            />
          )}
        </VirtualList>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
