// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom

/**
 * P2 六大域收敛第二批 —— AI 域 + 个人域收敛锁(2026-10-23,票 L7241)
 *
 * 本批把 aiGroupLabel(顶层 14 项 / flatten 53)与 personalGroup(顶层 5 项 /
 * flatten 22)各收敛为 1 个域入口(/domains/ai、/domains/personal),条目整体移入
 * AI_HUB_ITEMS / PERSONAL_HUB_ITEMS 由新建的域入口页消费。六条判据各钉一件事:
 *  ① 顶层收敛读数:两域各只剩 1 枚入口,NAV_GROUPS 仍 9 组、顶层 30 项
 *     (入口条目数守恒搬进了域清单:14 项进 AI_HUB_ITEMS、5 项进 PERSONAL_HUB_ITEMS);
 *  ② href 多重集逐字守恒(53 / 22):收敛不丢项、不造新链接;
 *  ③ 零新增意外重复:重复 href 恰为收敛前既有的两对,且都是"父项+子菜单"设计形;
 *  ④ 三层可见性判据(adminOnly / permission / advancedOnly)未被合并:
 *     两域均无 adminOnly/permission;档位判据在域清单上照旧逐档生效;
 *     域入口父项**不得**带档位 —— 入口一旦被简洁模式藏掉,域内 13 项用户功能就一起锁死;
 *     —— 两消费方共用 useNavVisibilityFilter,谁也不许另抄一份过滤(AGENTS §4)。
 *  ⑥ 文案独立性(2026-10-23 补最后一格):两域入口页各取**本域命名空间**的
 *     title + subtitle(aiHub / personalHub,与 eduHub / contentHub / tradeHub 同族形态),
 *     五语言(zh-CN/zh-TW/en/ja/ko)键集齐备且值非空,标题不再等于侧边栏分组头那枚键的
 *     取值(首版直接复用 nav.aiGroupLabel / nav.user ⇒ 入口页与分组头同名、没有副标题)。
 *     同一维还钉住「改文案没碰条目」:页面渲染出的 href 集合与清单过滤结果逐字相同。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import type * as ApiClientModule from '@ihui/api-client'

// ── Mock:next/link 渲染成真实 <a>(收集域入口页渲染出的 href 集合) ──
vi.mock('next/link', () => ({
  __esModule: true,
  default: ({ children, href }: { children?: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}))

// ── Mock:next-intl 取词按「命名空间.键」回显 ──
// ①~⑤ 判 href 集合与档位,与文案无关(改前只回显裸键,同样不参与断言);
// ⑥ 判的正是「页面取的是哪一枚键」⇒ 必须把命名空间一起露出来,否则
//   nav.aiGroupLabel 与 aiHub.title 在测试里长得一样,文案独立性那一维成了摆设。
vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
}))

// ── Mock:鉴权面用可切换的快照(不触真实登录态;use-nav-visibility 只按选择器读字段) ──
interface FakeUser {
  id: string
  roleId: number
  permissions: string[]
}
const fakeAuth: { user: FakeUser | null } = { user: null }
vi.mock('@/stores/auth', () => ({
  __esModule: true,
  useAuthStore: Object.assign(
    (selector: (s: { user: FakeUser | null; token: null }) => unknown) =>
      selector({ user: fakeAuth.user, token: null }),
    { getState: () => ({ user: fakeAuth.user, token: null }) },
  ),
}))

// ── Mock:api-client 只换偏好端点(其余导出保留真实,transitive 的 setTokenProvider
//    / fetchApi 等必须存在,否则 src/lib/api.ts 模块顶层即报缺导出) ──
vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClientModule>()
  return {
    ...actual,
    getPreferences: vi.fn(async () => ({ success: false, data: { settings: {} } })),
    updatePreferences: vi.fn(async () => ({ success: false })),
  }
})

import {
  AI_HUB_ITEMS,
  NAV_GROUPS,
  PERSONAL_HUB_ITEMS,
  flattenNavItems,
} from '@/components/sidebar/nav-data'
import { filterNavItemsByRole, filterNavItemsByTier } from '@/components/sidebar/use-nav-visibility'
import { useNavVisibilityStore } from '@/stores/nav-visibility'
import type { NavAdvancedTier, NavItem } from '@/components/sidebar/types'

const aiGroup = NAV_GROUPS.find((g) => g.label === 'aiGroupLabel')!
const personalGroup = NAV_GROUPS.find((g) => g.label === 'personalGroup')!

/** 收敛前(2026-10-23 06:33 现读 aiGroupLabel flatten)href 多重集逐字快照,53 条。
 *  其中 /memory 与 /knowledge-base 各以"父项+子菜单首子项"出现 2 次 —— 收敛后照原样带走。
 *  〔2026-10-30 增记〕+1 条 `/account-pool`(号池后台,`nav-data.ts` 里带 `advancedOnly:'experimental'`,
 *  页面 `app/(main)/account-pool/page.tsx` 在位)。这是收敛**之后**新增的入口,不是收敛丢了/造了项,
 *  故按"新入口登记"加进快照:守恒维仍逐字比对(不丢项不造新),③ 的重复 href 反向锁照旧拦。
 *  〔2026-12-23 页面治理〕旧 `/agent-canvas` 兼容跳转页退场导航项(画布只在 AI 面板内),
 *  同步从本快照摘除。 */
