// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { useTranslations } from 'next-intl'
import { AdminCategoryPage } from '@/components/admin/category-admin'

export default function Page() {
  const t = useTranslations('admin.resources')
  return (
    <AdminCategoryPage
      namespace="admin.resources"
      apiBase="/api/admin/resources/categories"
      backHref="/admin/resources"
      backLabel={t('backToResources')}
    />
  )
}
