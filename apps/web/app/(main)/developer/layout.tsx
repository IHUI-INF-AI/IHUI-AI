// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  Activity,
  AlertTriangle,
  Bell,
  BookOpen,
  Building2,
  Code,
  FileText,
  FlaskConical,
  Gauge,
  Gift,
  GitBranch,
  Key,
  Layers,
  MessageSquare,
  Receipt,
  Settings,
  Terminal,
  Users,
  Webhook,
  Zap,
} from 'lucide-react'

import { CategoryShell, type CategoryNavGroup } from '@/components/layout'

export default function DeveloperLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('developer')
  const tApiDocs = useTranslations('developerApiDocsPage')
  const tBilling = useTranslations('developerBillingPage')
  const tConversations = useTranslations('developerConversationsPage')
  const tLimits = useTranslations('developerLimitsPage')
  const tSandbox = useTranslations('developerSandboxPage')
  const tVersions = useTranslations('developerVersionsPage')
  const tRelay = useTranslations('devRelay')
  const tPortal = useTranslations('developers')
  const pathname = usePathname()
  // IDE 页面撑满工作区,不渲染 Shell(2026-07-31 立,用户要求)
  if (pathname === '/developer/ide') {
    return <>{children}</>
  }
  // 2026-12-06:子页统一单 H1。正文自带主题 <h1> 的页面,容器标题降级为 <p>;
  // 只有正文没有主题标题的页面,才继续由容器标题充当该页唯一 H1。
  // 新增子页时:正文有 <h1> 就不要加进本清单;正文没有,才加进来。
  const shellTitledPaths = new Set([
    '/developer',
    '/developer/logs',
    '/developer/notifications',
    '/developer/settings',
    '/developer/team',
  ])
  const cleanPath = pathname.replace(/\/+$/, '')
  const shellOwnsHeading = shellTitledPaths.has(cleanPath)
  const navGroups: CategoryNavGroup[] = [
    {
      label: t('navDeveloper'),
      items: [
        { href: '/developer', label: t('navOverview'), icon: Terminal },
        { href: '/developer/relay/keys', label: t('navApiKeys'), icon: Key },
        { href: '/developer/relay', label: tRelay('overview'), icon: Zap },
        { href: '/developer/relay/usage', label: t('relayUsage.title'), icon: Activity },
        { href: '/developer/relay/benefits', label: t('benefits.title'), icon: Gift },
        { href: '/developer/billing', label: tBilling('title'), icon: Receipt },
        { href: '/developer/limits', label: tLimits('title'), icon: Gauge },
        { href: '/developer/logs', label: t('navLogs'), icon: FileText },
        { href: '/developer/notifications', label: t('notifications.title'), icon: Bell },
        { href: '/developer/team', label: t('navTeam'), icon: Users },
        { href: '/developer/enterprise', label: t('navEnterprise'), icon: Building2 },
        { href: '/developer/settings', label: t('settings.title'), icon: Settings },
      ],
    },
    {
      label: t('navTools'),
      items: [
        { href: '/developer/api-docs', label: tApiDocs('title'), icon: BookOpen },
        { href: '/developer/error-codes', label: t('errorCodes.title'), icon: AlertTriangle },
        { href: '/developer/capabilities', label: t('capabilities.title'), icon: Layers },
        { href: '/developer/sandbox', label: tSandbox('title'), icon: FlaskConical },
        { href: '/developer/versions', label: tVersions('title'), icon: GitBranch },
        { href: '/developer/webhooks', label: t('webhooks'), icon: Webhook },
        { href: '/developer/conversations', label: tConversations('title'), icon: MessageSquare },
        { href: '/developer/ide', label: t('navIde'), icon: Code },
        { href: '/developers', label: tPortal('title'), icon: BookOpen },
      ],
    },
  ]
  return (
    <CategoryShell
      title={t('shellTitle')}
      description={t('shellSubtitle')}
      icon={Terminal}
      navGroups={navGroups}
      contentOwnsH1={!shellOwnsHeading}
      manageDocumentTitle
    >
      {children}
    </CategoryShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
