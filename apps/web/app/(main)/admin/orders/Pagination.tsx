// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import type { useTranslations } from 'next-intl'

import { ListPager } from '@/components/common'

export function Pagination({
  page,
  totalPages,
  total,
  setPage,
  t,
}: {
  page: number
  totalPages: number
  total: number
  setPage: (p: number) => void
  t: ReturnType<typeof useTranslations<'admin.orders'>>
}) {
  return (
    <ListPager
      summary={t('total', { total })}
      page={page}
      totalPages={totalPages}
      pageLabel={t('page', { page, total: totalPages })}
      prevLabel={t('prev')}
      nextLabel={t('next')}
      onPrev={() => setPage(Math.max(1, page - 1))}
      onNext={() => setPage(page + 1)}
    />
  )
}
