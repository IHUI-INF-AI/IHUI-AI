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
// 2026-12-22:族条标签与无障碍名已全部走 nav.* 词条,这里按真实 zh-CN 语言包解析,
// 断言才能同时守住「词条存在」与「文案符合预期」(旧实现回显键名,组件一改词条即大面积误红)。
vi.mock('next-intl', async () => {
  const { readFileSync } = await import('node:fs')
  const { resolve } = await import('node:path')
  const nav = (
    JSON.parse(
      readFileSync(resolve(process.cwd(), '../../packages/i18n/messages/web/zh-CN.json'), 'utf8'),
    ) as { nav: Record<string, string> }
  ).nav
  return {
    useTranslations: (ns?: string) =>
      Object.assign((key: string) => (ns === 'nav' ? (nav[key] ?? key) : key), {
        has: (key: string) => (ns === 'nav' ? key in nav : false),
      }),
  }
})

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
    // 2026-12-19 页面治理:市场/知识/智能体/会员等族按主干收敛后为 54 枚(此前 >=55 下限已过期)
    expect(hrefs.length).toBeGreaterThanOrEqual(54)
    expect(new Set(hrefs).size).toBe(hrefs.length)

    const matchers = routeMatchers()
    // 带查询串的胶囊（如 /following?tab=followers）按 path 部分判路由，查询串不参与路由匹配。
    const missing = hrefs.filter((href) => {
      const path = href.split('?')[0] ?? href
      return !matchers.some((matcher) => matcher.test(path))
    })
    expect(missing).toEqual([])
  })

  it('/knowledge-base 归知识族:六页同族齐全(知识库管理/智能检索知识库/知识图谱/SAG2/知识卡片/代码仓库百科),当前页只有一枚且为「知识库管理」', () => {
    mockPathname.value = '/knowledge-base'
    const { container } = render(<FamilyNavBar />)
    const nav = container.querySelector('nav')
    expect(nav).not.toBeNull()
    expect(nav?.getAttribute('aria-label')).toBe('知识导航')

    const labels = [...container.querySelectorAll('a, span[aria-current="page"]')].map(
      (el) => el.textContent,
    )
    expect(labels).toEqual([
      '知识库管理',
      '智能检索知识库',
      '知识图谱',
      'SAG2 词法多跳检索',
      '知识卡片',
      '代码仓库百科',
    ])

    const current = container.querySelectorAll('[aria-current="page"]')
    expect(current).toHaveLength(1)
    expect(current[0]?.textContent).toBe('知识库管理')
  })

  it('/workflows 归自动化族:14 个同族页一键互跳且仅当前页高亮', () => {
    mockPathname.value = '/workflows'
    const { container } = render(<FamilyNavBar />)
    expect(container.querySelector('nav')?.getAttribute('aria-label')).toBe('自动化导航')
    const links = [...container.querySelectorAll('a')]
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/workflows',
      '/automations',
      '/orchestration',
      '/hooks',
      '/schedule',
      '/agent-plan',
      '/agent-timeline',
      '/agent-workbench',
      '/a2a',
      '/deep-research',
      '/forge',
      '/openclaw',
      '/computer-use',
      '/agent-runtime',
    ])
    const current = container.querySelectorAll('[aria-current="page"]')
    expect(current).toHaveLength(1)
    expect(current[0]?.textContent).toBe('工作流')
  })

  it('/vip 归会员与订阅族:16 个同族页一键互跳且仅当前页高亮', () => {
    mockPathname.value = '/vip'
    const { container } = render(<FamilyNavBar />)
    expect(container.querySelector('nav')?.getAttribute('aria-label')).toBe('会员与定价导航')
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    for (const href of [
      '/vip/details',
      '/vip/enterprise',
      '/vip/license',
      '/vip/refund',
      '/subscriptions',
      '/orders',
      '/refund',
      '/earnings',
    ]) {
      expect(hrefs, href).toContain(href)
    }
    const current = container.querySelectorAll('[aria-current="page"]')
    expect(current).toHaveLength(1)
    expect(current[0]?.textContent).toBe('会员中心')
  })

  it('市场导航收敛为四个找能力主入口,旧附属市场页不再并列在标签条', () => {
    mockPathname.value = '/plugins'
    const { container } = render(<FamilyNavBar />)
    expect(container.querySelector('nav')?.getAttribute('aria-label')).toBe('市场导航')
    const links = [...container.querySelectorAll('a')]
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/skills/market',
      '/mcp-store',
      '/plugins',
      '/agents',
    ])
    expect(links.map((a) => a.textContent)).toEqual(['技能市场', '工具扩展', '插件市场', 'AI应用'])
  })

  it('学习导航与学员导航互相提供跨族入口（学习中心 ↔ 学员中心）', () => {
    mockPathname.value = '/learn'
    const learn = render(<FamilyNavBar />)
    const learnLinks = [...learn.container.querySelectorAll('a')]
    const toStudent = learnLinks.find((a) => a.getAttribute('href') === '/learn/me')
    expect(toStudent?.textContent).toBe('学员中心')
    expect(toStudent?.getAttribute('aria-current')).toBeNull()
    cleanup()

    mockPathname.value = '/learn/me'
    const student = render(<FamilyNavBar />)
    const studentLinks = [...student.container.querySelectorAll('a')]
    const toLearn = studentLinks.find((a) => a.getAttribute('href') === '/learn')
    expect(toLearn?.textContent).toBe('学习')
    expect(toLearn?.getAttribute('aria-current')).toBeNull()
  })

  it('/learn/me/notes 归学员族:与 /learn 重叠时按最长前缀选族且仅当前页高亮', () => {
    mockPathname.value = '/learn/me/notes'
    const { container } = render(<FamilyNavBar />)
    expect(container.querySelector('nav')?.getAttribute('aria-label')).toBe('学员中心导航')
    const current = container.querySelectorAll('[aria-current="page"]')
    expect(current).toHaveLength(1)
    expect(current[0]?.textContent).toBe('学习笔记')
  })

  it('/hr/my-payroll 归人事族:六个员工自助页互相可达且仅当前页高亮', () => {
    mockPathname.value = '/hr/my-payroll'
    const { container } = render(<FamilyNavBar />)
    expect(container.querySelector('nav')?.getAttribute('aria-label')).toBe('人事部')
    const links = [...container.querySelectorAll('a')]
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/hr/my-attendance',
      '/hr/my-leave',
      '/hr/my-payroll',
      '/hr/my-perf',
      '/hr/my-training',
      '/hr/my-expense',
    ])
    expect(links.map((a) => a.textContent)).toEqual([
      '员工考勤',
      '我的请假',
      '我的工资条',
      '我的绩效',
      '我的培训',
      '我的报销',
    ])
    const current = container.querySelectorAll('[aria-current="page"]')
    expect(current).toHaveLength(1)
    expect(current[0]?.textContent).toBe('我的工资条')
  })

  it('简洁模式隐藏档位入口:知识导航只余四枚(知识卡片/代码仓库百科为实验档隐藏),智能体导航只余智能体与超级智能体两枚', () => {
    useNavVisibilityStore.setState({
      hiddenTiers: ['developer', 'relayOps', 'advancedAi', 'experimental'],
    })
    mockPathname.value = '/knowledge-base'
    const { container } = render(<FamilyNavBar />)
    const labels = [...container.querySelectorAll('a, span[aria-current="page"]')].map(
      (el) => el.textContent,
    )
    expect(labels).toEqual(['知识库管理', '智能检索知识库', '知识图谱', 'SAG2 词法多跳检索'])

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

  // 2026-12-24 全站页面体检:补进族表的词条曾被并发同步整文件覆盖,标签会静默回显裸键。
  // 加一把词条齐全锁:族表里的每个 labelKey 与 ariaLabelKey,五语言 nav 都必须有非空译文。
  it('族条词条五语言齐全:FAMILIES 的 labelKey 与 ariaLabelKey 在 nav 命名空间都有译文', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'src/components/layout/FamilyNavBar.tsx'),
      'utf8',
    )
    const familyBlock = source.slice(
      source.indexOf('const FAMILIES'),
      source.indexOf('/** 语言前缀'),
    )
    const keys = [
      ...new Set(
        [...familyBlock.matchAll(/(?:labelKey|ariaLabelKey):\s*'([^']+)'/g)].map((m) => m[1] ?? ''),
      ),
    ]
    expect(keys.length).toBeGreaterThan(20)
    const missing: string[] = []
    for (const loc of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const json = JSON.parse(
        readFileSync(
          resolve(process.cwd(), `../../packages/i18n/messages/web/${loc}.json`),
          'utf8',
        ),
      ) as { nav?: Record<string, string> }
      for (const key of keys) {
        const value = json.nav?.[key]
        if (typeof value !== 'string' || !value.trim()) missing.push(`${loc} ${key}`)
      }
    }
    expect(missing).toEqual([])
  })
  it('/models/pricing 由模型中心侧栏单主导航,不再重复挂会员横条', () => {
    mockPathname.value = '/models/pricing'
    const { container } = render(<FamilyNavBar />)
    expect(container.querySelector('nav')).toBeNull()
    cleanup()

    mockPathname.value = '/pricing'
    const membership = render(<FamilyNavBar />)
    const labels = [...membership.container.querySelectorAll('a, span[aria-current="page"]')].map(
      (el) => el.textContent,
    )
    expect(labels).toContain('价格方案')
    expect(labels).not.toContain('模型定价')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
