// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 侧边栏简洁模式回归锁(2026-10-20)
// 立因:这套开关的价值全落在「到底收掉了多少项」上。没有任何东西把这个数字钉住的话,
// 半年后有人往 NAV_GROUPS 里加十个网关后台入口,简洁模式会静默退化成摆设
// —— 而现在没有任何守门会为此变红。这里把「普通用户可见总数」「四档全开后剩多少」
// 两个数实跑钉死。
//
// 2026-10-23 P2 收敛第二批后的取材面:AI 域与个人域的条目已从 NAV_GROUPS 搬进
// AI_HUB_ITEMS / PERSONAL_HUB_ITEMS,由域入口页(/domains/ai、/domains/personal)经
// DomainHub → useNavVisibilityFilter 消费,档位判据照旧生效(两层过滤一处出口)。
// 于是本锁分两面计量:① 侧边栏树(还留在 NAV_GROUPS 的项)/ ② AI 域清单。
// 只量①的话,41 项档位归属搬到域页后这把尺子就会瞎掉 —— 那正是本锁立时要防的失效型。
import { describe, it, expect } from 'vitest'
import {
  AI_HUB_ITEMS,
  NAV_GROUPS,
  PERSONAL_HUB_ITEMS,
  flattenNavItems,
} from '@/components/sidebar/nav-data'
import { filterNavItemsByRole, filterNavItemsByTier } from '@/components/sidebar/use-nav-visibility'
import { ALL_NAV_TIERS } from '@/stores/nav-visibility'
import type { NavItem } from '@/components/sidebar/types'

/** 普通用户视角:非 admin、无任何权限点 —— 与 Sidebar 里 filterNavItemsByRole 的调用一致 */
const itemsForNormalUser = (tree: NavItem[]): NavItem[] => filterNavItemsByRole(tree, false, [])

/** 侧边栏树(普通用户 role 过滤后) */
const sidebarTree = (): NavItem[] => itemsForNormalUser(NAV_GROUPS.flatMap((g) => g.items))

