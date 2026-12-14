'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'

import { AdminSectionTabs } from '@/components/common/AdminSectionTabs'

/**
 * 证书分区统一页签：证书管理 / 证书模板 / 已发证书。
 * 模板与已发证书两页此前全站零入口，只能手输地址进入。
 */
export default function EduCertificateLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('admin.edu.certificate')
  const tTpl = useTranslations('admin.eduCertTemplate')

  return (
    <>
      <AdminSectionTabs
        items={[
          { href: '/admin/edu/certificate', label: t('title') },
          { href: '/admin/edu/certificate/templates', label: tTpl('title') },
          { href: '/admin/edu/certificate/issued', label: t('issuedTitle') },
        ]}
      />
      {children}
    </>
  )
}