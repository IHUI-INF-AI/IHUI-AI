// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Megaphone } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { BannerAdminPage, type BannerExportColumn } from '@/components/admin/banner-admin'

export default function AdvertisePage() {
  const t = useTranslations('admin.advertise')

  const exportColumns: BannerExportColumn[] = [
    { key: 'id', title: 'ID' },
    { key: 'title', title: t('colTitle') },
    { key: 'position', title: t('colPosition') },
    { key: 'imageUrl', title: t('colImage') },
    { key: 'linkUrl', title: t('labelLink') },
    { key: 'sort', title: t('colSort') },
    {
      key: 'status',
      title: t('colStatus'),
      formatter: (v) => (v === 1 ? t('enabled') : t('disabled')),
    },
    { key: 'createdAt', title: t('colCreatedAt') },
  ]

  return (
    <BannerAdminPage
      queryKey="advertise"
      apiBase="/api/admin/advertise"
      permissionPrefix="advertise"
      hasPosition
      showCreatedAt
      imageClassName="h-10 w-10"
      emptyIcon={Megaphone}
      exportColumns={exportColumns}
      copy={{
        title: t('title'),
        exportLabel: t('export'),
        addLabel: t('add'),
        searchPlaceholder: t('searchPlaceholder'),
        total: (total) => t('total', { total }),
        prev: t('prevPage'),
        next: t('nextPage'),
        colTitle: t('colTitle'),
        colPosition: t('colPosition'),
        colImage: t('colImage'),
        colSort: t('colSort'),
        colStatus: t('colStatus'),
        colCreatedAt: t('colCreatedAt'),
        colActions: t('colActions'),
        loading: t('loading'),
        noData: t('noData'),
        enabled: t('enabled'),
        disabled: t('disabled'),
        edit: t('edit'),
        delete: t('delete'),
        deleteConfirm: (name) => t('confirmDelete', { name }),
        titleRequired: t('titleRequired'),
        editTitle: t('editTitle'),
        createTitle: t('createTitle'),
        labelTitle: t('labelTitle'),
        placeholderTitle: t('placeholderTitle'),
        labelPosition: t('labelPosition'),
        placeholderPosition: t('placeholderPosition'),
        labelImage: t('labelImage'),
        labelLink: t('labelLink'),
        placeholderLink: t('placeholderLink'),
        labelSort: t('labelSort'),
        labelEnabled: t('labelEnabled'),
        cancel: t('cancel'),
        save: t('save'),
        createSuccess: t('createSuccess'),
        updateSuccess: t('updateSuccess'),
        deleteSuccess: t('deleteSuccess'),
      }}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
