// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect } from 'react'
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
  QrCode,
} from 'lucide-react'
import { CategoryShell, type CategoryNavGroup } from '@/components/layout'

/** 个人中心各子页的标签名(与侧栏菜单同一套叫法);未列出的动态段按「用户主页」处理。 */
const USER_PAGE_LABELS: Record<string, string> = {
  profile: '个人资料',
  'qr-code': '我的二维码',
  articles: '我的文章',
  ask: '我的提问',
  circle: '我的圈子',
  comment: '我的评论',
  exam: '我的考试',
  fans: '粉丝',
  follow: '关注',
  'learn-record': '学习记录',
  realname: '实名认证',
  resource: '我的资源',
  security: '账号安全',
  'sign-up': '报名',
  subscription: '订阅',
}

export default function UserLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('user')
  const tNav = useTranslations('nav')
  const pathname = usePathname()

  const segment = pathname.replace(/^\/user\/?/, '').split('/')[0] ?? ''
  const pageLabel = USER_PAGE_LABELS[segment]
  // 2026-12-24 体检 9.28：/user/<id> 是公开用户主页，不属于个人中心。
  // 之前它被本布局套上「个人中心」头卡与私人侧栏（我的文章、我的二维码、账号安全等），
  // 看别人主页却看到自己的私人菜单；公开主页应独立渲染，仅保留正文。
  const isPublicProfile = !pageLabel && /^\/user\/[^/]+\/?$/.test(pathname)

  // 2026-12-07 标签标题收敛:本布局是客户端组件(不能导出 metadata),/user 下 16 页原先
  // 全部继承 (main) 的默认标题「工作区 — AI 对话 / Agent / RAG / 内容创作」,与个人中心无关。
  // 这里按二级路由落准确标题;页面不进 sitemap、不被索引,故无须为拆 server/client 动结构。
  useEffect(() => {
    // 页面自带 metadata 时 Next 已写好标题,这里不能覆盖(个人中心当前 0 页,留作护栏)。
    if (!document.title.startsWith('工作区')) return
    document.title = isPublicProfile
      ? '用户主页 · IHUI AI'
      : pageLabel
        ? `${pageLabel} · 个人中心 | IHUI AI`
        : '个人中心 | IHUI AI'
  }, [isPublicProfile, pageLabel, pathname])
  // 公开用户主页不挂个人中心壳：避免把「个人中心」头卡与私人侧栏套到别人的主页上。
  if (isPublicProfile) return <>{children}</>

  // 2026-12-06:子页统一单 H1。正文自带主题 <h1> 的页面,容器标题降级为 <p>;
  // 只有正文没有主题标题的页面,才继续由容器标题充当该页唯一 H1。
  // 新增子页时:正文有 <h1> 就不要加进本清单;正文没有,才加进来。
  const shellTitledPaths = new Set(['/user', '/user/profile', '/user/realname', '/user/sign-up'])
  const cleanPath = pathname.replace(/\/+$/, '')
  const shellOwnsHeading = shellTitledPaths.has(cleanPath)
  const navGroups: CategoryNavGroup[] = [
    {
      label: t('navAccount'),
      items: [
        { href: '/user/profile', label: t('navProfile'), icon: User },
        { href: '/user/realname', label: t('navRealname'), icon: ShieldCheck },
        { href: '/settings/login-security', label: t('navSecurity'), icon: Lock },
        // 2026-12-18:原挂在二级标签条「个人主页导航」的我的二维码,收进本布局导航
        { href: '/user/qr-code', label: tNav('myQrCode'), icon: QrCode },
      ],
    },
    {
      label: t('navContent'),
      items: [
        { href: '/learn/me/my-articles', label: t('navArticles'), icon: FileText },
        { href: '/learn/me/my-asks', label: t('navAsk'), icon: HelpCircle },
        { href: '/comments', label: t('navComment'), icon: MessageSquare },
        { href: '/learn/me/my-circles', label: t('navCircle'), icon: Users },
      ],
    },
    {
      label: t('navInteraction'),
      items: [
        { href: '/following?tab=followers', label: t('navFans'), icon: UserCheck },
        { href: '/following', label: t('navFollow'), icon: UserPlus },
        { href: '/user/sign-up', label: t('navSignUp'), icon: ClipboardList },
      ],
    },
    {
      label: t('navLearning'),
      items: [
        { href: '/member/exam/record', label: t('navExam'), icon: FileQuestion },
        { href: '/learn/me/my-resources', label: t('navResource'), icon: Download },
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
