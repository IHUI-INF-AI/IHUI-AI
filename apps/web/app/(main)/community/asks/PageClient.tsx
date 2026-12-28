// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { HelpCircle, Plus } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { getAsks } from '@ihui/api-client'
import { apiFailureToError } from '@ihui/shared/utils'

import { FeaturePageShell } from '@/components/layout'
import { AsksFilter } from './AsksFilter'
import { AsksList } from './AsksList'
import { PAGE_SIZE } from './helpers'
import type { AsksData, Filter } from './types'
import { CommunityPager } from '../_shared/ui'
import { totalPagesOf } from '../_shared/format'

export default function AsksPageClient() {
  const t = useTranslations('asks')
  const tc = useTranslations('common')

  const [search, setSearch] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [filter, setFilter] = React.useState<Filter>('all')
  const [page, setPage] = React.useState(1)

  // 搜索防抖：输入停下 300ms 后再请求，且任何条件变化都回到第 1 页，避免停在越界页码上看空列表。
  React.useEffect(() => {
    const tm = setTimeout(() => {
      setDebounced(search.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(tm)
  }, [search])

  const resolvedParam =
    filter === 'resolved' ? 'true' : filter === 'unresolved' ? 'false' : undefined

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['asks', debounced, filter, page],
    queryFn: async (): Promise<AsksData> => {
      const r = await getAsks({
        page,
        pageSize: PAGE_SIZE,
        search: debounced || undefined,
        resolved: resolvedParam,
      })
      if (!r.success) throw apiFailureToError(r)
      return r.data as unknown as AsksData
    },
    placeholderData: (prev) => prev,
  })

  const list = data?.list ?? []
  const totalPages = totalPagesOf(data?.total ?? 0, PAGE_SIZE)

  const handleFilterChange = React.useCallback((next: Filter) => {
    setFilter(next)
    setPage(1)
  }, [])

  return (
    <FeaturePageShell
      title={t('pageTitle')}
      description={t('subtitle')}
      icon={HelpCircle}
      domain="edu"
      actions={
        <Button asChild>
          <Link href="/community/asks/edit">
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('publish')}
          </Link>
        </Button>
      }
    >
      <AsksFilter
        search={search}
        setSearch={setSearch}
        filter={filter}
        setFilter={handleFilterChange}
      />

      <AsksList list={list} isLoading={isLoading} error={error} onRetry={() => void refetch()} />

      {!isLoading && !error ? (
        <CommunityPager
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          labels={{
            prev: tc('prevPage'),
            next: tc('nextPage'),
            info: tc('pageOf', { page, total: totalPages }),
          }}
        />
      ) : null}
    </FeaturePageShell>
  )
}