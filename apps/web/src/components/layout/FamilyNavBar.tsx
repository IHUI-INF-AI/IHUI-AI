// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { CSSProperties } from 'react'

/**
 * 同族页面横向切换条(2026-12-10 立)
 *
 * 立因:全站有若干「一个功能被拆成四到六个页面、彼此完全不互通」的族 ——
 * 记忆/上下文、工具/MCP、工作流/自动化、能力/功能中心。用户从侧栏进其中一个,
 * 就再也看不到同族其余页面,只能退回侧栏重新找;而侧栏这些项又分散在不同分组。
 *
 * 做法:在 MainShell 的内容区顶部按路径自动挂一条族内切换条。
 *  - 只在命中族表的页面出现,其他页面零影响(不占高度);
 *  - 每个族只有一份清单,页面顺序固定,不随入口变化;
 *  - 只做导航,不改任何页面的数据与能力。
 *
 * 与页面内已有的二级导航(知识/社区/资讯/应用/技能/定价/内容/收件箱)不重叠:
 * 本表刻意不收录那些族,避免同一条导航出现两遍。
 */
interface FamilyItem {
  href: string
  label: string
}

interface Family {
  /** 无障碍标签 */
  ariaLabel: string
  items: FamilyItem[]
}

const FAMILIES: Family[] = [
  {
    ariaLabel: '知识导航',
    items: [
      { href: '/knowledge', label: '记忆搜索' },
      { href: '/knowledge-base', label: '知识库管理' },
      { href: '/knowledge-rag', label: 'RAG 知识库' },
      { href: '/knowledge-cards', label: '知识卡片' },
      { href: '/knowledge-graph', label: '知识图谱' },
      { href: '/knowledge-planet', label: '知识星球' },
    ],
  },
  {
    ariaLabel: '记忆与上下文导航',
    items: [
      { href: '/memory', label: '记忆库' },
      { href: '/memory-manager', label: '记忆管理' },
      { href: '/context', label: '上下文' },
      { href: '/context-compaction', label: '上下文压缩' },
    ],
  },
  {
    ariaLabel: '工具与连接导航',
    items: [
      { href: '/tools', label: '工具中心' },
      { href: '/web-tools', label: '网页工具' },
      { href: '/connectors', label: '连接器' },
      { href: '/plugins', label: '插件市场' },
      { href: '/mcp-store', label: 'MCP 商店' },
      { href: '/mcp-projects', label: 'MCP 项目' },
    ],
  },
  {
    ariaLabel: '自动化导航',
    items: [
      { href: '/workflows', label: '工作流' },
      { href: '/automations', label: '自动化' },
      { href: '/orchestration', label: '编排' },
      { href: '/hooks', label: '钩子' },
    ],
  },
  {
    ariaLabel: '能力导航',
    items: [
      { href: '/capabilities', label: '能力总览' },
      { href: '/capability-market', label: '能力市场' },
      { href: '/rea-capabilities', label: 'REA 能力' },
      { href: '/feature-center', label: '功能中心' },
    ],
  },
]

/** 语言前缀(app/(main)/en、/ja、/ko、/zh-TW、/zh-CN 是独立目录),匹配前先剥掉 */
const LOCALE_PREFIXES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']

function stripLocale(pathname: string): string {
  const segments = pathname.split('/').filter(Boolean)
  if (segments.length > 0 && LOCALE_PREFIXES.includes(segments[0])) {
    return `/${segments.slice(1).join('/')}`
  }
  return pathname || '/'
}

function matches(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

function findFamily(pathname: string): Family | null {
  for (const family of FAMILIES) {
    if (family.items.some((item) => matches(pathname, item.href))) return family
  }
  return null
}

const PILL_BASE: CSSProperties = {
  borderRadius: 999,
  padding: '5px 14px',
  fontSize: 13,
  lineHeight: 1.5,
  textDecoration: 'none',
  whiteSpace: 'nowrap',
}

const PILL_ACTIVE: CSSProperties = {
  ...PILL_BASE,
  fontWeight: 600,
  color: '#fff',
  background: 'var(--color-brand-accent-deep, #4A7A96)',
}

const PILL_IDLE: CSSProperties = {
  ...PILL_BASE,
  fontWeight: 500,
  color: 'var(--color-text-secondary, #66727d)',
  background: 'var(--color-surface-card, #fff)',
  border: '1px solid var(--color-border-light, #e8edf2)',
}

export function FamilyNavBar() {
  const pathname = stripLocale(usePathname() ?? '/')
  const family = findFamily(pathname)
  if (!family) return null

  return (
    <nav
      aria-label={family.ariaLabel}
      className="flex shrink-0 gap-2 overflow-x-auto border-b border-stroke-subtle bg-shell-panel px-4 py-2"
    >
      {family.items.map((item) => {
        const active = matches(pathname, item.href)
        return active ? (
          <span key={item.href} aria-current="page" style={PILL_ACTIVE}>
            {item.label}
          </span>
        ) : (
          <Link key={item.href} href={item.href} style={PILL_IDLE}>
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