describe('侧边栏简洁模式:可见项计量', () => {
  it('侧边栏树普通用户可见总数守恒(2026-11-16 收敛后读数 10;2026-11-26 主入口改 14;2026-12-04 /all 索引 +1;2026-12-09 公司入口 +1)', () => {
    // role 过滤后 adminOnly / permission 项已剔除(管理分组整组不可见)。
    // 〔2026-11-26〕原「首页」单条目组换成 mainNav 五主入口（当时 AI应用商店/广场/智汇AI/动态/我的），
    // 2026-12-09 统一为 AI应用/社区/公司/资讯/我的，公司提升一级、广场降社区二级页签；
    // 读数十 +4 = 14,2026-12-04 热门组补 /all 索引 → 15;其余口径不变:
    // 10 = 首页 1 + 热门 1 + 人事域入口 1 + 财务域入口 1 + AI 域入口 1
    //      + 教育/内容/交易域入口 3 + 个人域入口 1 + 开发者域入口 1
    // —— 各域 20+ 项子清单 2026-11-16 起全部移入 *_HUB_ITEMS,由域入口页承载,
    //    不在本面;侧边栏只留域入口一枚。
    // 变更 NAV_GROUPS 时须同步更新本数字与本注释。
    // 〔2026-12-09〕/company 入口入侧栏(无档位),可见总数 15 → 16。
    // 2026-12-17:财务分组保留财务助手 + 财务账套两枚入口，可见总数实跑 15；改 NAV_GROUPS 须同步更新
    // 〔2026-12-22〕健康域 /hospital 入侧栏新增 healthGroup 1 枚,可见总数实跑 15;改 NAV_GROUPS 须同步更新
    expect(flattenNavItems(sidebarTree()).length).toBe(15)
  })

  it('侧边栏树四档全隐藏后只留 14 项(即收掉 1 项)', () => {
    // 1 = 开发者域入口(/domains/developer,标 developer 档)—— 整域唯一留在侧边栏的项。
    // 原 21 项 = 域入口 + 20 子项,但 2026-11-16 收敛后 20 子项已移入
    // DEVELOPER_HUB_ITEMS(域入口页消费),侧边栏只剩域入口 1 枚标档。
    // 本数为本测试实跑读数,非估算;变更 NAV_GROUPS 须同步更新。
    const all = sidebarTree()
    const full = flattenNavItems(all).length
    const simplified = flattenNavItems(filterNavItemsByTier(all, ALL_NAV_TIERS)).length
    expect(full - simplified).toBe(1)
    // 〔2026-12-22〕补上健康域 1 枚无档入口(13→14),被收掉的仍只有开发者域 1 枚。
    expect(simplified).toBe(14)
  })

  it('AI 域清单四档全隐藏后收掉 26 项(收敛没让档位判据失效)', () => {
    // 30 = 网关后台 5(/models 的 relayOps 子项:channels/trajectory/prompts/eval + available-channels;
    //        2026-12-07 十二个假数据页 308 到真实现后,原本 14 枚 relayOps 子项只剩这 5 枚)
    //      + 高级 AI 工具 16(15 子项 + 父项 /memory,含 2026-12-03 新增 /forge)
    //      + 实验性 8(agent-workbench/web-tools/figma-import/checkin
    //        + 知识库里的 repo-wiki/knowledge-cards/team-knowledge
    //        + 个人号池 /account-pool,2026-10-23 随 b23f01cf21 入本域并标 experimental)
    //        〔2026-12-23 页面治理〕旧 /agent-canvas 兼容跳转项摘除,实验性 10→9;
    //        〔2026-12-24〕下线无供应商的声纹克隆 /voices,实验性 9→8。
    // 手算极易漏掉那个"+父项":「高级 AI 工具」整组对用户无价值,故连父项一起隐藏;
    // 而 /models 恰恰相反,父项必须保留以承载 usage,只能逐子项标注。
    // 44 = AI_HUB_ITEMS flatten 全量(普通用户 role 过滤不掉任何一项,本域无权限点)。
    //      〔2026-11-08〕随 `/sag2`(SAG2 词法多跳检索工作台,c20e4a5797)入本域 +1。
    //      〔2026-11-28〕`/master` 不再作为侧栏导航项:总管入口移到顶部快捷区,故本域 -1。
    //      〔2026-12-07〕假数据页下线 -12(54 → 44)。
    //      〔2026-12-17〕零入口孤儿页补登记 11 条(均未标档,不增加收掉数)→ 44+11=55;
    //      同日 /agent-teams 并入 /subagents(-1 档位项)→ 54;
    //      同期 /context-compaction 并入上下文压缩页(-1 档位项)、/agent-teams 并入子智能体页,
    //      四档全隐藏实际收掉 31-2=29 项,剩下 25 项可见。
    const all = itemsForNormalUser(AI_HUB_ITEMS)
    const full = flattenNavItems(all).length
    const simplified = flattenNavItems(filterNavItemsByTier(all, ALL_NAV_TIERS)).length
    // 〔2026-12-23〕/personas 收口管理员可见,普通用户 role 过滤后 54→53;
    // 〔2026-12-23 页面治理〕摘除旧 /agent-canvas(experimental 档)→ 52。
    // 〔2026-12-24 全站页面体检〕12-23 21:24 补回的 /ai-career、/rea-capabilities 两条入口未标档,
    // 实跑读数:全量 55、四档全隐藏后可见 28、收掉 27(此前本处仍写 54/27/27,已按实测更新)。
    // 〔2026-12-31 对齐现值〕/personas 已标 adminOnly：role 过滤先剔除 1 项，普通用户全量 54→53；
    // 该组四档全隐藏同时少收 1 项，可见 28→27，收掉数仍为 26(relayOps 5 + advancedAi 整组 13 + experimental 8)。
    // 〔2026-12-24〕下线 /voices(experimental 档):全量 55→54、收掉 27→26,可见 28 不变。
    expect(full).toBe(53)
    // 〔2026-12-23〕/personas 先被 role 过滤,不再计入档位差集:29→28;
    // 摘除 /agent-canvas → 27;12-24 复测收掉数仍为 27(新增两条未标档,不影响差集);
    // 下线 /voices 后收掉数 27→26。
    expect(full - simplified).toBe(26)
    expect(simplified).toBe(27)
  })

  it('个人域清单不受档位影响(全是用户自己的东西,一个都没标档)', () => {
    // 正向对照:本域若被顺手补上 advancedOnly,收敛后的域入口对普通用户就是空页。
    // 2026-12-11:个人学习/考试三页 308 归一后退役重复入口,22→21。
    // 2026-12-17:同步 12-14 归位(设置入口移入个人域),21→22;零入口补登记 5 条 → 27。
    const all = itemsForNormalUser(PERSONAL_HUB_ITEMS)
    // 〔2026-12-22〕个人域清单去重后实跑 26(旧重复入口退役),不再回加。
    expect(flattenNavItems(all).length).toBe(26)
    expect(flattenNavItems(filterNavItemsByTier(all, ALL_NAV_TIERS)).length).toBe(26)
    expect(flattenNavItems(all).some((i) => i.advancedOnly !== undefined)).toBe(false)
  })

  it('什么都不藏时一项不减', () => {
    const all = sidebarTree()
    expect(flattenNavItems(filterNavItemsByTier(all, [])).length).toBe(flattenNavItems(all).length)
  })
})

