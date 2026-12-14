'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'

import { AdminSectionTabs } from '@/components/common/AdminSectionTabs'

/**
 * 班级分区统一页签：班级 / 班级成员 / 班级课表。
 * 成员与课表两页此前全站零入口。
 */
export default function EduClassLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('admin.edu.class')
  const tMembers = useTranslations('admin.eduClassMembers')
  const tSchedule = useTranslations('admin.eduClassSchedule')

  return (
    <>
      <AdminSectionTabs
        items={[
          { href: '/admin/edu/class', label: t('title') },
          { href: '/admin/edu/class/members', label: tMembers('title') },
          { href: '/admin/edu/class/schedule', label: tSchedule('title') },
        ]}
      />
      {children}
    </>
  )
}