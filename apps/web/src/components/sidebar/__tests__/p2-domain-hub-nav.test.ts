// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// P2 TDZ 与域清单完整性回归锁(2026-10-19)
// 立因:P2 把三个域的条目从 NAV_GROUPS 移进 *_HUB_ITEMS,若新常量声明在所依赖的
// 常量之前,模块顶层 const 的 TDZ 会在 import 时直接 ReferenceError(整页白屏);
// 而 vitest 的 import 恰好能真跑到那一刻,比读代码推断可靠。
import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import {
  NAV_GROUPS,
  EDU_HUB_ITEMS,
  CONTENT_HUB_ITEMS,
  TRADE_HUB_ITEMS,
  PERSONAL_HUB_ITEMS,
  isHrefActive,
} from '@/components/sidebar/nav-data'
import { resolveDomainSlugForPath } from '@/components/layout/domain-registry'
import { UI_ROUTES } from '@/lib/ui-routes.generated'

describe('P2 域入口:TDZ 与清单完整性', () => {
  it('三个域清单可 import(声明顺序正确,无 TDZ)', () => {
    expect(Array.isArray(EDU_HUB_ITEMS)).toBe(true)
    expect(Array.isArray(CONTENT_HUB_ITEMS)).toBe(true)
    expect(Array.isArray(TRADE_HUB_ITEMS)).toBe(true)
    expect(Array.isArray(PERSONAL_HUB_ITEMS)).toBe(true)
  })

  it('条目数量与 P2 收敛前的规模相符(清单一条不能丢)', () => {
    // 收敛前实测(2026-10-19 逐条点算,非估算):
    //  edu    = 8 条顶层 + EDU_ITEMS 29 条 = 37
    //           (2026-12-04 P1-25 把资讯/公告/话题/问答/圈子/资源 6 条移入内容域,故 43→37)
    //  content= 21 条顶层(2026-12-04 P1-25 从教育域迁入 6 条后 16→22;2026-12-18 /messages 并入通知中心下线,22→21)
    //  trade  = 12 条顶层 + MEMBER_ITEMS 10 条 = 22
    //           (2026-12-11 会员订阅页 308 归一后退役重复入口,12→11)
    //           (2026-12-14 设置属账户能力,移入个人域,11→10)
    //           (2026-12-14 资产收口:钱包/积分/学习积分三点位并入 /assets,14→12)
    //           (2026-12-17 入口去重:收藏/反馈/帮助三点位只保留个人域单点,交易域去重 22→19)
    // 注:三处数字均为本测试实跑读数;变更域清单时须同步更新本注释。
    //      (2026-12-15 教育去重:/edu/dashboard、/edu/exam 两个门删除,37→35)
    //      (2026-12-17 零入口孤儿页补登记:教育域 +2(家长绑定/学习专题) 35→37,交易域 +1(佣金计划) 19→20)
    //      (2026-12-23 页面治理:移除教育域误挂的通用工作台 /dashboard(总览),教育域 37→36)
    //      (2026-12-23 页面治理:定时任务管理 /schedule 由教育域归位 AI 域,教育域 36→35)
    expect(EDU_HUB_ITEMS.length).toBe(35)
    expect(CONTENT_HUB_ITEMS.length).toBe(26)
    // 〔2026-12-22〕交易域退役两条重复入口(实跑 18)
    expect(TRADE_HUB_ITEMS.length).toBe(18)
  })

  it('设置入口归个人域,不得回到交易域', () => {
    expect(PERSONAL_HUB_ITEMS.some((i) => i.href === '/settings')).toBe(true)
    expect(TRADE_HUB_ITEMS.some((i) => i.href === '/settings')).toBe(false)
  })

  it('收藏/反馈/帮助只在个人域单点挂载,不得回到交易域(2026-12-17 入口去重)', () => {
    for (const h of ['/favorites', '/feedback', '/help']) {
      expect(PERSONAL_HUB_ITEMS.some((i) => i.href === h)).toBe(true)
      expect(TRADE_HUB_ITEMS.some((i) => i.href === h)).toBe(false)
    }
  })

  it('侧边栏域分组各留 1 枚入口,直接落到该域主功能页(2026-12-23 下线域入口中间页)', () => {
    const edu = NAV_GROUPS.find((g) => g.label === 'eduGroup')
    const content = NAV_GROUPS.find((g) => g.label === 'contentGroup')
    const trade = NAV_GROUPS.find((g) => g.label === 'tradeGroup')
    expect(edu?.items.map((i) => i.href)).toEqual(['/learn'])
    expect(content?.items.map((i) => i.href)).toEqual(['/community/plaza'])
    expect(trade?.items.map((i) => i.href)).toEqual(['/assets'])
  })

  it('旧目录不得回潮:app/(main)/domains 已删除且路由表无 /domains/* 记录', () => {
    expect(existsSync(join(__dirname, '../../../../app/(main)/domains'))).toBe(false)
    expect(UI_ROUTES.some((r) => r.path.startsWith('/domains/'))).toBe(false)
  })

  it('八个侧栏域入口不再指向已下线的 /domains/* 中间页', () => {
    const domainGroups = ['hrGroup','aiGroupLabel','adminGroupLabel','eduGroup','contentGroup','tradeGroup','personalGroup','developerGroup']
    for (const label of domainGroups) {
      const g = NAV_GROUPS.find((x) => x.label === label)
      expect(g?.items.length).toBe(1)
      expect(g?.items[0]?.href.startsWith('/domains/')).toBe(false)
    }
  })

  it('域入口页路由已登记,且域清单 href 无死链指向域页自身', () => {
    const all = [...EDU_HUB_ITEMS, ...CONTENT_HUB_ITEMS, ...TRADE_HUB_ITEMS]
    // 域清单里不应出现 /domains/* 自身(否则入口页会指向自己)
    expect(all.filter((i) => i.href.startsWith('/domains/'))).toHaveLength(0)
  })

  it('教师权限项仍在教育域清单里(权限过滤才有东西可滤,新增历史归档入口)', () => {
    const managed = EDU_HUB_ITEMS.filter((i) => i.permission === 'edu:manage')
    expect(managed.length).toBe(11)
  })
})

