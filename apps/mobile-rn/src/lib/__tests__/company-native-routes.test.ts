// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 公司能力库「页面 chip」原生导航映射的判据锁（2026-12-15 立）。
 *
 * `packages/app/src/features/company/company-native-routes.ts` 把能力库 href 接到原生路由；
 * 本测试钉住四件事，防止那张表漂成「第二份台账」：
 *   ① 每条接入的 web 键在台账里 status='aligned'（判过有承载，不是猜的）；
 *   ② 每个目标路由在 ui-routes.generated.ts 真实注册（写错名字立刻红）；
 *   ③ admin 深页的 route 参数在 ADMIN_PAGES 命中（否则会落到管理台概览 = 错页）；
 *   ④ departments.ts 的每条 href 都有去向：接入本表，或进 BROWSER_ONLY 并写清原因。
 *
 * 读的是仓库真实文件（与 gen-apps-native.test.ts 同法），不走 @ihui/rn-app 的测试替身。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  COMPANY_BROWSER_ONLY,
  COMPANY_NATIVE_ROUTES,
  companyNativeTargetOf,
  normalizeCompanyHref,
} from '../../../../../packages/app/src/features/company/company-native-routes'

const ROOT = resolve(process.cwd())
const LEDGER = resolve(ROOT, '../../scripts/data/web-rn-screen-map.jsonl')
const ROUTES = resolve(ROOT, 'src/constants/ui-routes.generated.ts')
const ADMIN_PAGES = resolve(ROOT, 'src/screens/admin-pages.generated.ts')
const DEPARTMENTS = resolve(ROOT, '../../packages/shared/src/data/company/departments.ts')
const DEV_CONSOLE = resolve(ROOT, 'src/screens/DeveloperConsoleScreen.tsx')
const ADMIN_CONSOLE = resolve(ROOT, 'src/screens/AdminConsoleScreen.tsx')
const EDU_HUB = resolve(ROOT, 'src/screens/EduAiHubScreen.tsx')
const SELF_MEDIA = resolve(ROOT, '../../packages/app/src/features/self-media/SelfMediaScreen.tsx')