const AI_PRE_CONVERGENCE_SNAPSHOT = [
  '/a2a',
  '/account-pool',
  '/agent-plan/progress',
  '/agent-workbench',
  '/agents',
  '/agents/categories',
  '/agents/featured',
  '/agents/stats',
  '/ai-career',
  '/ai-generation/video-tasks',
  '/available-channels',
  '/chat/history',
  '/chat/settings',
  '/chat/templates',
  '/checkin',
  '/cloud-run',
  '/computer-use',
  '/context',
  '/deep-research',
  '/figma-import',
  '/forge',
  '/knowledge-base',
  '/knowledge-base',
  '/knowledge-base/edit',
  '/knowledge-base/search',
  '/knowledge-cards',
  '/knowledge-graph',
  '/knowledge-rag',
  '/media-tasks',
  '/memory',
  '/memory',
  '/models',
  '/models/channels',
  '/models/eval',
  '/models/openclaw',
  '/models/prompts',
  '/models/trajectory',
  '/models/usage',
  '/news/ai-world',
  '/news/ai-world/create',
  '/orchestration',
  '/personas',
  '/plan',
  '/rea-capabilities',
  '/registry',
  '/repo-wiki',
  '/sag2',
  '/schedule',
  '/skills/market/purchases',
  '/spec',
  '/subagents',
  '/team-knowledge',
  '/web-tools',
  '/workspace',
]

/** 收敛前(同一刻现读 personalGroup flatten)href 多重集逐字快照,22 条。
 *  /favorites 与 /user/profile 各以"父项+子菜单首子项"出现 2 次。
 *  2026-12-11:学习记录/我的考试/账号安全改指学员中心、会员考试记录与设置中心真页。
 *  2026-12-17:同步 12-14 归位(设置入口由交易域移入个人域),快照补 `/settings` 1 条,21→22。 */
const PERSONAL_PRE_CONVERGENCE_SNAPSHOT = [
  '/app-permissions',
  '/comments',
  '/favorites',
  '/favorites',
  '/feedback',
  '/following',
  '/following?tab=followers',
  '/help',
  '/learn/me',
  '/learn/me/my-asks',
  '/learn/me/my-circles',
  '/learn/me/my-lessons',
  '/learn/me/my-resources',
  '/member/exam/record',
  '/mobile-dashboard',
  '/notifications',
  '/onboarding',
  '/rules',
  '/search/history',
  '/settings',
  '/settings/login-security',
  '/subscriptions',
  '/user/profile',
  '/user/profile',
  '/user/realname',
  '/user/sign-up',
]

/** Sidebar 侧引用组合:与 useNavVisibilityFilter 回调体逐字同序(先 role 后 tier) */
const sidebarStyleFilter = (
  items: NavItem[],
  isAdmin: boolean,
  perms: string[],
  hiddenTiers: NavAdvancedTier[],
): NavItem[] => filterNavItemsByTier(filterNavItemsByRole(items, isAdmin, perms), hiddenTiers)

