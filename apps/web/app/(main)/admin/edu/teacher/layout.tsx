'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'

import { AdminSectionTabs } from '@/components/common/AdminSectionTabs'

/**
 * 教师分区统一页签：教师名单 / 教师审核。
 * 审核页此前全站零入口。
 */
export default function EduTeacherLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('admin.edu.teacher')
  const tReview = useTranslations('admin.edu.teacher.review')

  return (
    <>
      <AdminSectionTabs
        items={[
          { href: '/admin/edu/teacher', label: t('title') },
          { href: '/admin/edu/teacher/review', label: tReview('title') },
        ]}
      />
      {children}
    </>
  )
}