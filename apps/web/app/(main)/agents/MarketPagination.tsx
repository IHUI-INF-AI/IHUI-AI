// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { useTranslations } from 'next-intl'

import { ListPager } from '@/components/common'

interface Props {
  total: number
  page: number
  totalPages: number
  onPrev: () => void
  onNext: () => void
}

export function MarketPagination({ total, page, totalPages, onPrev, onNext }: Props) {
  const t = useTranslations('agent')
  return (
    <ListPager
      summary={t('total', { total })}
      page={page}
      totalPages={totalPages}
      pageLabel={t('page', { page, total: totalPages })}
      prevLabel={t('prev')}
      nextLabel={t('next')}
      onPrev={onPrev}
      onNext={onNext}
    />
  )
}