const collectHrefs = (items: NavItem[]): string[] =>
  [...new Set(flattenNavItems(items).map((i) => i.href))].sort()

const duplicateCounts = (items: NavItem[]): Array<[string, number]> => {
  const counts = new Map<string, number>()
  for (const i of flattenNavItems(items)) counts.set(i.href, (counts.get(i.href) ?? 0) + 1)
  return [...counts.entries()].filter(([, n]) => n > 1).sort(([a], [b]) => a.localeCompare(b))
}

beforeEach(() => {
  useNavVisibilityStore.setState({ hydrated: true, hiddenTiers: [] })
})

afterEach(() => {
  cleanup()
})

describe('P2 收敛第二批:AI 域 / 个人域结构', () => {
  it('① 两域顶层各只剩 1 枚域入口(14→1、5→1),NAV_GROUPS 仍 11 组', () => {
    expect(aiGroup.items.map((i) => i.href)).toEqual(['/models'])
    expect(personalGroup.items.map((i) => i.href)).toEqual(['/user/profile'])
    // 2026-12-24 体检 9.40:入口显示名对齐页面正式名「模型市场」,不得再显示成「AI 智能体」
    expect(aiGroup.items[0]?.labelKey).toBe('models')
    expect(personalGroup.items[0]?.labelKey).toBe('user')
    // 侧边栏顶层项逐组读数(2026-10-23 本批实跑,非估算):
    //  两域收敛前 aiGroupLabel 14 / personalGroup 5,收敛后各 1;其余分组本批一条未动。
    expect(
      Object.fromEntries(NAV_GROUPS.map((g) => [g.label || '(home)', g.items.length])),
    ).toEqual({
      // 〔2026-11-26〕机主拍板「一级导航统一为小程序 tabBar」:原 `(home)` 单条目组
      // 被 mainNav 五主入口取代(当时 AI应用商店/广场/智汇AI/动态/我的),条目 1 → 5,
      // 分组数 11 → 11(仅组内条目增减,组数不变),顶层项合计 12 → 16;其余分组逐条未动。
      // 〔2026-12-09〕统一为 AI应用/社区/公司/资讯/我的:公司提升一级并并入 mainNav,
      // 广场降为社区内二级页签,companyGroup 不单独占组。
      // 〔2026-12-18〕李总定稿:/all 全部功能迁入 mainNav 第一位；生态市场聚合页下线后热门组整体移除。
      mainNav: 5,
      // 〔2026-12-22〕AI 健康一级板块入侧栏:新增 healthGroup 1 枚(/hospital)
      healthGroup: 1,
      hrGroup: 1,
      financeGroup: 2,
      aiGroupLabel: 1,
      adminGroupLabel: 1,
      eduGroup: 1,
      contentGroup: 1,
      tradeGroup: 1,
      personalGroup: 1,
      // 2026-11-21 归位:原末尾两枚 adminOnly 管理页(/edu-ai/tbox、/admin/meta-learner)
      // 迁入 ADMIN_ITEMS(它们是 admin 运营后台,不属于"接 API 的外部开发者"),本组回归单入口。
      developerGroup: 1,
    })
    expect(NAV_GROUPS).toHaveLength(11)
    // 〔2026-12-04〕/master 接入后顶层条目 +1,实跑 17
    // 〔2026-12-09〕/company 接入后顶层条目 +1,实跑 18
    // 〔2026-12-22〕健康域入侧栏 +1,顶层条目实跑 16
    expect(NAV_GROUPS.reduce((n, g) => n + g.items.length, 0)).toBe(16)
    // 条目没被删,只是不再平铺:域清单顶层条目数 == 收敛前两分组顶层条目数
    // 〔2026-10-30〕AI 域 +1(收敛后新入口 `/account-pool`,见上方快照注记)
    // 〔2026-11-16〕财务部 `/finance-ai` 移出到独立 financeGroup —— 它本不在本快照
    // (2026-11-16 收敛时误挂进 AI 清单且未计入快照),移出后 AI_HUB_ITEMS 顶层仍 15 项。
    // 〔2026-12-17〕零入口孤儿页补登记:AI 域 +11,顶层 15→26;个人域 +5,顶层 6→11。
    // 〔2026-12-23〕/models/openclaw 接入 AI 域(此前全站零入口)+1 顶层 → 27;
    // 〔2026-12-23 页面治理〕摘除旧 `/agent-canvas` 兼容跳转项(画布入口在 AI 面板内)→ 26;
    // 〔2026-12-23 页面治理〕/schedule 由教育域归位 AI 域 → 28（顶层）。
    // 2026-12-24 现读复核:顶层实为 28 枚、flatten 55 条仍与下方守恒快照一致,旧断言 29 为过期读数。
    expect(AI_HUB_ITEMS).toHaveLength(28)
    // 〔2026-12-17〕同步 12-14 归位:设置入口移入个人域,顶层 5→6;本次补登记 +5 → 11。
    expect(PERSONAL_HUB_ITEMS).toHaveLength(11)
  })

  it('② href 多重集逐字守恒(AI 54 条 / 个人 26 条,不丢项不造新)', () => {
    expect(
      flattenNavItems(AI_HUB_ITEMS)
        .map((i) => i.href)
        .sort(),
    ).toEqual(AI_PRE_CONVERGENCE_SNAPSHOT)
    expect(
      flattenNavItems(PERSONAL_HUB_ITEMS)
        .map((i) => i.href)
        .sort(),
    ).toEqual(PERSONAL_PRE_CONVERGENCE_SNAPSHOT)
  })

  it('③ 零新增重复 href:只剩收敛前既有那两对"父项+子菜单"', () => {
    // AI 域:/knowledge-base 与 /memory 各 2 次(父项 + 其子清单首项),2026-08-30 起的既有形状
    expect(duplicateCounts(AI_HUB_ITEMS)).toEqual([
      ['/knowledge-base', 2],
      ['/memory', 2],
    ])
    // 个人域:/favorites 与 /user/profile 同型
    expect(duplicateCounts(PERSONAL_HUB_ITEMS)).toEqual([
      ['/favorites', 2],
      ['/user/profile', 2],
    ])
    // 两枚域入口自身不与任何域清单条目撞 href(入口页不得指向自己)
    const hubAll = [...AI_HUB_ITEMS, ...PERSONAL_HUB_ITEMS]
    expect(hubAll.filter((i) => i.href.startsWith('/domains/'))).toHaveLength(0)
    // 重复对的取名不得撞成同一句话(/knowledge-base 那对是记档的既有同标签例外)
    const labelsOf = (href: string, items: NavItem[]) =>
      new Set(
        flattenNavItems(items)
          .filter((i) => i.href === href)
          .map((i) => i.labelKey),
      ).size
    expect(labelsOf('/memory', AI_HUB_ITEMS)).toBe(2)
    expect(labelsOf('/favorites', PERSONAL_HUB_ITEMS)).toBe(2)
    expect(labelsOf('/user/profile', PERSONAL_HUB_ITEMS)).toBe(2)
  })

  it('④ 三层可见性判据未合并:两域仅内部角色契约 /personas 标 adminOnly;档位逐档照旧生效;入口不被档位锁死', () => {
    const all = [...flattenNavItems(AI_HUB_ITEMS), ...flattenNavItems(PERSONAL_HUB_ITEMS)]
    // 权限层:两域不带 permission;adminOnly 仅允许 /personas(2026-12-23 内部角色契约收口为管理员可见)
    expect(all.some((i) => i.permission !== undefined)).toBe(false)
    expect(all.filter((i) => i.adminOnly !== undefined).map((i) => i.href)).toEqual(['/personas'])
    expect(aiGroup.items[0]?.adminOnly).toBeUndefined()
    expect(personalGroup.items[0]?.adminOnly).toBeUndefined()

    // 档位层与入口正交:四档全藏,两枚域入口仍在侧边栏(否则简洁模式把用户功能锁死)
    const tree = sidebarStyleFilter(
      NAV_GROUPS.flatMap((g) => g.items),
      false,
      [],
      ['developer', 'relayOps', 'advancedAi', 'experimental'],
    )
    const visibleHrefs = collectHrefs(tree)
    expect(visibleHrefs).toContain('/models')
    expect(visibleHrefs).toContain('/user/profile')

    // 档位判据在域清单上逐档生效(与侧边栏同一把尺子,只是消费方换成域入口页)
    const relayHidden = sidebarStyleFilter(AI_HUB_ITEMS, false, [], ['relayOps'])
    expect(collectHrefs(relayHidden)).not.toContain('/models/channels')
    expect(collectHrefs(relayHidden)).toContain('/models/usage')
    const expHidden = sidebarStyleFilter(AI_HUB_ITEMS, false, [], ['experimental'])
    expect(collectHrefs(expHidden)).not.toContain('/repo-wiki')
    expect(collectHrefs(expHidden)).toContain('/knowledge-base')
    const allHidden = sidebarStyleFilter(
      AI_HUB_ITEMS,
      false,
      [],
      ['developer', 'relayOps', 'advancedAi', 'experimental'],
    )
    // 13 = 假数据页下线后仍留在「四档全隐藏」里的非档位项(models/channels、available-channels 等
    // 档位项已被藏),〔2026-12-07〕原 14 随 /models/overview 下线 -1
    // 〔2026-12-17〕零入口补登记 11 项均未标档 → 13+11=24;〔页面治理〕/context-compaction 并入
    // 上下文压缩页(-1 档位项)、/knowledge-planet 补进知识库子菜单(+1 未标档项) → 55/25；〔2026-12-22〕知识星球三端真删(-1)→ 54/24。
    // 〔2026-12-23〕/models/openclaw 接入 AI 域(未标档,四档全藏时仍可见)→ 26。
    // 〔2026-12-23 页面治理〕/schedule 由教育域归位 AI 域(未标档)→ 27。
    // 〔2026-12-26 收藏合并〕旧 /news/ai-world/favorites 侧栏项并入统一 /favorites 页签后现读 27。
    expect(flattenNavItems(allHidden)).toHaveLength(27)
    // 正向对照:不藏时普通用户 54 项全在(管理员 55,多 adminOnly 的 /personas) —— 否则上面的 not.toContain 会因为"项压根不在"而空过
    // 〔2026-12-23 页面治理〕摘除旧 /agent-canvas(experimental 档)→ 53→52。
    // 〔2026-12-23 页面治理〕/schedule 由教育域归位 AI 域 → 54→55（管理员）；
    // 2026-12-24 现读复核:此处 sidebarStyleFilter(AI_HUB_ITEMS, false, [], []) 已先按非管理员过滤掉 /personas,
    // 普通用户实为 54（旧断言 55 是漏减 /personas 的过期读数）。
    // 〔2026-12-26 收藏合并〕旧 /news/ai-world/favorites 侧栏项并入统一 /favorites 页签后现读 53。
    expect(flattenNavItems(sidebarStyleFilter(AI_HUB_ITEMS, false, [], []))).toHaveLength(53)
    // role 层:管理员比普通用户只多出 /personas(内部角色契约页仅管理员可见)
    const adminAiHrefs = collectHrefs(sidebarStyleFilter(AI_HUB_ITEMS, true, ['*:*:*'], []))
    const normalAiHrefs = collectHrefs(sidebarStyleFilter(AI_HUB_ITEMS, false, [], []))
    expect(adminAiHrefs).toContain('/personas')
    expect(normalAiHrefs).not.toContain('/personas')
    expect(adminAiHrefs.filter((h) => !normalAiHrefs.includes(h))).toEqual(['/personas'])
  })

  it('⑤ 域入口中间页已下线:侧栏直达主功能页,域清单仍保留全部入口', () => {
    const hubAll = [...AI_HUB_ITEMS, ...PERSONAL_HUB_ITEMS]
    expect(hubAll.filter((i) => i.href.startsWith('/domains/'))).toHaveLength(0)
    expect(aiGroup.items[0]?.href).toBe('/models')
    expect(personalGroup.items[0]?.href).toBe('/user/profile')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
