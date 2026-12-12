// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { useTranslations } from 'next-intl'
import { AdminCategoryPage } from '@/components/admin/category-admin'

export default function Page() {
  const t = useTranslations('admin.news')
  return (
    <AdminCategoryPage
      namespace="admin.news"
      apiBase="/api/admin/news/categories"
      hasParent={false}
      showCreatedAt
      backHref="/admin/news"
      backLabel={t('backToNews')}
    />
  )
}
