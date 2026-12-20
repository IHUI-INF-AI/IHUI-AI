// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import { readFileSync } from 'node:fs'

const mockPathname = vi.hoisted(() => ({ value: '/' as string | null }))
vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname.value,
}))
// FamilyNavBar 隐藏路由小隐藏项标题走 nav.* 词条；测试只验 href 归族，回显键名即可。
vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, {
      has: (_key: string) => false,
    }),
}))

import { FamilyNavBar } from '../FamilyNavBar'
import { useNavVisibilityStore } from '@/stores/nav-visibility'
import { UI_ROUTES } from '@/lib/ui-routes.generated'
import { resolve } from 'node:path'

/**
 * 族导航回归:锁三件事,防止后续改页面时把同族互链改丢。
 *
 * 1. 族表里的每个 href 必须指向真实路由(动态段如 /messages/:type 按正则匹配)。
 *    以前 knowledge-subnav 只登记 3 页、另 3 页无处可去,就是没有这类门禁。
 * 2. 一个路径最多归一个族,且族内 href 不重复(否则同一页会出现两枚相同胶囊)。
 * 3. 语言前缀(/en、/zh-TW...)必须剥掉再判族,否则英文界面下整条导航消失。
 */

function routeMatchers(): RegExp[] {
  return UI_ROUTES.map((route) => {
    const pattern = route.path
      .split('/')
      .map((segment) =>
        segment.startsWith(':') ? '[^/]+' : segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      )
      .join('/')
    return new RegExp(`^${pattern}$`)
  })
}

function readFamilyHrefs(): string[] {
  // 直接读源码里的族表:FAMILIES 是模块级常量,不会出现在组件函数的 toString() 里。
  // jsdom 下 import.meta.url 不是 file:// 协议,按 vitest 的 cwd(apps/web)取绝对路径。
  const source = readFileSync(
    resolve(process.cwd(), 'src/components/layout/FamilyNavBar.tsx'),
    'utf8',
  )
  const familyBlock = source.slice(source.indexOf('const FAMILIES'), source.indexOf('/** 语言前缀'))
  // matchAll 的捕获组在 noUncheckedIndexedAccess 下是 string | undefined，空值直接丢弃
  return [...familyBlock.matchAll(/href:\s*'([^']+)'/g)].flatMap((match) =>
    match[1] ? [match[1]] : [],
  )
}

describe('FamilyNavBar', () => {
  beforeEach(() => {
    mockPathname.value = '/'
    useNavVisibilityStore.setState({ hiddenTiers: [] })
    cleanup()
  })

  it('族表内每个 href 都命中真实路由,且全局不重复', () => {
    const hrefs = readFamilyHrefs()
    expect(hrefs.length).toBeGreaterThanOrEqual(55)
    expect(new Set(hrefs).size).toBe(hrefs.length)

    const matchers = routeMatchers()
    // 带查询串的胶囊（如 /following?tab=followers）按 path 部分判路由，查询串不参与路由匹配。
    const missing = hrefs.filter((href) => {
      const path = href.split('?')[0] ?? href
      return !matchers.some((matcher) => matcher.test(path))
    })
    expect(missing).toEqual([])
  })

  it('/knowledge-base 归知识族:三页主干齐全(原记忆搜索门户已删),当前页只有一枚且为「知识库管理」', () => {
    mockPathname.value = '/knowledge-base'
    const { container } = render(<FamilyNavBar />)
    const nav = container.querySelector('nav')
    expect(nav).not.toBeNull()
    expect(nav?.getAttribute('aria-label')).toBe('知识导航')

    const labels = [...container.querySelectorAll('a, span[aria-current="page"]')].map(
      (el) => el.textContent,
    )
    expect(labels).toEqual(['知识库管理', 'RAG 知识库', '知识图谱'])

    const current = container.querySelectorAll('[aria-current="page"]')
    expect(current).toHaveLength(1)
    expect(current[0]?.textContent).toBe('知识库管理')
  })

  it('简洁模式隐藏档位入口:知识导航只余三枚主干,智能体导航只余智能体与超级智能体两枚', () => {
    useNavVisibilityStore.setState({
      hiddenTiers: ['developer', 'relayOps', 'advancedAi', 'experimental'],
    })
    mockPathname.value = '/knowledge-base'
    const { container } = render(<FamilyNavBar />)
    const labels = [...container.querySelectorAll('a, span[aria-current="page"]')].map(
      (el) => el.textContent,
    )
    expect(labels).toEqual(['知识库管理', 'RAG 知识库', '知识图谱'])

    // 简洁模式下 子智能体/云端智能体(高级 AI 档)被隐藏,智能体条只余两枚主干标签
    cleanup()
    mockPathname.value = '/agents'
    const agents = render(<FamilyNavBar />)
    const agentLabels = [...agents.container.querySelectorAll('a, span[aria-current="page"]')].map(
      (el) => el.textContent,
    )
    expect(agentLabels).toEqual(['智能体', '超级智能体'])
  })

  it('/notifications 通知中心不挂二级标签条(原收件箱族已随站内消息合并下线)', () => {
    mockPathname.value = '/notifications'
    const { container } = render(<FamilyNavBar />)
    expect(container.querySelector('nav')).toBeNull()
  })

  it('语言前缀不影响判族:/zh-TW/knowledge-graph 仍归知识族且激活「知识图谱」', () => {
    mockPathname.value = '/zh-TW/knowledge-graph'
    const { container } = render(<FamilyNavBar />)
    expect(container.querySelector('nav')?.getAttribute('aria-label')).toBe('知识导航')
    expect(container.querySelector('[aria-current="page"]')?.textContent).toBe('知识图谱')
  })

  it('/purchase 归钱包族并激活充值入口', () => {
    mockPathname.value = '/purchase'
    const { container } = render(<FamilyNavBar />)
    expect(container.querySelector('nav')?.getAttribute('aria-label')).toBe('钱包导航')
    expect(container.querySelector('[aria-current="page"]')?.textContent).toBe('充值')
  })

  it('/assets 由页内完整页签承载,不再重复挂一条钱包导航占高度', () => {
    mockPathname.value = '/assets'
    const { container } = render(<FamilyNavBar />)
    expect(container.querySelector('nav')).toBeNull()
  })

  it('/settings/api-keys 不属于任何族:不渲染导航条,不占内容区高度', () => {
    mockPathname.value = '/settings/api-keys'
    const { container } = render(<FamilyNavBar />)
    expect(container.querySelector('nav')).toBeNull()
  })

  it('路径为 null(SSR 首帧)时不渲染,避免水合前闪出一条空导航', () => {
    mockPathname.value = null
    const { container } = render(<FamilyNavBar />)
    expect(container.querySelector('nav')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
