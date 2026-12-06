// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { usePathname } from 'next/navigation'
import {
  User,
  ShieldCheck,
  Lock,
  FileText,
  HelpCircle,
  MessageSquare,
  Users,
  UserCheck,
  UserPlus,
  ClipboardList,
  FileQuestion,
  Download,
} from 'lucide-react'
import { CategoryShell, type CategoryNavGroup } from '@/components/layout'

export default function UserLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('user')
  const pathname = usePathname()
  // 2026-12-06:子页统一单 H1。正文自带主题 <h1> 的页面,容器标题降级为 <p>;
  // 只有正文没有主题标题的页面,才继续由容器标题充当该页唯一 H1。
  // 新增子页时:正文有 <h1> 就不要加进本清单;正文没有,才加进来。
  const shellTitledPaths = new Set([
    '/user',
    '/user/articles',
    '/user/ask',
    '/user/circle',
    '/user/comment',
    '/user/exam',
    '/user/fans',
    '/user/follow',
    '/user/profile',
    '/user/realname',
    '/user/resource',
    '/user/security',
    '/user/sign-up',
  ])
  const cleanPath = pathname.replace(/\/+$/, '')
  const shellOwnsHeading = shellTitledPaths.has(cleanPath)
  const navGroups: CategoryNavGroup[] = [
    {
      label: t('navAccount'),
      items: [
        { href: '/user/profile', label: t('navProfile'), icon: User },
        { href: '/user/realname', label: t('navRealname'), icon: ShieldCheck },
        { href: '/user/security', label: t('navSecurity'), icon: Lock },
      ],
    },
    {
      label: t('navContent'),
      items: [
        { href: '/user/articles', label: t('navArticles'), icon: FileText },
        { href: '/user/ask', label: t('navAsk'), icon: HelpCircle },
        { href: '/user/comment', label: t('navComment'), icon: MessageSquare },
        { href: '/user/circle', label: t('navCircle'), icon: Users },
      ],
    },
    {
      label: t('navInteraction'),
      items: [
        { href: '/user/fans', label: t('navFans'), icon: UserCheck },
        { href: '/user/follow', label: t('navFollow'), icon: UserPlus },
        { href: '/user/sign-up', label: t('navSignUp'), icon: ClipboardList },
      ],
    },
    {
      label: t('navLearning'),
      items: [
        { href: '/user/exam', label: t('navExam'), icon: FileQuestion },
        { href: '/user/resource', label: t('navResource'), icon: Download },
      ],
    },
  ]

  return (
    <CategoryShell
      title={t('title')}
      description={t('subtitle')}
      icon={User}
      navGroups={navGroups}
      contentOwnsH1={!shellOwnsHeading}
    >
      {children}
    </CategoryShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