describe('侧边栏简洁模式:分档归属与继承', () => {
  it('/(models) 父项保留,只看得见 usage(2026-12-07 假数据总览页下线)', () => {
    // 2026-10-23:AI 域收敛后本项在域清单(AI_HUB_ITEMS)里,判据不变 ——
    // 域入口页经 useNavVisibilityFilter 走的仍是同一把尺子。
    const models = flattenNavItems(itemsForNormalUser(AI_HUB_ITEMS)).find(
      (i) => i.href === '/models',
    )
    expect(models).toBeDefined()
    expect(filterNavItemsByTier(models!.children ?? [], ALL_NAV_TIERS).map((i) => i.href)).toEqual([
      '/models/usage',
    ])
  })

  it('开发者域(2026-11-16 收敛)侧边栏仅域入口标档,藏档后开发者入口对普通用户消失', () => {
    // 2026-11-16 结构变更:原「开发者工具」父项 + 20 子项已收敛为域入口
    // /domains/developer(标 developer 档),20 个子项移入 DEVELOPER_HUB_ITEMS
    // (域入口页 /domains/developer 经 CategoryShell 承载,URL 全保留)。
    // 侧边栏只剩域入口 1 枚标档 —— 藏 developer 档即把外部开发者入口对普通用户整枚藏掉。
    const tree = sidebarTree()
    const hub = tree.find((i) => i.href === '/developer')
    expect(hub?.advancedOnly).toBe('developer')
    expect(hub?.labelKey).toBe('developerTools')
    // 侧边栏不再挂 children(2026-11-16 用户规范:不许下拉)
    expect(hub?.children).toBeUndefined()
    const visible = flattenNavItems(filterNavItemsByTier(tree, ['developer']))
    // 藏档后域入口消失;子项本就不在侧边栏面(移入域清单),故同样不在可见集
    expect(visible.some((i) => i.href === '/developer')).toBe(false)
    expect(visible.some((i) => i.href === '/developer/webhooks')).toBe(false)
    expect(visible.some((i) => i.href === '/playground')).toBe(false)
  })

  it('「高级 AI 工具」整组跟随父项隐藏', () => {
    const tree = itemsForNormalUser(AI_HUB_ITEMS)
    // 正向对照:不藏时三项全在 —— 否则下面三条 false 断言会因为"项根本不在树上"而空过
    const shown = flattenNavItems(tree)
    for (const href of ['/memory', '/subagents', '/computer-use']) {
      expect(shown.some((i) => i.href === href)).toBe(true)
    }
    const visible = flattenNavItems(filterNavItemsByTier(tree, ['advancedAi']))
    expect(visible.some((i) => i.href === '/memory')).toBe(false)
    expect(visible.some((i) => i.href === '/subagents')).toBe(false)
    expect(visible.some((i) => i.href === '/computer-use')).toBe(false)
  })

  it('知识库父项保留,三个研发向子项被隐藏', () => {
    const tree = itemsForNormalUser(AI_HUB_ITEMS)
    const visible = flattenNavItems(filterNavItemsByTier(tree, ALL_NAV_TIERS))
    expect(visible.some((i) => i.href === '/knowledge-base')).toBe(true)
    expect(visible.some((i) => i.href === '/knowledge-rag')).toBe(true)
    expect(visible.some((i) => i.href === '/repo-wiki')).toBe(false)
    expect(visible.some((i) => i.href === '/knowledge-cards')).toBe(false)
    expect(visible.some((i) => i.href === '/team-knowledge')).toBe(false)
  })

  it('六个用户域入口不受档位影响(那是用户真正要用的)', () => {
    const tree = sidebarTree()
    const visible = flattenNavItems(filterNavItemsByTier(tree, ALL_NAV_TIERS))
    for (const href of [
      '/community',
      '/learn',
      '/community/plaza',
      '/assets',
      '/models',
      '/user/profile',
    ]) {
      expect(visible.some((i) => i.href === href)).toBe(true)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
