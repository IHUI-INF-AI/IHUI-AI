// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { FileCheck, FilePlus2, History, MapPin, Ticket } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { PageContainer } from '@/components/common'
import { ModuleEntryGrid, type ModuleEntryItem } from '@/components/common/ModuleEntryGrid'

/**
 * 会员模块总览入口（2026-12-24 页面体检 9.43）。
 * 直接访问 /member 不再 404；五个子页与会员族条同源，登录态由 /member/layout 统一呈现。
 */
export default function MemberLandingPage() {
  const t = useTranslations('nav')
  const items: ModuleEntryItem[] = [
    { href: '/member/coupons', label: t('memberCoupons'), icon: Ticket },
    { href: '/member/exam/sign-up', label: t('examSignup'), icon: FilePlus2 },
    { href: '/member/exam/record', label: t('examRecords'), icon: FileCheck },
    { href: '/member/addresses', label: t('memberAddresses'), icon: MapPin },
    { href: '/member/history', label: t('memberHistory'), icon: History },
  ]

  return (
    <PageContainer padded={false} className="space-y-4">
      <header>
        <h1 className="text-title-lg font-semibold">{t('member')}</h1>
      </header>
      <ModuleEntryGrid items={items} />
    </PageContainer>
  )
}