// 回归锁(2026-11-11 用户反馈):没在首页时首页箭头仍常驻高亮。
// 根因:'/' 是任意 pathname 的前缀,未登记进 nav 表的真实路由(/plugins 等)找不到
// 更精确 href,于是首页被判为 active。锁死:根路径只在精确 '/' 时激活。
describe('isHrefActive 根路径精确匹配', () => {
  it('只在 pathname 恰为 / 时激活首页', () => {
    expect(isHrefActive('/', '/')).toBe(true)
    expect(isHrefActive('/', '/plugins')).toBe(false)
    expect(isHrefActive('/', '/chat/abc')).toBe(false)
  })

  it('非根 href 仍按前缀匹配(含子路由)', () => {
    const href = '/models'
    expect(isHrefActive(href, '/models')).toBe(true)
    expect(isHrefActive(href, '/models/child')).toBe(true)
    expect(isHrefActive(href, '/learn')).toBe(false)
  })

  // 回归锁(2026-11-16 深度审计):域收敛后页面仍在旧 URL,点击域内旧页面时
  // 对应域入口必须保持高亮,否则整条侧栏没有任何选中态(管理选中态丢失的同型问题)。
  it('域入口在旧 URL 子页面下保持高亮(八个域全覆盖)', () => {
    // 教育:旧前缀 /edu、/edu-ai、/learn、/live、/exam 等
    expect(isHrefActive('/learn', '/edu/attendance')).toBe(true)
    expect(isHrefActive('/learn', '/edu-ai/policy')).toBe(true)
    expect(isHrefActive('/learn', '/learn')).toBe(true)
    expect(isHrefActive('/learn', '/dashboard')).toBe(false)
    expect(isHrefActive('/learn', '/schedule')).toBe(false)
    // 内容:顶层单页 + /messages 子项
    expect(isHrefActive('/community/plaza', '/community/plaza')).toBe(true)
    expect(isHrefActive('/community/plaza', '/news')).toBe(true)
    // 交易:/member 与大量顶层单页
    expect(isHrefActive('/assets', '/member/coupons')).toBe(true)
    expect(isHrefActive('/assets', '/assets')).toBe(true)
    // AI:/models 与子项、/agents
    expect(isHrefActive('/models', '/models/usage')).toBe(true)
    expect(isHrefActive('/models', '/agents')).toBe(true)
    // 个人:/user/* 与 /favorites
    expect(isHrefActive('/user/profile', '/user/profile')).toBe(true)
    expect(isHrefActive('/user/profile', '/favorites')).toBe(true)
    // 人事(与 ADMIN 域允许重叠)
    expect(isHrefActive('/hr/my-attendance', '/hr/my-attendance')).toBe(true)
    expect(isHrefActive('/hr/my-attendance', '/admin/hr-attendance')).toBe(true)
    // 开发者
    expect(isHrefActive('/developer', '/developer/relay')).toBe(true)
    // 管理:旧后台全部子页 + 侧栏静态 /members
    expect(isHrefActive('/admin', '/admin')).toBe(true)
    expect(isHrefActive('/admin', '/admin/users')).toBe(true)
    expect(isHrefActive('/admin', '/members')).toBe(true)
    expect(isHrefActive('/admin', '/administrator')).toBe(false)
  })

  it('域别名的路径边界:同前缀不同段不误判', () => {
    expect(isHrefActive('/learn', '/live-extra')).toBe(false)
    expect(isHrefActive('/learn', '/edu-extra')).toBe(false)
    expect(isHrefActive('/models', '/agents-extra')).toBe(false)
  })

  // 同一口径锁在「子页归属域」的解析器上:裸前缀会把 /administrator 误归管理域
  it('域归属解析同守路径段边界', () => {
    expect(resolveDomainSlugForPath('/administrator')).toBeNull()
    expect(resolveDomainSlugForPath('/live-extra')).toBeNull()
    expect(resolveDomainSlugForPath('/admin/users')).toBe('admin')
    expect(resolveDomainSlugForPath('/edu/attendance')).toBe('edu')
    expect(resolveDomainSlugForPath('/dashboard')).not.toBe('edu')
    expect(resolveDomainSlugForPath('/schedule')).toBe('ai')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
