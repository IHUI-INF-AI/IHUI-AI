// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import {
  ADMIN_DASHBOARD_MODULE_SHORTCUTS,
  resolveActiveAdminWorkspaceTab,
  resolveAdminWorkspaceTabs,
} from '../admin-workspace-tabs-data'

const here = dirname(fileURLToPath(import.meta.url))
const REPO = join(here, '../../../../../..')
const APP = join(REPO, 'apps/web/app/(main)')

/**
 * 工作台标签必须落到真实页面。
 *
 * 背景：`LEARN_TABS` 曾整组指向 `/admin/learn/*` 旧前缀，四个标签点进去全是 404；
 * 这属于“入口看起来有、实际不可用”，比没有入口更伤使用体验。此测试逐条校验
 * `admin-workspace-tabs.tsx` 内的站内 href，防止再次出现死标签。
 */
describe('后台工作台标签解析', () => {
  it('所有标签 href 都有对应 page.tsx', () => {
    const src = readFileSync(join(here, '../admin-workspace-tabs-data.ts'), 'utf8')
    const hrefs = [...src.matchAll(/href:\s*'([^']+)'/g)]
      .map((m) => String(m[1] ?? '').split('?')[0] ?? '')
      .filter((href) => href.startsWith('/'))

    const missing = [...new Set(hrefs)].filter((href) => {
      if (href.includes('[')) return false
      return !existsSync(join(APP, href.slice(1), 'page.tsx'))
    })

    expect(missing).toEqual([])
  })

  it('后台静态子页入口全覆盖：除需参数的详情页与 401 页外，每个静态页都必须进侧栏、工作台页签或 /admin 域入口清单', () => {
    const navSrc = readFileSync(join(here, '../admin-nav-groups.ts'), 'utf8')
    // 2026-12-24 第 8 批:页签分组数据抽到 admin-workspace-tabs-data.ts(组件与顶栏标签共用一份)。
    const tabSrc = readFileSync(join(here, '../admin-workspace-tabs-data.ts'), 'utf8')
    // 2026-12-24 全站页面体检:原判据只读上面两份文件,把 /admin 域入口页卡片清单(nav-data 的
    // ADMIN_ITEMS,含 /admin 根看板、/admin/workflows、/admin/tags、/admin/logs 等)误判成「无入口」。
    // 三处都是真实可点的入口,一并计入。
    const hubSrc = readFileSync(join(here, '../../sidebar/nav-data.ts'), 'utf8')
    const linked = new Set<string>(
      [...`${navSrc}\n${tabSrc}\n${hubSrc}`.matchAll(/href:\s*'(\/admin[^']*)'/g)].map(
        (m) => String(m[1] ?? '').split('?')[0] ?? '',
      ),
    )
    // 详情页依赖列表行携带 id，403/未授权页是系统错误页，不应硬塞进业务导航。
    const EXCEPTIONS = new Set([
      '/admin/edu/student/detail',
      '/admin/edu/teacher/detail',
      '/admin/unauthorized',
    ])
    const adminRoot = join(APP, 'admin')
    const staticPages: string[] = []
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (entry.name === 'page.tsx') {
          const route =
            '/admin' + full.slice(adminRoot.length, -'/page.tsx'.length).replaceAll('\\', '/')
          if (!route.includes('[')) staticPages.push(route)
        }
      }
    }
    walk(adminRoot)
    const missing = staticPages.filter((route) => !linked.has(route) && !EXCEPTIONS.has(route))
    expect(missing).toEqual([])
  })

  it('页签条目无重复路由(同一页不得同时出现在两组页签里)', () => {
    // 2026-12-24 第 8 批:曾出现 /admin/edu/learn/topics 同时挂在「学习管理」和「学习内容」两组,
    // 进入专题页只看到 4 项小页签条、看不到完整的学习内容页签;去掉重复并加锁防回潮。
    const src = readFileSync(join(here, '../admin-workspace-tabs-data.ts'), 'utf8')
    const hrefs = [...src.matchAll(/href:\s*'([^']+)'/g)].map((m) => String(m[1] ?? ''))
    expect(hrefs.length).toBeGreaterThan(100)
    expect(new Set(hrefs).size).toBe(hrefs.length)
  })

  it('关键入口防回退：经营总览与考试管理必须保留在页签里', () => {
    const src = readFileSync(join(here, '../admin-workspace-tabs-data.ts'), 'utf8')
    expect(src).toContain("href: '/admin/bi-dashboard'")
    expect(src).toContain("href: '/admin/edu/exam'")
  })
  it('关键入口防回退：生成式 UI 管理台与多语言看板必须在后台侧栏有入口', () => {
    const src = readFileSync(join(here, '../admin-nav-groups.ts'), 'utf8')
    expect(src).toContain("href: '/admin/gen-ui'")
    expect(src).toContain("href: '/admin/i18n-dashboard'")
  })
  // 2026-12-24 全站页面体检:补词条后曾被并发同步整文件覆盖,页签会静默回显裸键(如 adminWorkspace.aiCost)。
  // 加一把词条齐全锁:页签条里每个 labelKey,五语言 adminWorkspace 都必须有非空译文。
  it('页签词条五语言齐全：每个 labelKey 都能在其声明的命名空间解析到译文', () => {
    const src = readFileSync(join(here, '../admin-workspace-tabs-data.ts'), 'utf8')
    const keysByNs: Record<'adminWorkspace' | 'nav', Set<string>> = {
      adminWorkspace: new Set(),
      nav: new Set(),
    }
    for (const m of src.matchAll(/\{[^}]*labelKey:\s*'([^']+)'[^}]*\}/g)) {
      const block = m[0]
      const key = String(m[1] ?? '')
      const ns = /labelNamespace:\s*'nav'/.test(block) ? 'nav' : 'adminWorkspace'
      keysByNs[ns].add(key)
    }
    expect(keysByNs.adminWorkspace.size).toBeGreaterThan(50)
    const missing: string[] = []
    for (const loc of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const json = JSON.parse(
        readFileSync(join(REPO, 'packages/i18n/messages/web', `${loc}.json`), 'utf8'),
      ) as { adminWorkspace?: Record<string, string>; nav?: Record<string, string> }
      for (const ns of ['adminWorkspace', 'nav'] as const) {
        for (const key of keysByNs[ns]) {
          const value = ns === 'nav' ? json.nav?.[key] : json.adminWorkspace?.[key]
          if (typeof value !== 'string' || !value.trim()) missing.push(`${loc} ${ns}.${key}`)
        }
      }
    }
    expect(missing).toEqual([])
  })

  it('菜单与存储两对配置页并入同一配置页签组，同组四页可一键互达', () => {
    const menuGroup = resolveAdminWorkspaceTabs('/admin/menu')?.map((tab) => tab.href)
    expect(menuGroup).toEqual(
      expect.arrayContaining([
        '/admin/menu',
        '/admin/menu-permission',
        '/admin/oss',
        '/admin/oss-config',
      ]),
    )
    expect(resolveAdminWorkspaceTabs('/admin/menu-permission')?.map((tab) => tab.href)).toEqual(
      menuGroup,
    )
    expect(resolveAdminWorkspaceTabs('/admin/oss')?.map((tab) => tab.href)).toEqual(menuGroup)
    expect(resolveAdminWorkspaceTabs('/admin/oss-config')?.map((tab) => tab.href)).toEqual(
      menuGroup,
    )
  })

  it('后台页面内所有硬编码 /admin 链接都指向真实页面', () => {
    const adminRoot = join(APP, 'admin')
    const files: string[] = []
    const gather = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name)
        if (entry.isDirectory()) gather(full)
        else if (entry.name.endsWith('.tsx')) files.push(full)
      }
    }
    gather(adminRoot)
    const dead: string[] = []
    for (const file of files) {
      const src = readFileSync(file, 'utf8')
      for (const m of src.matchAll(/href\s*[:=]\s*['"`](\/admin[^'"`]*?)['"`]/g)) {
        const href = String(m[1] ?? '').split('?')[0] ?? ''
        if (!href || href.includes('[') || href.includes('$')) continue
        if (!existsSync(join(APP, href.slice(1), 'page.tsx'))) {
          dead.push(`${file.replace(adminRoot, '/admin')} -> ${href}`)
        }
      }
    }
    expect(dead).toEqual([])
  })

  it('后台总览页有 5 个无入口页签组的落点，点击后由页签条接管同组子页', () => {
    const dataSrc = readFileSync(join(here, '../admin-workspace-tabs-data.ts'), 'utf8')
    expect(dataSrc).toContain('export const ADMIN_DASHBOARD_MODULE_SHORTCUTS')
    const monitorSrc = readFileSync(join(APP, 'admin/AdminDataMonitor.tsx'), 'utf8')
    expect(monitorSrc).toContain('ADMIN_DASHBOARD_MODULE_SHORTCUTS')
    expect(ADMIN_DASHBOARD_MODULE_SHORTCUTS.map((tab) => tab.href)).toEqual([
      '/admin/orders',
      '/admin/oauth/apps',
      '/admin/point',
      '/admin/sms',
      '/admin/security/anomalies',
    ])
    for (const href of [
      '/admin/orders',
      '/admin/oauth/apps',
      '/admin/point',
      '/admin/sms',
      '/admin/security/anomalies',
    ]) {
      expect(monitorSrc).toContain(`'${href}'`)
    }
  })

  it('学员/教师详情页按父路径保留所属页签组并高亮父页签', () => {
    const studentTabs = resolveAdminWorkspaceTabs('/admin/edu/student/detail')
    expect(studentTabs).toBeDefined()
    expect(studentTabs?.some((tab) => tab.href === '/admin/edu/student')).toBe(true)
    expect(
      resolveActiveAdminWorkspaceTab('/admin/edu/student/detail', studentTabs ?? [])?.href,
    ).toBe('/admin/edu/student')
    const teacherTabs = resolveAdminWorkspaceTabs('/admin/edu/teacher/detail')
    expect(teacherTabs?.some((tab) => tab.href === '/admin/edu/teacher')).toBe(true)
    expect(
      resolveActiveAdminWorkspaceTab('/admin/edu/teacher/detail', teacherTabs ?? [])?.href,
    ).toBe('/admin/edu/teacher')
    const categoriesTabs = resolveAdminWorkspaceTabs('/admin/edu/course/categories')
    expect(categoriesTabs?.some((tab) => tab.href === '/admin/edu/course/categories')).toBe(true)
    expect(resolveAdminWorkspaceTabs('/admin')).toBeUndefined()
  })

  it('网关枢纽页的全部分区来自页签单一来源，运行总览与参数运维不再漏链', () => {
    const dataSrc = readFileSync(join(here, '../admin-workspace-tabs-data.ts'), 'utf8')
    expect(dataSrc).toContain('export const ADMIN_RELAY_SUB_TABS')
    expect(dataSrc).toContain("href: '/admin/relay/overview'")
    expect(dataSrc).toContain("href: '/admin/relay-param-ops'")
    const pageSrc = readFileSync(join(APP, 'admin/relay/page.tsx'), 'utf8')
    expect(pageSrc).not.toContain('RELAY_SUB_PAGES')
    expect(pageSrc).toContain('ADMIN_RELAY_SUB_TABS')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
