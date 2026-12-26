// 「全部功能」补录清单回归锁（2026-12-24 页面体检整改 · 第 1 批 目录归一）
// 钉住三件事：① 补录分组非空且每条都有展示名；② 组内/组间 href 不重复，也不与既有导航清单重复；
// ③ 每个 href 都是真实存在的页面路由（UI_ROUTES），避免补录出一批死链。
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'
import {
  ALL_EXTRA_FEATURE_GROUPS,
  ALL_NAV_HREFS,
  NAV_GROUPS,
  flattenNavItems,
} from '@/components/sidebar/nav-data'
import { UI_ROUTES } from '@/lib/ui-routes.generated'
import { collectSearchableNavItems, matchFunctionEntries } from '@/lib/search-functions'
import { resolvePathDynamicLabel, resolvePathLabelSpec } from '@/lib/path-labels'

describe('全部功能 · 补录清单（ALL_EXTRA_FEATURE_GROUPS）', () => {
  const items = ALL_EXTRA_FEATURE_GROUPS.flatMap((g) => g.items)

  it('至少补录 4 个分组，且每个分组都有直显名', () => {
    expect(ALL_EXTRA_FEATURE_GROUPS.length).toBeGreaterThanOrEqual(4)
    for (const g of ALL_EXTRA_FEATURE_GROUPS) {
      expect(g.labelText.length).toBeGreaterThan(0)
      expect(g.items.length).toBeGreaterThan(0)
    }
  })

  it('每条都有 dynamicLabel（展示与搜索不依赖新增词条）', () => {
    for (const item of items) {
      expect(item.dynamicLabel, item.href).toBeTruthy()
    }
  })

  it('组内与跨组 href 不重复，也不与既有导航清单撞车', () => {
    const hrefs = items.map((i) => i.href)
    expect(new Set(hrefs).size).toBe(hrefs.length)
    const navHrefs = new Set(ALL_NAV_HREFS)
    for (const href of hrefs) expect(navHrefs.has(href), `${href} 已在既有 nav 清单里`).toBe(false)
    // 扁平化后仍不重复
    const flat = flattenNavItems(items).map((i) => i.href)
    expect(new Set(flat).size).toBe(flat.length)
  })

  it('每个 href 都是真实页面路由（不存在死链）', () => {
    const routes = new Set(UI_ROUTES.map((r) => r.path))
    for (const item of items)
      expect(routes.has(item.href), `${item.href} 不存在于 UI_ROUTES`).toBe(true)
  })

  it('资源中心与全屏对话工作台在全部功能可搜到，发布资源仅管理员可见', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    expect(byHref.get('/resources/affiliates')?.dynamicLabel).toBe('推荐 AI 工具')
    expect(byHref.get('/chat/workbench')?.dynamicLabel).toBe('全屏对话工作台')
    expect(byHref.get('/resources/edit')?.dynamicLabel).toBe('发布资源')
    expect(byHref.get('/resources/edit')?.adminOnly).toBe(true)
  })

  it('教育总览与学员个人页补齐进全部功能目录（G5+G7）', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    expect(byHref.get('/edu')?.dynamicLabel).toBe('教育总览')
    for (const [href, label] of [
      ['/learn/me/certificates', '我的证书'],
      ['/learn/me/papers', '我的论文'],
      ['/learn/me/my-articles', '我的文章'],
      ['/learn/me/offline-records', '线下记录'],
    ] as const) {
      expect(byHref.get(href)?.dynamicLabel, href).toBe(label)
    }
  })

  it('发布中台与会员中心总览页补齐进全部功能目录，人事部由侧栏总览入口直接承载', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    expect(byHref.get('/publish')?.dynamicLabel).toBe('多平台一键发布')
    expect(byHref.get('/member')?.dynamicLabel).toBe('会员中心')
    expect(byHref.get('/hr')).toBeUndefined()
    const hrEntry = NAV_GROUPS.find((group) => group.label === 'hrGroup')?.items[0]
    expect(hrEntry?.href).toBe('/hr')
    expect(hrEntry?.labelKey).toBe('hrGroup')
  })

  it('设置中心子页补齐进全部功能目录（含管理员专属企业应用凭据）', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    for (const [href, label] of [
      ['/settings/preferences', '偏好设置'],
      ['/settings/notifications', '通知设置'],
      ['/settings/devices', '设备管理'],
      ['/settings/connected-accounts', '关联账户'],
      ['/settings/account-deletion', '账号注销'],
      ['/settings/authorizations', '会话管理'],
      ['/settings/security-log', '安全日志'],
      ['/settings/privacy', '隐私设置'],
      ['/settings/data-rights', '数据权利'],
      ['/settings/agent-security', 'AI 安全防护'],
      ['/settings/llm', 'LLM 配置'],
      ['/settings/gateway', 'AI 网关'],
      ['/settings/api-keys', 'API 密钥'],
      ['/settings/model-record', '模型备案信息'],
      ['/settings/import', 'CLI 导入'],
      ['/settings/icp-record', 'ICP备案信息'],
      ['/settings/data-export', '数据导出'],
    ] as const) {
      expect(byHref.get(href)?.dynamicLabel, href).toBe(label)
    }
    expect(byHref.get('/settings/tenant-apps')?.dynamicLabel).toBe('企业应用凭据')
    expect(byHref.get('/settings/tenant-apps')?.adminOnly).toBe(true)
  })

  it('站内功能搜索能按设置页名称命中补录的设置子页', () => {
    const items = collectSearchableNavItems()
    const matches = matchFunctionEntries(
      items,
      'API 密钥',
      (item) => item.dynamicLabel ?? item.labelKey,
      24,
    )
    expect(matches.some((entry) => entry.item.href === '/settings/api-keys')).toBe(true)
  })

  it('工具与创作子页及我的二维码补齐进全部功能目录', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    for (const [href, label] of [
      ['/tools/pdf/merge', 'PDF 合并'],
      ['/tools/pdf/split', 'PDF 拆分'],
      ['/tools/pdf/watermark', 'PDF 水印'],
      ['/tools/exchange-rates', '汇率参考与换算'],
      ['/image-gen/templates', '提示词模板'],
      ['/image-gen/gallery', '公开画廊'],
      ['/image-gen/history', '生成历史'],
      ['/user/qr-code', '我的二维码'],
    ] as const) {
      expect(byHref.get(href)?.dynamicLabel, href).toBe(label)
    }
  })

  it('会员与分销子页补齐进全部功能目录', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    for (const [href, label] of [
      ['/vip/referral', '推广中心'],
      ['/vip/enterprise', '企业版方案'],
      ['/vip/license', '授权与使用范围说明'],
      ['/vip/refund', '退款与发票说明'],
      ['/distribution/orders', '分销订单'],
      ['/distribution/commission', '佣金'],
      ['/distribution/referrer', '推荐人'],
      ['/distribution/team', '分销团队'],
      ['/distribution/company', '公司主体'],
    ] as const) {
      expect(byHref.get(href)?.dynamicLabel, href).toBe(label)
    }
  })

  it('发布中台子页补齐进全部功能目录', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    for (const [href, label] of [
      ['/publish/accounts', '账号管理'],
      ['/publish/account-pool', '发布账号池'],
      ['/publish/new', '新建任务'],
      ['/publish/ai-draft', 'AI 一句话出稿'],
      ['/publish/calendar', '发布日历'],
      ['/publish/analytics', '数据分析'],
      ['/publish/workspace', '作品库'],
      ['/publish/monitor', '发布监测'],
    ] as const) {
      expect(byHref.get(href)?.dynamicLabel, href).toBe(label)
    }
  })

  it('客服、名片、上下文工具与技能收益子页补齐进全部功能目录', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    for (const [href, label] of [
      ['/support', '客服中心'],
      ['/business-card', '电子名片'],
      ['/context/compression', '压缩统计'],
      ['/context/mentions', '@ 提及检索'],
      ['/context/visualization', 'Token 可视化'],
      ['/memory/new', '新建记忆'],
      ['/skills/market/earnings', '技能收益'],
    ] as const) {
      expect(byHref.get(href)?.dynamicLabel, href).toBe(label)
    }
  })

  it('功能中心集市、银行卡与 AI 资讯补齐进全部功能目录', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    for (const [href, label] of [
      ['/feature-center/agents', 'Agent 集市'],
      ['/feature-center/apis', 'API 集市'],
      ['/feature-center/sdks', 'SDK 集市'],
      ['/assets/bank-cards', '银行卡'],
      ['/news/ai-news', 'AI 资讯'],
    ] as const) {
      expect(byHref.get(href)?.dynamicLabel, href).toBe(label)
    }
  })

  it('主播中心、新建计划、创建名片与企业服务补齐进全部功能目录', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    for (const [href, label] of [
      ['/live/host', '主播中心'],
      ['/plan/new', '新建计划'],
      ['/business-card/edit', '创建名片'],
      ['/developer/enterprise', '企业认证与服务'],
    ] as const) {
      expect(byHref.get(href)?.dynamicLabel, href).toBe(label)
    }
  })

  it('AI 总管、热门文章、圈子发帖、发布问题、证书下载与开发者门户等八页补齐进全部功能目录', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    for (const [href, label] of [
      ['/master', 'AI 总管'],
      ['/master/approvals', '待你确认'],
      ['/developers', '开发者门户'],
      ['/news/articles/hot', '热门文章'],
      ['/community/circles/post', '发帖'],
      ['/community/asks/edit', '发布问题'],
      ['/recruitment', '招募计划'],
      ['/certificate/download', '证书下载'],
    ] as const) {
      expect(byHref.get(href)?.dynamicLabel, href).toBe(label)
    }
  })

  it('公开信息页关于、常见问题、服务状态与营业执照公示补齐进全部功能目录', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    for (const [href, label] of [
      ['/about', '关于智汇 AI'],
      ['/faq', '常见问题'],
      ['/status', '服务状态'],
      ['/business-license', '营业执照公示'],
    ] as const) {
      expect(byHref.get(href)?.dynamicLabel, href).toBe(label)
    }
  })

  it('文章发布页补齐进全部功能目录', () => {
    expect(items.find((item) => item.href === '/news/articles/edit')?.dynamicLabel).toBe('发布文章')
  })

  it('VIP 详情与四份法务文档补齐进全部功能目录', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    for (const [href, label] of [
      ['/vip/details', 'VIP 详情'],
      ['/legal/terms', '服务条款'],
      ['/legal/usage-policy', '使用政策'],
      ['/legal/supported-regions', '支持地区'],
      ['/legal/service-specific-terms', '服务特定条款'],
    ] as const) {
      expect(byHref.get(href)?.dynamicLabel, href).toBe(label)
    }
  })

  it('会员考试报名页补齐进全部功能目录', () => {
    expect(items.find((item) => item.href === '/member/exam/sign-up')?.dynamicLabel).toBe(
      '考试报名',
    )
  })

  it('运行时、云端 IDE、知识库管理与社区发布等子页补齐进全部功能目录', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    for (const [href, label] of [
      ['/agent-runtime', '运行时可视化中心'],
      ['/knowledge-rag/manage', '知识库管理'],
      ['/developer/ide', '云端 IDE'],
      ['/workspace/permissions', '工作区权限管理'],
      ['/channel-status', '渠道状态'],
      ['/docs', '使用说明手册'],
      ['/community/circles/create', '创建圈子'],
      ['/community/plaza/new', '发布需求'],
    ] as const) {
      expect(byHref.get(href)?.dynamicLabel, href).toBe(label)
    }
  })

  it('事件触发器与论文页使用页面真实名称', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    expect(byHref.get('/hooks')?.dynamicLabel).toBe('事件触发器')
    expect(byHref.get('/learn/me/papers')?.dynamicLabel).toBe('我的论文')
    const matches = matchFunctionEntries(
      collectSearchableNavItems(),
      '我的论文',
      (item) => item.dynamicLabel ?? item.labelKey,
      24,
    )
    expect(matches.some((entry) => entry.item.href === '/learn/me/papers')).toBe(true)
  })

  it('OpenClaw 工作台、智能体与规格子页补齐进全部功能目录', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    for (const [href, label] of [
      ['/openclaw', 'OpenClaw 工作台'],
      ['/agents/create', '创建智能体'],
      ['/agents/my', '我的智能体'],
      ['/spec/generate', '生成规格'],
      ['/spec/templates', '规格模板'],
    ] as const) {
      expect(byHref.get(href)?.dynamicLabel, href).toBe(label)
    }
  })

  it('模型定价与联系我们补齐进全部功能目录，已删除的模型联系页不再回潮', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    expect(byHref.get('/models/pricing')?.dynamicLabel).toBe('模型定价')
    expect(byHref.get('/contact')?.dynamicLabel).toBe('联系我们')
    expect(byHref.has('/models/contact')).toBe(false)
  })

  it('子智能体派单、协作拓扑与会话收藏补齐进全部功能目录', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    expect(byHref.get('/subagents/dispatch')?.dynamicLabel).toBe('新建子代理派单')
    expect(byHref.get('/subagents/topology')?.dynamicLabel).toBe('协作拓扑')
    expect(byHref.has('/chat/favorites')).toBe(false)
    expect(byHref.has('/business-card/favorites')).toBe(false)
    expect(byHref.has('/image-gen/favorites')).toBe(false)
    expect(byHref.has('/news/ai-world/favorites')).toBe(false)
  })

  it('公司能力库与企业咨询页补齐进全部功能目录', () => {
    const byHref = new Map(items.map((item) => [item.href, item]))
    expect(byHref.get('/company/capabilities')?.dynamicLabel).toBe('全公司能力库')
    expect(byHref.get('/enterprise/inquiry')?.dynamicLabel).toBe('企业咨询')
  })

  it('不同页面在站内搜索中的中文展示名互不重名', () => {
    const zh = JSON.parse(
      readFileSync(
        join(__dirname, '../../../../../../packages/i18n/messages/web/zh-CN.json'),
        'utf8',
      ),
    ) as { nav?: Record<string, unknown> }
    const resolveLabel = (item: ReturnType<typeof collectSearchableNavItems>[number]): string => {
      if (item.dynamicLabel) return item.dynamicLabel
      let cur: unknown = zh.nav
      for (const seg of item.labelKey.split('.')) {
        if (!cur || typeof cur !== 'object') return item.labelKey
        cur = (cur as Record<string, unknown>)[seg]
      }
      return typeof cur === 'string' ? cur : item.labelKey
    }
    const byLabel = new Map<string, Set<string>>()
    for (const item of collectSearchableNavItems()) {
      const label = resolveLabel(item)
      const hrefs = byLabel.get(label) ?? new Set<string>()
      hrefs.add(item.href)
      byLabel.set(label, hrefs)
    }
    const dup = [...byLabel.entries()]
      .filter(([, hrefs]) => hrefs.size > 1)
      .map(([label, hrefs]) => `${label} → ${[...hrefs].sort().join(' / ')}`)
    expect(dup).toEqual([])
  })

  it('全部功能、主导航与领域枢纽入口在顶栏标签都有明确中文名，不退化成英文路由段', () => {
    const searchable = collectSearchableNavItems()
    expect(searchable.length).toBeGreaterThan(400)
    const unnamed = searchable
      .filter((item) => !resolvePathDynamicLabel(item.href) && !resolvePathLabelSpec(item.href))
      .map((item) => item.href)
    expect(unnamed).toEqual([])
  })

  it('新增公开静态页面必须进入全部功能或登记白名单，防止再藏入口', () => {
    const listed = new Set(collectSearchableNavItems().map((entry) => entry.href))
    // 允许不进公开目录的首页/流程页/别名页：改这里必须写明原因，新增页面默认必须补目录。
    const allowlist = new Set([
      '/', // 首页
      '/apple/callback', // OAuth 回调
      '/assets/recharge/fail', // 充值结果页
      '/assets/recharge/success', // 充值结果页
      '/browser-pip', // 画中画承接页
      '/callback', // 登录/认证回调
      '/company-float', // 浮层壳
      '/forbidden', // 403 提示页
      '/forgot-password', // 找回密码流程
      '/gen-ui-audit-verify', // 内部校验页
      '/google/callback', // OAuth 回调
      '/learn/buyconfirm', // 下单确认流程（需 courseId）
      '/learn/payment/confirm', // 支付确认流程（需 orderNo）
      '/login', // 登录流程
      '/m/master', // 移动端别名壳
      '/master-float', // 桌面浮层
      '/oauth/authorize', // OAuth 授权页
      '/search', // 站内搜索自身
      '/subagents/detail', // 需带 ?id= 的详情页
    ])
    const contentSubpagePrefixes = ['/compare/', '/use-cases/', '/docs/']
    const unlisted = [...new Set(UI_ROUTES.map((route) => route.path))].filter(
      (path) =>
        !path.includes(':') &&
        !path.includes('[') &&
        !path.startsWith('/admin') &&
        !/^\/(zh-TW|ja|ko|en)(\/|$)/.test(path) &&
        !contentSubpagePrefixes.some((prefix) => path.startsWith(prefix)) &&
        !listed.has(path) &&
        !allowlist.has(path),
    )
    expect(
      unlisted,
      '新增静态页面请补录到 ALL_EXTRA_FEATURE_GROUPS，或说明原因后登记白名单：' +
        unlisted.join(', '),
    ).toEqual([])
  })
})
