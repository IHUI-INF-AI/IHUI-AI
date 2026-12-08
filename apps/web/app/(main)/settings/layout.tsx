// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { usePathname } from 'next/navigation'
import { Settings2 } from 'lucide-react'
import { CategoryShell, type CategoryNavGroup } from '@/components/layout'
import { NAV_GROUPS } from './helpers'

/** 设置中心各子页的标签名(与侧栏菜单同一套叫法),未列出的段回落为「设置」。 */
const SETTINGS_PAGE_LABELS: Record<string, string> = {
  'account-deletion': '账号注销',
  activity: '活动记录',
  'agent-security': '智能体安全',
  'api-keys': '接口密钥',
  appearance: '外观',
  authorizations: '授权管理',
  billing: '账单',
  'connected-accounts': '关联账号',
  dashboard: '概览',
  'data-export': '数据导出',
  'data-rights': '数据权利',
  devices: '登录设备',
  gateway: '网关',
  'icp-record': '备案信息',
  import: '数据导入',
  llm: '模型设置',
  'login-security': '登录安全',
  'model-record': '模型记录',
  notifications: '通知',
  preferences: '偏好',
  privacy: '隐私',
  'security-log': '安全日志',
  'tenant-apps': '租户应用',
  usage: '用量',
}

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('settings')
  const pathname = usePathname()

  // 2026-12-07 标签标题收敛:本布局是客户端组件(不能导出 metadata),/settings 下 22 页原先
  // 全部继承 (main) 的默认标题「工作区 — AI 对话 / Agent / RAG / 内容创作」,与设置中心无关。
  // 这里按二级路由落准确标题;设置页不进 sitemap、不被索引,故无须为拆 server/client 动结构。
  useEffect(() => {
    // 页面自带 metadata 时 Next 已写好标题,这里不能覆盖(设置中心当前 0 页,留作护栏)。
    if (!document.title.startsWith('工作区')) return
    const seg = pathname.replace(/^\/settings\/?/, '').split('/')[0] ?? ''
    const label = SETTINGS_PAGE_LABELS[seg]
    document.title = label ? `${label} · 设置 | IHUI AI` : '设置 | IHUI AI'
  }, [pathname])

  // 2026-12-06:子页统一单 H1。正文自带主题 <h1> 的页面,容器标题降级为 <p>;
  // 只有正文没有主题标题的页面,才继续由容器标题充当该页唯一 H1。
  // 新增子页时:正文有 <h1> 就不要加进本清单;正文没有,才加进来。
  const shellTitledPaths = new Set([
    '/settings',
    '/settings/account-deletion',
    '/settings/activity',
    '/settings/authorizations',
    '/settings/billing',
    '/settings/connected-accounts',
    '/settings/dashboard',
    '/settings/data-export',
    '/settings/devices',
    '/settings/icp-record',
    '/settings/login-security',
    '/settings/model-record',
    '/settings/usage',
  ])
  const cleanPath = pathname.replace(/\/+$/, '')
  const shellOwnsHeading = shellTitledPaths.has(cleanPath)
  const navGroups: CategoryNavGroup[] = NAV_GROUPS.map((group) => ({
    label: group.labelKey ? t(group.labelKey) : undefined,
    items: group.items.map((item) => ({
      href: item.href,
      label: t(item.labelKey),
      icon: item.icon,
    })),
  }))

  return (
    <CategoryShell
      title={t('title')}
      description={t('subtitle')}
      icon={Settings2}
      navGroups={navGroups}
      contentOwnsH1={!shellOwnsHeading}
    >
      {children}
    </CategoryShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
