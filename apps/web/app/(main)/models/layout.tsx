// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { usePathname } from 'next/navigation'

import { CategoryShell, type CategoryNavGroup } from '@/components/layout'
import {
  Activity,
  BarChart3,
  Bot,
  Cable,
  Cloud,
  Coins,
  FileCode,
  FileText,
  FlaskConical,
  Key,
  Mail,
  Rocket,
} from 'lucide-react'

export default function ModelsLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('models')
  const tNav = useTranslations('nav')
  const pathname = usePathname()
  // 2026-12-06:子页统一单 H1。正文自带主题 <h1> 的页面,容器标题降级为 <p>;
  // 只有正文没有主题标题的页面,才继续由容器标题充当该页唯一 H1。
  // 新增子页时:正文有 <h1> 就不要加进本清单;正文没有,才加进来。
  const shellTitledPaths = new Set(['/models/usage'])
  const cleanPath = pathname.replace(/\/+$/, '')
  const isModelsIndex = cleanPath === '/models'
  const shellOwnsHeading = shellTitledPaths.has(cleanPath)
  // 2026-12-07:假数据页全部下线后,容器只指真页;密钥/文档两个真实现属开发者域,
  // 单独一组直达,不再在模型域里留一层假入口。
  const navGroups: CategoryNavGroup[] = [
    {
      label: t('navModel'),
      items: [
        { href: '/models', label: t('navOverview'), icon: Bot },
        { href: '/models/pricing', label: tNav('modelPricingNav'), icon: Coins },
        { href: '/models/openclaw', label: t('openclaw.title'), icon: Rocket },
        { href: '/models/channels', label: t('navChannels'), icon: Cable },
        { href: '/available-channels', label: t('navAvailable'), icon: Cloud },
      ],
    },
    {
      label: t('navUsage'),
      items: [
        { href: '/models/usage', label: t('navUsageStats'), icon: BarChart3 },
        { href: '/models/prompts', label: t('navPrompts'), icon: FileText },
        { href: '/models/eval', label: t('navEval'), icon: FlaskConical },
        { href: '/models/trajectory', label: t('navTrajectory'), icon: Activity },
        // 2026-12-24 体检整改(9.56):原模型域简化联系页与 /contact 重复且含占位联系方式，
        // 已删除独立路由，统一指向全站联系页。
        { href: '/contact', label: t('contact.title'), icon: Mail },
      ],
    },
    {
      label: t('navKey'),
      items: [
        { href: '/developer/relay/keys', label: t('navApiKeys'), icon: Key },
        { href: '/developer/api-docs', label: t('navApiDocs'), icon: FileCode },
      ],
    },
  ]
  return (
    <CategoryShell
      title={t('shellTitle')}
      description={t('shellSubtitle')}
      icon={Bot}
      navGroups={navGroups}
      contentOwnsH1={!shellOwnsHeading}
      hideHead={isModelsIndex}
      manageDocumentTitle
    >
      {children}
    </CategoryShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