/** 屏内真实枚举：SelfMediaTab 的联合成员（写错 tab 立刻红，而不是悄悄落技能页） */
function selfMediaTabs(): Set<string> {
  const src = readFileSync(SELF_MEDIA, 'utf8')
  const m = src.match(/export type SelfMediaTab =([^\n]+)/)
  if (!m) return new Set()
  return new Set(Array.from((m[1] ?? '').matchAll(/'([^']+)'/g)).map((x) => x[1] ?? ''))
}

/** 屏内真实枚举：SECTIONS 表的 key 值（写错 section 立刻红，而不是悄悄落概览） */
function devSections(): Set<string> {
  const src = readFileSync(DEV_CONSOLE, 'utf8')
  const start = src.indexOf('const SECTIONS')
  const arrStart = src.indexOf('= [', start)
  if (start < 0 || arrStart < 0) return new Set()
  const block = src.slice(arrStart, src.indexOf('\n]', arrStart))
  return new Set(Array.from(block.matchAll(/key: '([^']+)'/g)).map((m) => m[1] ?? ''))
}

/** 屏内真实枚举：PAGE_SIZE 表的 tab 键 */
function eduTabs(): Set<string> {
  const src = readFileSync(EDU_HUB, 'utf8')
  const i = src.indexOf('PAGE_SIZE')
  if (i < 0) return new Set()
  const line = src.slice(i, src.indexOf('\n', i))
  return new Set(Array.from(line.matchAll(/(\w+): \d+/g)).map((m) => m[1] ?? ''))
}

function ledgerRows(): Array<{ web: string; status: string }> {
  return readFileSync(LEDGER, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line) as { web: string; status: string })
}

function registeredRoutes(): Set<string> {
  const src = readFileSync(ROUTES, 'utf8')
  return new Set(Array.from(src.matchAll(/\{ name: '(\w+)'/g)).map((m) => m[1] ?? ''))
}

function adminPageKeys(): Set<string> {
  const src = readFileSync(ADMIN_PAGES, 'utf8')
  return new Set(Array.from(src.matchAll(/^ {2}'([^']+)':/gm)).map((m) => m[1] ?? ''))
}

function companyHrefs(): string[] {
  const src = readFileSync(DEPARTMENTS, 'utf8')
  // 部门卡片的 href 与卡片内 pages 子项（p('名称','/path')）都算入口 —— 第二项曾漏测，
  // 2026-12-15 覆盖扫描据此补了 92 条映射，测试口径同时收紧。
  const raw = [
    ...Array.from(src.matchAll(/href:\s*'([^']+)'/g)),
    ...Array.from(src.matchAll(/\bp\(\s*'[^']*'\s*,\s*'([^']+)'/g)),
  ].map((m) => normalizeCompanyHref(m[1] ?? ''))
  return [...new Set(raw.filter(Boolean))]
}

describe('公司能力库原生导航映射', () => {
  it('每条接入的 web 键都在台账里判过 aligned（动态段按通配匹配）', () => {
    const alignedWebs = ledgerRows()
      .filter((r) => r.status === 'aligned')
      .map((r) => r.web)
    const patterns = alignedWebs.map((web) => {
      // `messages/[type]` 这类动态段按「一段通配」匹配，与 parity.collectWebRoutes 同口径
      const escaped = web.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      return new RegExp(`^${escaped.replace(/\\\[[^\]]+\\\]/g, '[^/]+')}$`)
    })
    const notAligned = Object.keys(COMPANY_NATIVE_ROUTES).filter(
      (web) => !patterns.some((re) => re.test(web)),
    )
    expect(notAligned).toEqual([])
  })

  it('每个目标路由都在 ui-routes.generated.ts 真实注册', () => {
    const routes = registeredRoutes()
    const unknown = Object.entries(COMPANY_NATIVE_ROUTES)
      .filter(([, target]) => !routes.has(target.route))
      .map(([web, target]) => `${web} -> ${target.route}`)
    expect(unknown).toEqual([])
  })

  it('admin 深页未登记 ADMIN_PAGES 时由「未适配」降级卡兜底（不悄悄落概览）', () => {
    const keys = adminPageKeys()
    const src = readFileSync(ADMIN_CONSOLE, 'utf8')
    // ① 未命中也必须进 page 段。旧写法 `initialKey && ADMIN_PAGES[initialKey] ? 'page' : section`
    //    会把「admin/live」这类未登记深页回落到概览 —— 用户点的是直播管理，看到的是驾驶舱 = 错页。
    expect(src).toMatch(/initialKey \? 'page' : section/)
    // ② 降级卡必须给出明确出路（不是把人卡在死胡同里）。
    //    出路只用原生可达的「回全部页面」：管理台一旦挂 web 地址，
    //    gen-apps-native 的 not.toContain('WEB_BASE_URL') 防退化锁就失效，
    //    管理台会顺着这个口子慢慢漂回浏览器壳。
    expect(src).toContain('该后台页缺少独立原生读端点')
    expect(src).toContain('返回全部页面')
    expect(src).not.toContain('WEB_BASE_URL')
    const deepPages = Object.entries(COMPANY_NATIVE_ROUTES)
      .filter(([, target]) => target.route === 'AdminConsole' && target.params?.route)
      .map(([web, target]) => [web, (target.params?.route ?? '').replace(/^admin\//, '')] as const)
    // 深页接入量：第六批把原先 22 条浏览器豁免里的 15 条 admin 深页全接了
    expect(deepPages.length).toBeGreaterThanOrEqual(20)
    // 命中率必须 > 0：若整批都掉进降级卡，说明 admin-pages.generated 的抓取口径坏了
    expect(deepPages.filter(([, k]) => keys.has(k)).length).toBeGreaterThan(5)
  })

  it('浏览器豁免清零（2026-12-16 后台 29 页全量原生化后不再保留任何浏览器出口）', () => {
    expect(Object.keys(COMPANY_BROWSER_ONLY)).toEqual([])
    // 原 6 张「桌面配置台」已接入原生管理台，route 参数逐条指向对应后台页
    for (const key of [
      'admin/edu/answer/card',
      'admin/edu/answer/online',
      'admin/edu/answer/programming',
      'admin/edu/class/members',
      'admin/edu/teacher/review',
      'admin/security/ip-reputation',
    ]) {
      expect(companyNativeTargetOf(`/${key}`)).toEqual({
        route: 'AdminConsole',
        params: { route: key },
      })
    }
  })

  it('底部 tab 目标走 Main 嵌套导航；企业服务走独立原生屏', () => {
    expect(companyNativeTargetOf('/news')).toEqual({
      route: 'Main',
      params: { screen: 'NewsMain' },
    })
    // /agents 与 /ai 是同一 AgentScreen（AiMain 主 tab），旧根栈 Agent 路由已并入
    expect(companyNativeTargetOf('/agents')).toEqual({
      route: 'Main',
      params: { screen: 'AiMain' },
    })
    // /enterprise 2026-12-15 起有独立原生屏：介绍 + 咨询入口，不再借道 CompanyMain
    expect(companyNativeTargetOf('/enterprise')).toEqual({ route: 'Enterprise' })
    expect(COMPANY_BROWSER_ONLY.enterprise).toBeUndefined()
    // admin 深页一律进管理台并带 route 参数（页面自己决定取数还是渲染未适配卡）
    expect(companyNativeTargetOf('/admin/live')).toEqual({
      route: 'AdminConsole',
      params: { route: 'admin/live' },
    })
  })

  it('公司能力库每条 href 都有原生去向：直接落在 COMPANY_NATIVE_ROUTES', () => {
    const native = new Set(Object.keys(COMPANY_NATIVE_ROUTES))
    const orphans = companyHrefs().filter((href) => !native.has(href))
    expect(orphans).toEqual([])
    expect(Object.keys(COMPANY_BROWSER_ONLY)).toEqual([])
  })

  it('BROWSER_ONLY 每条都写清原因（≥12 字，验过才免）', () => {
    const thin = Object.entries(COMPANY_BROWSER_ONLY)
      .filter(([, reason]) => String(reason ?? '').trim().length < 12)
      .map(([href]) => href)
    expect(thin).toEqual([])
  })

  it('DeveloperConsole / EduAi / SelfMedia 的 params 取值都在屏内真实枚举里（写错会落错页）', () => {
    const sections = devSections()
    const tabs = eduTabs()
    const mediaTabs = selfMediaTabs()
    // 枚举本身抓不到就说明源码形态变了，先红再说，避免「两边都空」的假绿
    expect(sections.size).toBeGreaterThan(5)
    expect(tabs.size).toBe(4)
    expect(mediaTabs.size).toBe(4)
    const bad = [
      ...Object.entries(COMPANY_NATIVE_ROUTES)
        .filter(([, target]) => target.route === 'DeveloperConsole' && target.params?.section)
        .filter(([, target]) => !sections.has(String(target.params?.section)))
        .map(([web, target]) => `${web} -> section=${String(target.params?.section)}`),
      ...Object.entries(COMPANY_NATIVE_ROUTES)
        .filter(([, target]) => target.route === 'EduAi' && target.params?.tab)
        .filter(([, target]) => !tabs.has(String(target.params?.tab)))
        .map(([web, target]) => `${web} -> tab=${String(target.params?.tab)}`),
      ...Object.entries(COMPANY_NATIVE_ROUTES)
        .filter(([, target]) => target.route === 'SelfMedia' && target.params?.tab)
        .filter(([, target]) => !mediaTabs.has(String(target.params?.tab)))
        .map(([web, target]) => `${web} -> tab=${String(target.params?.tab)}`),
    ]
    expect(bad).toEqual([])
  })

  it('DeveloperConsoleScreen 从 route.params 取 section（回归锁：改回 props 解构会静默落概览）', () => {
    const src = readFileSync(DEV_CONSOLE, 'utf8')
    expect(src).toContain('useRoute')
    expect(src).toMatch(/route\.params\?\.section/)
    // 旧签名 `({ section = 'overview' }: { section?: DeveloperSection })` 永远读不到参数
    expect(src).not.toMatch(/export function DeveloperConsoleScreen\(\{\s*section/)
  })

  it('表外 href 返回 null，表内带 query/hash 也能命中', () => {
    expect(companyNativeTargetOf('/assets?tab=wallet')).toEqual({ route: 'Assets' })
    expect(companyNativeTargetOf('orders/')).toEqual({ route: 'Order' })
    expect(companyNativeTargetOf('/company/departments/gm')).toBeNull()
    expect(companyNativeTargetOf('')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
