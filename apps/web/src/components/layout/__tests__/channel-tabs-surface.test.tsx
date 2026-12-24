// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

const mockPathname = vi.hoisted(() => ({ value: '/news' as string | null }))
vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname.value,
}))
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

import { NewsChannelTabs } from '../../../../app/(main)/news/NewsChannelTabs'
import { CommunityChannelTabs } from '../../../../app/(main)/community/CommunityChannelTabs'

/**
 * 频道分类栏背景条与单源回归锁（2026-12-20 改版）：
 * 1. 资讯/社区频道页签条必须共用 ChannelTabs 唯一实现,不允许各写一套;
 * 2. 分类栏禁止底部分割线与文字下划线,整行用向内缩进 16px 的浅底背景条区分;
 * 3. 选中项用 bg-card 实底小圆角区分,不依赖边框线;
 * 4. 全站 <nav> 不得再使用全站页面灰底 bg-background,防止白色工作区里再露出灰条。
 */
describe('频道分类栏背景条与单源回归锁', () => {
  beforeEach(() => {
    mockPathname.value = '/news'
    cleanup()
  })

  it('资讯频道页签条：6 个栏目、选中态正确、无分割线无下划线', () => {
    // 2026-12-22 同步:资讯主页与各资讯子台已带统一 NewsDeskNav,只有四个独立内容频道保留页签条
    mockPathname.value = '/news/articles'
    const { container } = render(<NewsChannelTabs />)
    const nav = container.querySelector('nav')
    expect(nav).not.toBeNull()
    expect(nav?.className).toContain('px-4')
    expect(nav?.className).toContain('pt-4')
    expect(nav?.className).not.toMatch(/\bborder|\bunderline\b|divide-/)
    const bar = nav?.firstElementChild as HTMLElement | null
    expect(bar).not.toBeNull()
    expect(bar?.className).toContain('bg-muted')
    expect(bar?.className).toContain('rounded-xl')
    expect(bar?.className).toContain('max-w-[1240px]')
    expect(bar?.className).not.toMatch(/\bborder|\bunderline\b|divide-/)
    const links = container.querySelectorAll('a')
    expect(links).toHaveLength(6)
    expect(container.querySelectorAll('[aria-current="page"]')).toHaveLength(1)
    const active = container.querySelector('[aria-current="page"]')
    expect(active?.textContent).toBe('aiArticles')
    expect(active?.className).toContain('bg-card')
    for (const link of links) {
      expect(link.className).not.toMatch(/\bborder|\bunderline\b|divide-/)
    }

    // 已自带 NewsDeskNav 的资讯子台不再叠第二条频道页签
    cleanup()
    mockPathname.value = '/news/ai-news'
    const dup = render(<NewsChannelTabs />)
    expect(dup.container.querySelector('nav')).toBeNull()
  })

  it('社区频道页签条：4 个栏目、选中态正确、无分割线无下划线', () => {
    mockPathname.value = '/community/asks'
    const { container } = render(<CommunityChannelTabs />)
    const nav = container.querySelector('nav')
    expect(nav).not.toBeNull()
    expect(nav?.className).not.toMatch(/\bborder|\bunderline\b|divide-/)
    const bar = nav?.firstElementChild as HTMLElement | null
    expect(bar).not.toBeNull()
    expect(bar?.className).toContain('bg-muted')
    expect(bar?.className).toContain('rounded-xl')
    const links = container.querySelectorAll('a')
    expect(links).toHaveLength(4)
    expect(container.querySelectorAll('[aria-current="page"]')).toHaveLength(1)
    expect(container.querySelector('[aria-current="page"]')?.textContent).toBe('asksNav')
    for (const link of links) {
      expect(link.className).not.toMatch(/\bborder|\bunderline\b|divide-/)
    }
  })

  it('频道页签条只有 ChannelTabs 一套实现，资讯/社区壳只做配置', () => {
    const webRoot = resolve(process.cwd())
    const shared = readFileSync(join(webRoot, 'src/components/layout/ChannelTabs.tsx'), 'utf8')
    const category = readFileSync(join(webRoot, 'src/components/layout/CategoryTabBar.tsx'), 'utf8')
    const surface = readFileSync(
      join(webRoot, '../../packages/ui-react/src/components/page-tab-bar.tsx'),
      'utf8',
    )
    const sharedCode = shared.replace(/\/\*[\s\S]*?\*\//g, '')
    const surfaceCode = surface.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(surfaceCode).toContain('bg-muted')
    expect(surfaceCode).toContain('rounded-xl')
    expect(surfaceCode).toContain('bg-card')
    expect(surfaceCode).not.toMatch(/\bborder-b\b|\bborder-line-selected\b|\bunderline\b/)
    expect(sharedCode).toContain('CategoryTabBar')
    expect(category).toContain('pageTabItemClass')
    expect(sharedCode).not.toMatch(/\bborder-b\b|\bborder-line-selected\b|\bunderline\b/)
    expect(sharedCode).not.toMatch(/\bbg-background\b/)
    for (const rel of [
      'app/(main)/news/NewsChannelTabs.tsx',
      'app/(main)/community/CommunityChannelTabs.tsx',
    ]) {
      const src = readFileSync(join(webRoot, rel), 'utf8')
      expect(src).toContain("from '@/components/layout/ChannelTabs'")
      expect(src).not.toContain('<nav')
      expect(src).not.toContain('bg-background')
    }
  })

  it('工作区其他页面顶部分类栏统一复用 CategoryTabBar / bar 档，不再出现下划线页签', () => {
    const webRoot = resolve(process.cwd())
    const categoryConsumers = [
      'src/components/feature-center/FeatureCenterNav.tsx',
      // 2026-12-24 第 7 批:自媒体/发布两条布局的页签条抽成共享组件 PublishTabBar(短剧页也挂它),
      // CategoryTabBar 的直接消费方由两条 layout 收敛为这一个组件文件。
      'app/(main)/publish/PublishTabBar.tsx',
      'app/(main)/workflows/[id]/PageClient.tsx',
      'app/(main)/teams/[id]/PageClient.tsx',
      'app/(main)/assets/page.tsx',
      'src/components/layout/FamilyNavBar.tsx',
      'src/components/common/page-index-switcher.tsx',
      'src/components/company/department-detail.tsx',
    ]
    for (const rel of categoryConsumers) {
      const src = readFileSync(join(webRoot, rel), 'utf8')
      expect(src, rel).toContain("from '@/components/layout/CategoryTabBar'")
      expect(src, rel).not.toMatch(/\bborder-b-2\b/)
    }
    const familyNav = readFileSync(join(webRoot, 'src/components/layout/FamilyNavBar.tsx'), 'utf8')
    expect(familyNav).not.toMatch(/\bborder-b\b|\bunderline\b|boxShadow:\s*'inset/)
    const adminTabs = readFileSync(
      join(webRoot, 'src/components/layout/admin-workspace-tabs.tsx'),
      'utf8',
    )
    expect(adminTabs).toContain('PageTabBar')
    expect(adminTabs).toContain('pageTabItemClass')
    expect(adminTabs).not.toMatch(/\bborder-b\b|\bbg-cta\b/)
    const indexSwitcher = readFileSync(
      join(webRoot, 'src/components/common/page-index-switcher.tsx'),
      'utf8',
    )
    expect(indexSwitcher).not.toMatch(/brand-accent-deep|line-container|rnRadius/)
    const deptDetail = readFileSync(
      join(webRoot, 'src/components/company/department-detail.tsx'),
      'utf8',
    )
    expect(deptDetail).not.toContain('bg-cta')
    const zhihuiValue = readFileSync(
      join(webRoot, 'src/features/assets/views/zhihui-value/index.tsx'),
      'utf8',
    )
    expect(zhihuiValue).not.toContain('data-[state=active]:border-line-selected')
    const tabsSrc = readFileSync(
      join(webRoot, '../../packages/ui-react/src/components/tabs.tsx'),
      'utf8',
    )
    expect(tabsSrc).not.toMatch(/\bunderline\b/)
    expect(tabsSrc).not.toMatch(/\bborder-b-2\b/)
    expect(tabsSrc).not.toMatch(/\bborder-line-selected\b/)
  })

  it('全站导航条不得再使用全站页面灰底 bg-background', () => {
    const webRoot = resolve(process.cwd())
    const offenders: string[] = []
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === '__tests__' || entry.name === '.next') continue
        const full = join(dir, entry.name)
        if (entry.isDirectory()) {
          walk(full)
        } else if (/\.(tsx|jsx)$/.test(entry.name) && !/\.test\./.test(entry.name)) {
          const source = readFileSync(full, 'utf8')
          const navRe = /<nav\b[\s\S]{0,500}?>/g
          let match: RegExpExecArray | null
          while ((match = navRe.exec(source))) {
            if (/\bbg-background\b/.test(match[0])) {
              offenders.push(`${full}:${source.slice(0, match.index).split('\n').length}`)
            }
          }
        }
      }
    }
    walk(join(webRoot, 'app'))
    walk(join(webRoot, 'src/components'))
    expect(offenders).toEqual([])
  })
})
