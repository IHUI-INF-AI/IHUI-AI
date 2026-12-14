'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'

import { AdminSectionTabs } from '@/components/common/AdminSectionTabs'

/**
 * 学员分区统一页签：学员名单 / 学员等级。
 * 等级页此前全站零入口。
 */
export default function EduStudentLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('admin.edu.student')
  const tLevels = useTranslations('admin.edu.student.levels')

  return (
    <>
      <AdminSectionTabs
        items={[
          { href: '/admin/edu/student', label: t('title') },
          { href: '/admin/edu/student/levels', label: tLevels('title') },
        ]}
      />
      {children}
    </>
  )
}